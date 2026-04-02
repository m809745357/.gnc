# GNC Token Tracking Proxy
# 简化版本，专注于稳定性

param([int]$Port, [string]$ApiBaseUrl, [string]$LogFile, [switch]$Verbose)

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

Write-Log "Proxy started on port $Port"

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

            # Read body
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

                # Filter incompatible fields
                try {
                    $reqObj = $originalBody | ConvertFrom-Json
                    $modelName = $reqObj.model
                    $filtered = $reqObj.PSObject.Copy()
                    if ($filtered.PSObject.Properties.Name -contains 'output_config') {
                        $filtered.PSObject.Properties.Remove('output_config')
                    }
                    if ($filtered.PSObject.Properties.Name -contains 'tools') {
                        $filtered.PSObject.Properties.Remove('tools')
                    }
                    $body = $filtered | ConvertTo-Json -Depth 10 -Compress
                } catch {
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

            # Extract session ID from headers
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

            # Send response
            $resp.StatusCode = [int]$webResp.StatusCode
            $resp.OutputStream.Write($responseBytes, 0, $responseBytes.Length)
            $resp.Close()

            Write-Log "← $($webResp.StatusCode) ($($responseBytes.Length) bytes)"

            # Token extraction (async - fire and forget)
            $scriptBlock = {
                param($responseBody, $modelName, $gncConfig, $gncWorkspace, $sessionId, $apiBaseUrl, $logFile)

                $AsyncLog = {
                    param($msg)
                    $timestamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
                    $logMsg = "[ASYNC $timestamp] $msg"
                    Write-Host $logMsg
                    if ($logFile) {
                        try { Add-Content -Path $logFile -Value $logMsg } catch { }
                    }
                }

                try {
                    & $AsyncLog "=== Token Extraction Start ==="
                    & $AsyncLog "Config: $gncConfig, Model: $modelName, Session: $sessionId"

                    $dataLines = $responseBody -split '\r?\n' | Where-Object { $_ -match '^data:' }
                    $foundUsage = $false
                    $respObj = $null

                    & $AsyncLog "SSE data lines: $($dataLines.Count)"

                    if ($dataLines.Count -gt 0) {
                        foreach ($line in $dataLines) {
                            $jsonStr = $line -replace '^data:\s*', ''
                            try {
                                $dataObj = $jsonStr | ConvertFrom-Json
                                # Check if this is a message_delta with usage
                                if ($dataObj.type -eq 'message_delta' -and $dataObj.usage) {
                                    $respObj = $dataObj
                                    $foundUsage = $true
                                    & $AsyncLog "Usage found in message_delta"
                                    & $AsyncLog "Usage details: $($dataObj.usage | ConvertTo-Json -Compress)"
                                    break
                                }
                            } catch {
                                # Invalid JSON, skip
                            }
                        }
                    }

                    if (-not $foundUsage) {
                        & $AsyncLog "No SSE usage, trying direct JSON"
                        try {
                            $respObj = $responseBody | ConvertFrom-Json
                            if ($respObj.usage) {
                                $foundUsage = $true
                                & $AsyncLog "Usage found in direct JSON"
                            }
                        } catch {
                            & $AsyncLog "Failed to parse JSON: $($_.Exception.Message)"
                        }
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

                            & $AsyncLog "Tokens: $total (in: $in, out: $out)"

                            $tokenData = @{
                                workspace_id = $gncWorkspace
                                config_name = $gncConfig
                                model_name = $modelName
                                session_id = $sessionId
                                input_tokens = $in
                                output_tokens = $out
                                total_tokens = $total
                                event_type = 'response'
                            } | ConvertTo-Json -Compress

                            & $AsyncLog "Recording: $tokenData"

                            try {
                                $result = Invoke-RestMethod -Uri "$apiBaseUrl/api/stats/record" -Method POST -Body $tokenData -ContentType 'application/json' -TimeoutSec 5
                                & $AsyncLog "✓ Token recorded successfully"
                            } catch {
                                & $AsyncLog "✗ Record failed: $($_.Exception.Message)"
                            }
                        } else {
                            & $AsyncLog "Usage data found but tokens are 0"
                        }
                    } else {
                        & $AsyncLog "No usage data found"
                    }

                    & $AsyncLog "=== Token Extraction End ==="
                } catch {
                    & $AsyncLog "✗ Error: $($_.Exception.Message)"
                }
            }

            $ps = [PowerShell]::Create()
            $null = $ps.AddScript($scriptBlock.ToString()).AddArgument($responseBody).AddArgument($modelName).AddArgument($gncConfig).AddArgument($gncWorkspace).AddArgument($sessionId).AddArgument($ApiBaseUrl).AddArgument($LogFile)
            $ps.BeginInvoke() | Out-Null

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
    Write-Log "Proxy stopped"
}
