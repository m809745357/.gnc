# GNC Token Tracking Proxy
# 后台作业队列版本，解决并发问题和工具调用问题

param([int]$Port, [string]$ApiBaseUrl, [string]$LogFile, [switch]$Verbose)

# =============================================================================
# 全局变量 - 后台作业队列系统
# =============================================================================
$script:JobQueue = [System.Collections.Queue]::new()
$script:QueueSyncRoot = [object]::new()
$script:MaxWorkerJobs = 5
$script:WorkerJobs = @()
$script:JobRunning = $true

function Write-Log {
    param([string]$M)
    $timestamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
    if ($Verbose) { Write-Host "[$timestamp] $M" }
    if ($LogFile) {
        try {
            Add-Content -Path $LogFile -Value "[$timestamp] $M" -EA Stop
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

Write-Log "Proxy started on port $Port with $MaxWorkerJobs worker jobs"

# =============================================================================
# 后台作业队列系统函数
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

        Write-WorkerLog "Started and ready for tasks"

        while ($true) {
            Start-Sleep -Milliseconds 100

            if (-not $JobRunningRef.Value) {
                Write-WorkerLog "Shutting down"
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
                Write-WorkerLog "Processing task for session: $($task.session_id)"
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
                                Write-WorkerLog "✓ Token recorded"
                            } catch {
                                Write-WorkerLog "✗ Failed to record: $($_.Exception.Message)"
                            }
                        }
                    } else {
                        Write-WorkerLog "ℹ️  No usage data found"
                    }
                } catch {
                    Write-WorkerLog "✗ Task processing error: $($_.Exception.Message)"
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
    Write-Log "Stopping worker pool..."
    $script:JobRunning = $false

    foreach ($job in $script:WorkerJobs) {
        try {
            $job.PowerShell.Stop()
            $job.PowerShell.EndInvoke($job.AsyncResult)
            $job.PowerShell.Dispose()
            $job.Runspace.Close()
            $job.Runspace.Dispose()
            Write-Log "✓ Worker $($job.WorkerId) stopped"
        } catch {
            Write-Log "⚠ Warning stopping worker $($job.WorkerId): $($_.Exception.Message)"
        }
    }

    $script:WorkerJobs = @()
    Write-Log "Worker pool stopped"
}

# 初始化工作池
Write-Log "Initializing worker pool..."
for ($i = 1; $i -le $MaxWorkerJobs; $i++) {
    $job = Start-WorkerJob -WorkerId $i
    $script:WorkerJobs += $job
    Write-Log "✓ Worker $i started"
}
Write-Log "Worker pool initialized with $MaxWorkerJobs workers"

# =============================================================================
# 主请求处理循环
# =============================================================================

try {
    while ($listener.IsListening) {
        $ctx = $null
        try {
            $ctx = $listener.GetContext()
            $req = $ctx.Request
            $resp = $ctx.Response

            # Health check
            if ($req.Url.AbsolutePath -eq '/health') {
                $resp.StatusCode = 200
                $resp.Close()
                continue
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

                # Only remove output_config, keep everything else including tools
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
                Write-Log "Session ID: $sessionId"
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

            Write-Log "→ $realApiUrl"

            # Forward request
            $webReq = [System.Net.WebRequest]::Create($realApiUrl)
            $webReq.Method = $req.HttpMethod
            $webReq.Timeout = 30000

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

            $responseBody = [System.Text.Encoding]::UTF8.GetString($responseBytes)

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
            $resp.OutputStream.Write($responseBytes, 0, $responseBytes.Length)
            $resp.Close()

            Write-Log "← $($webResp.StatusCode) ($($responseBytes.Length) bytes)"

            # Enqueue token extraction task
            if ($responseBody) {
                try {
                    Enqueue-TokenTask -ResponseJson $responseBody -ModelName $modelName -ConfigName $gncConfig -Workspace $gncWorkspace -SessionId $sessionId

                    [System.Threading.Monitor]::Enter($script:QueueSyncRoot)
                    try {
                        $queueSize = $script:JobQueue.Count
                    } finally {
                        [System.Threading.Monitor]::Exit($script:QueueSyncRoot)
                    }

                    if ($Verbose -and $queueSize -gt 0) {
                        Write-Log "📥 Queue size: $queueSize"
                    }
                } catch {
                    Write-Log "⚠ Failed to enqueue token task: $($_.Exception.Message)"
                }
            }

        } catch {
            Write-Log "Error: $($_.Exception.Message)"
            try {
                $resp.StatusCode = 502
                $resp.Close()
            } catch { }
        }
    }
} finally {
    $listener.Stop()
    Stop-WorkerPool
    Write-Log "Proxy stopped and all resources cleaned up"
}
