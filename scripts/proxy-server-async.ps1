# GNC Token Tracking Proxy - 异步并发版本
# 解决单实例阻塞问题，支持真正的并发请求处理

param([int]$Port, [string]$ApiBaseUrl, [string]$LogFile, [switch]$Verbose)

# =============================================================================
# 全局变量
# =============================================================================
$script:JobQueue = [System.Collections.Queue]::new()
$script:QueueSyncRoot = [object]::new()
$script:MaxWorkerJobs = 5
$script:WorkerJobs = @()
$script:JobRunning = $true
$script:ActiveRequests = 0
$script:RequestSyncRoot = [object]::new()

function Write-Log {
    param([string]$M)
    $timestamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
    $msg = "[$timestamp] $M"
    if ($Verbose) { Write-Host $msg }
    if ($LogFile) {
        try {
            Add-Content -Path $LogFile -Value $msg -EA Stop
        } catch { }
    }
}

# Disable SSL validation
[System.Net.ServicePointManager]::ServerCertificateValidationCallback = {
    param($sender, $certificate, $chain, $errors)
    return $true
}

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()

Write-Log "🚀 异步代理服务器启动 - 端口 $Port (MaxWorkers: $MaxWorkerJobs)"

# =============================================================================
# 后台作业队列系统（Token 提取）
# =============================================================================

function Enqueue-TokenTask {
    param(
        [string]$ResponseJson,
        [string]$ModelName,
        [string]$ConfigName,
        [string]$Workspace,
        [string]$SessionId
    )

    $task = @{
        response_body = $ResponseJson
        model_name = $ModelName
        config_name = $ConfigName
        workspace = $Workspace
        session_id = $SessionId
        timestamp = Get-Date
    }

    [System.Threading.Monitor]::Enter($script:QueueSyncRoot)
    try {
        $script:JobQueue.Enqueue($task)
    } finally {
        [System.Threading.Monitor]::Exit($script:QueueSyncRoot)
    }
}

function Start-WorkerJob {
    param([int]$WorkerId)

    $jobScript = {
        param($QueueSyncRootRef, $JobRunningRef, $ApiBaseUrl, $LogFile, $Verbose, $WorkerId)

        function Write-WorkerLog {
            param([string]$M)
            $timestamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
            $msg = "[Worker-$WorkerId $timestamp] $M"
            if ($Verbose) { Write-Host $msg }
            if ($LogFile) {
                try { Add-Content -Path $LogFile -Value $msg } catch { }
            }
        }

        Write-WorkerLog "启动并准备处理任务"

        while ($true) {
            Start-Sleep -Milliseconds 100

            if (-not $JobRunningRef.Value) {
                Write-WorkerLog "关闭中"
                break
            }

            $task = $null
            $syncRoot = $QueueSyncRootRef.Value
            [System.Threading.Monitor]::Enter($syncRoot)
            try {
                if ($script:JobQueue.Count -gt 0) {
                    $task = $script:JobQueue.Dequeue()
                }
            } finally {
                [System.Threading.Monitor]::Exit($syncRoot)
            }

            if ($task) {
                Write-WorkerLog "处理会话任务: $($task.session_id)"
                try {
                    $dataLines = $task.response_body -split '\r?\n' | Where-Object { $_ -match '^data:' }
                    $foundUsage = $false
                    $respObj = $null

                    if ($dataLines.Count -gt 0) {
                        foreach ($line in $dataLines) {
                            $jsonStr = $line -replace '^data:\s*', ''
                            try {
                                $dataObj = $jsonStr | ConvertFrom-Json
                                if ($dataObj.type -eq 'message_delta' -and $dataObj.usage) {
                                    $respObj = $dataObj
                                    $foundUsage = $true
                                    break
                                }
                            } catch { }
                        }
                    }

                    if (-not $foundUsage) {
                        try {
                            $respObj = $task.response_body | ConvertFrom-Json
                            if ($respObj.usage) {
                                $foundUsage = $true
                            }
                        } catch { }
                    }

                    if ($foundUsage -and $respObj.usage) {
                        $inputTokens = $respObj.usage.input_tokens
                        $outputTokens = $respObj.usage.output_tokens
                        if (-not $inputTokens) { $inputTokens = $respObj.usage.prompt_tokens }
                        if (-not $outputTokens) { $outputTokens = $respObj.usage.completion_tokens }

                        if ($inputTokens -or $outputTokens) {
                            $in = if ($inputTokens) { $inputTokens } else { 0 }
                            $out = if ($outputTokens) { $outputTokens } else { 0 }
                            $total = $in + $out

                            Write-WorkerLog "✅ Tokens: $total (in: $in, out: $out)"

                            $tokenData = @{
                                workspace_id = $task.workspace
                                config_name = $task.config_name
                                model_name = $task.model_name
                                session_id = $task.session_id
                                input_tokens = $in
                                output_tokens = $out
                                total_tokens = $total
                                event_type = 'response'
                            } | ConvertTo-Json -Compress

                            try {
                                $result = Invoke-RestMethod -Uri "$ApiBaseUrl/api/stats/record" -Method POST -Body $tokenData -ContentType 'application/json' -TimeoutSec 5
                                Write-WorkerLog "✓ Token 已记录"
                            } catch {
                                Write-WorkerLog "✗ 记录失败: $($_.Exception.Message)"
                            }
                        }
                    } else {
                        Write-WorkerLog "ℹ️  未找到 usage 数据"
                    }
                } catch {
                    Write-WorkerLog "✗ 任务处理错误: $($_.Exception.Message)"
                }
            }
        }
    }

    $queueSyncRootRef = [ref]$QueueSyncRoot
    $jobRunningRef = [ref]$jobRunning

    $runspace = [runspacefactory]::CreateRunspace()
    $runspace.Open()
    $runspace.SessionStateProxy.SetVariable('QueueSyncRootRef', $queueSyncRootRef)
    $runspace.SessionStateProxy.SetVariable('JobRunningRef', $jobRunningRef)
    $runspace.SessionStateProxy.SetVariable('script:JobQueue', $script:JobQueue)

    $powershell = [powershell]::Create()
    $powershell.Runspace = $runspace
    $null = $powershell.AddScript($jobScript.ToString()).AddArgument($queueSyncRootRef).AddArgument($jobRunningRef).AddArgument($ApiBaseUrl).AddArgument($LogFile).AddArgument($Verbose).AddArgument($WorkerId)

    $asyncResult = $powershell.BeginInvoke()

    return @{
        PowerShell = $powershell
        Runspace = $runspace
        AsyncResult = $asyncResult
        WorkerId = $WorkerId
    }
}

function Stop-WorkerPool {
    Write-Log "停止工作池..."
    $script:JobRunning = $false

    foreach ($job in $script:WorkerJobs) {
        try {
            $job.PowerShell.Stop()
            $job.PowerShell.EndInvoke($job.AsyncResult)
            $job.PowerShell.Dispose()
            $job.Runspace.Close()
            $job.Runspace.Dispose()
            Write-Log "✓ Worker $($job.WorkerId) 已停止"
        } catch {
            Write-Log "⚠ 停止 worker $($job.WorkerId) 时出错: $($_.Exception.Message)"
        }
    }

    $script:WorkerJobs = @()
    Write-Log "工作池已停止"
}

# 初始化工作池
Write-Log "初始化工作池..."
for ($i = 1; $i -le $MaxWorkerJobs; $i++) {
    $job = Start-WorkerJob -WorkerId $i
    $script:WorkerJobs += $job
    Write-Log "✓ Worker $i 已启动"
}
Write-Log "工作池初始化完成 ($MaxWorkerJobs workers)"

# =============================================================================
# 异步请求处理器
# =============================================================================

$requestHandlerScript = {
    param($Ctx, $ApiBaseUrl, $LogFile, $Verbose, $EnqueueTokenTaskScript)

    function Write-RequestLog {
        param([string]$M)
        $timestamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
        $msg = "[Request $timestamp] $M"
        if ($Verbose) { Write-Host $msg }
        if ($LogFile) {
            try { Add-Content -Path $LogFile -Value $msg } catch { }
        }
    }

    try {
        $req = $Ctx.Request
        $resp = $Ctx.Response
        $reqId = [Guid]::NewGuid().ToString().Substring(0, 8)

        Write-RequestLog "[$reqId] → $($req.HttpMethod) $($req.Url.AbsolutePath)"

        # Health check
        if ($req.Url.AbsolutePath -eq '/health') {
            $resp.StatusCode = 200
            $buffer = [System.Text.Encoding]::UTF8.GetBytes('OK')
            $resp.ContentLength64 = $buffer.Length
            $resp.OutputStream.Write($buffer, 0, $buffer.Length)
            $resp.Close()
            Write-RequestLog "[$reqId] ← 200 (health check)"
            return
        }

        # Read request body
        $originalBody = $null
        $body = $null
        $modelName = $null

        if ($req.HasEntityBody) {
            $contentLength = $req.ContentLength64
            $buffer = New-Object byte[] $contentLength
            $totalRead = 0
            while ($totalRead -lt $contentLength) {
                $read = $req.InputStream.Read($buffer, $totalRead, $contentLength - $totalRead)
                if ($read -eq 0) { break }
                $totalRead += $read
            }
            $originalBody = [System.Text.Encoding]::UTF8.GetString($buffer, 0, $totalRead)

            # Extract model name
            try {
                $reqObj = $originalBody | ConvertFrom-Json
                $modelName = $reqObj.model
            } catch {
                $modelName = $null
            }

            # Remove output_config if present
            if ($originalBody -match '"output_config"\s*:\s*\{') {
                try {
                    $reqObj = $originalBody | ConvertFrom-Json
                    if ($reqObj.PSObject.Properties.Name -contains 'output_config') {
                        $reqObj.PSObject.Properties.Remove('output_config')
                        $body = $reqObj | ConvertTo-Json -Depth 20
                    } else {
                        $body = $originalBody
                    }
                } catch {
                    $body = $originalBody
                }
            } else {
                $body = $originalBody
            }
        }

        # Extract URL and Session ID
        $rawPath = $req.Url.AbsolutePath
        $segments = $rawPath.Substring(1) -split '/'
        $gncConfig = 'default'
        $gncWorkspace = 'unknown'
        $sessionId = 'unknown'
        $realApiUrl = $rawPath.Substring(1) + $req.Url.Query

        $sessionHeader = $req.Headers['X-Claude-Code-Session-Id']
        if ($sessionHeader) {
            $sessionId = $sessionHeader
        }

        if ($segments.Count -ge 3 -and $segments[2] -eq 'base64') {
            $gncConfig = $segments[0]
            try {
                $workspaceBytes = [System.Convert]::FromBase64String($segments[1])
                $gncWorkspace = [System.Text.Encoding]::UTF8.GetString($workspaceBytes)
            } catch { }
            if ($segments.Count -gt 3) {
                $realApiUrl = $segments[3..($segments.Count-1)] -join '/'
                $realApiUrl = $realApiUrl -replace '^https?:/', 'https://'
                if ($realApiUrl -notmatch '^https?://') {
                    $realApiUrl = 'https://' + $realApiUrl
                }
                if ($req.Url.Query) {
                    $realApiUrl += $req.Url.Query
                }
            }
        }

        Write-RequestLog "[$reqId] → $realApiUrl"

        # Forward request
        $webReq = [System.Net.WebRequest]::Create($realApiUrl)
        $webReq.Method = $req.HttpMethod
        $webReq.Timeout = 120000  # 2分钟超时

        foreach ($key in $req.Headers.AllKeys) {
            switch ($key) {
                'Content-Type' { $webReq.ContentType = $req.Headers[$key] }
                'User-Agent' { $webReq.UserAgent = $req.Headers[$key] }
                'Host' { }
                'Connection' { }
                'Content-Length' { }
                'Accept' { }
                'Accept-Encoding' { }
                default {
                    try { $webReq.Headers[$key] = $req.Headers[$key] } catch { }
                }
            }
        }

        if ($body) {
            $bytes = [System.Text.Encoding]::UTF8.GetBytes($body)
            $webReq.ContentLength = $bytes.Length
            $reqStream = $webReq.GetRequestStream()
            $reqStream.Write($bytes, 0, $bytes.Length)
            $reqStream.Close()
        }

        # Get response
        $webResp = $webReq.GetResponse()
        $respStream = $webResp.GetResponseStream()
        $ms = New-Object System.IO.MemoryStream
        $respStream.CopyTo($ms)
        $allBytes = $ms.ToArray()
        $respStream.Close()
        $ms.Close()

        # Decompress gzip
        $responseBytes = if ($allBytes.Length -ge 2 -and $allBytes[0] -eq 0x1f -and $allBytes[1] -eq 0x8b) {
            $inputMs = New-Object System.IO.MemoryStream(,$allBytes)
            $gzipStream = New-Object System.IO.Compression.GZipStream($inputMs, [System.IO.Compression.CompressionMode]::Decompress)
            $outputMs = New-Object System.IO.MemoryStream
            $gzipStream.CopyTo($outputMs)
            $result = $outputMs.ToArray()
            $gzipStream.Close()
            $inputMs.Close()
            $outputMs.Close()
            $result
        } else {
            $allBytes
        }

        # 安全转换为字符串，处理空响应
        $responseBody = if ($responseBytes -and $responseBytes.Length -gt 0) {
            [System.Text.Encoding]::UTF8.GetString($responseBytes)
        } else {
            ""
        }

        # Forward response headers
        $resp.StatusCode = [int]$webResp.StatusCode
        $resp.StatusDescription = $webResp.StatusDescription

        foreach ($key in $webResp.Headers.AllKeys) {
            switch ($key) {
                'Transfer-Encoding' { }
                'Content-Encoding' { }
                'Content-Length' { }
                'Connection' { }
                default {
                    try {
                        $values = $webResp.Headers.GetValues($key)
                        foreach ($val in $values) {
                            $resp.AddHeader($key, $val)
                        }
                    } catch { }
                }
            }
        }

        # Send response body
        if ($responseBytes -and $responseBytes.Length -gt 0) {
            $resp.OutputStream.Write($responseBytes, 0, $responseBytes.Length)
        }
        $resp.Close()

        Write-RequestLog "[$reqId] ← $($webResp.StatusCode) ($($responseBytes.Length) bytes)"

        # Enqueue token extraction task
        if ($responseBody) {
            try {
                & $EnqueueTokenTaskScript -ResponseJson $responseBody -ModelName $modelName -ConfigName $gncConfig -Workspace $gncWorkspace -SessionId $sessionId
            } catch {
                Write-RequestLog "[$reqId] ⚠ Failed to enqueue token task: $($_.Exception.Message)"
            }
        }

    } catch {
        Write-RequestLog "❌ Request error: $($_.Exception.Message)"
        try {
            $resp = $Ctx.Response
            $resp.StatusCode = 502
            $errorBytes = [System.Text.Encoding]::UTF8.GetBytes("Proxy Error: $($_.Exception.Message)")
            $resp.OutputStream.Write($errorBytes, 0, $errorBytes.Length)
            $resp.Close()
        } catch { }
    }
}

# =============================================================================
# 异步请求处理循环
# =============================================================================

Write-Log "✅ 异步代理服务器就绪，等待请求..."

try {
    # 创建请求处理线程池
    $requestPool = [runspacefactory]::CreateRunspacePool(1, 50)  # 最多50个并发请求
    $requestPool.Open()

    $activeRequests = @{}

    while ($listener.IsListening) {
        # 获取请求（异步）
        $result = $listener.BeginGetContext($null, $null)

        # 等待请求到达（带超时）
        $waitHandle = $result.AsyncWaitHandle
        $timeout = 500  # 0.5秒检查一次

        if ($waitHandle.WaitOne($timeout, $false)) {
            $ctx = $listener.EndGetContext($result)

            # 在新的 runspace 中处理请求
            $runspace = [runspacefactory]::CreateRunspace()
            $runspace.Open()

            $powershell = [powershell]::Create()
            $powershell.Runspace = $runspace

            # 创建 Enqueue-TokenTask 的委托
            $enqueueScript = {
                param($ResponseJson, $ModelName, $ConfigName, $Workspace, $SessionId)
                Enqueue-TokenTask -ResponseJson $ResponseJson -ModelName $ModelName -ConfigName $ConfigName -Workspace $Workspace -SessionId $SessionId
            }

            $null = $powershell.AddScript($requestHandlerScript.ToString()).
                AddArgument($ctx).
                AddArgument($ApiBaseUrl).
                AddArgument($LogFile).
                AddArgument($Verbose).
                AddArgument($enqueueScript)

            # 异步执行
            $asyncResult = $powershell.BeginInvoke()

            # 跟踪活动请求
            $reqId = [Guid]::NewGuid().ToString()
            $activeRequests[$reqId] = @{
                PowerShell = $powershell
                Runspace = $runspace
                AsyncResult = $asyncResult
                StartTime = Get-Date
            }

            # 清理已完成的请求
            $completed = $activeRequests.GetEnumerator() | Where-Object {
                try {
                    $_.Value.AsyncResult.IsCompleted
                } catch { $true }
            }

            foreach ($item in $completed) {
                try {
                    $item.Value.PowerShell.EndInvoke($item.Value.AsyncResult)
                } catch { }
                try {
                    $item.Value.PowerShell.Dispose()
                } catch { }
                try {
                    $item.Value.Runspace.Close()
                } catch { }
                $activeRequests.Remove($item.Key)
            }

            # 更新活动请求计数
            [System.Threading.Monitor]::Enter($script:RequestSyncRoot)
            try {
                $script:ActiveRequests = $activeRequests.Count
            } finally {
                [System.Threading.Monitor]::Exit($script:RequestSyncRoot)
            }

            if ($Verbose -and $activeRequests.Count -gt 0) {
                Write-Log "📊 活动请求: $($activeRequests.Count)"
            }
        }
    }
} finally {
    # 清理所有活动请求
    Write-Log "清理活动请求..."
    foreach ($item in $activeRequests.Values) {
        try {
            $item.PowerShell.Stop()
            $item.PowerShell.Dispose()
        } catch { }
        try {
            $item.Runspace.Close()
        } catch { }
    }

    $requestPool.Close()
    $listener.Stop()
    Stop-WorkerPool
    Write-Log "代理服务器已停止，所有资源已清理"
}
