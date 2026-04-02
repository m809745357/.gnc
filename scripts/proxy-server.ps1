# GNC Token Tracking Proxy
# 使用 WebRequest 替代 HttpClient

param([int]$Port, [string]$ApiBaseUrl, [string]$LogFile, [switch]$Verbose)

Add-Type -AssemblyName System.Web

function Write-Log {
    param([string]$M)
    $timestamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
    if ($Verbose) { Write-Host "[$timestamp] $M" }
    if ($LogFile) {
        try {
            Add-Content -Path $LogFile -Value "[$timestamp] $M" -EA Stop
        } catch {
            # Ignore log errors
        }
    }
}

# Disable SSL cert validation
[System.Net.ServicePointManager]::ServerCertificateValidationCallback = {
    param($sender, $certificate, $chain, $errors)
    return $true
}

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()

Write-Log "Proxy started on port $Port"

while ($listener.IsListening) {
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
    $sessionId = $null

    if ($req.HasEntityBody) {
        $sr = New-Object System.IO.StreamReader($req.InputStream)
        $body = $sr.ReadToEnd()
        $sr.Close()

        # Extract model from request body
        try {
            $reqObj = $body | ConvertFrom-Json
            $modelName = $reqObj.model
        } catch {
            # Ignore parse errors
        }
    }

    # Get session ID from headers
    if ($req.Headers['X-Claude-Code-Session-Id']) {
        $sessionId = $req.Headers['X-Claude-Code-Session-Id']
    }

    # Extract real API URL
    $rawPath = $req.Url.AbsolutePath
    Write-Log "Raw path segments: $($rawPath.Substring(1) -split '/' | ForEach-Object { "[$_]" })"

    # URL format: /CONFIG_NAME/workspace_encoded/base64/https://API_URL/path
    # Remove leading slash and split by /
    $segments = $rawPath.Substring(1) -split '/'

    Write-Log "Segment count: $($segments.Count), first 3: $($segments[0..2] -join ', ')"

    if ($segments.Count -ge 3) {
        $gncConfig = $segments[0]

        # Check if third segment is 'base64' marker
        if ($segments[2] -eq 'base64') {
            $workspaceEncoded = $segments[1]

            # Decode workspace from base64
            try {
                $workspaceBytes = [System.Convert]::FromBase64String($workspaceEncoded)
                $gncWorkspace = [System.Text.Encoding]::UTF8.GetString($workspaceBytes)
            } catch {
                $gncWorkspace = 'unknown'
            }

            # Everything after 'base64' is the API URL
            if ($segments.Count -gt 3) {
                $realApiUrl = $segments[3..($segments.Count-1)] -join '/'
            } else {
                $realApiUrl = ''
            }
        } else {
            # Fallback: treat second segment as start of API URL
            $gncWorkspace = 'unknown'
            $realApiUrl = $segments[1..($segments.Count-1)] -join '/'
        }

        # Fix single slash
        $realApiUrl = $realApiUrl -replace '^https?:/', 'https://'
        if ($realApiUrl -notmatch '^https?://') {
            $realApiUrl = 'https://' + $realApiUrl
        }

        # Add query string
        if ($req.Url.Query) {
            $realApiUrl += $req.Url.Query
        }
    } else {
        # Fallback
        $realApiUrl = $rawPath.Substring(1) + $req.Url.Query
        $gncConfig = 'default'
        $gncWorkspace = 'unknown'
    }

    Write-Log "→ $realApiUrl (config: $gncConfig, workspace: $gncWorkspace)"

    # Forward to real API using WebRequest
    try {
        $webReq = [System.Net.WebRequest]::Create($realApiUrl)
        $webReq.Method = $req.HttpMethod
        $webReq.Timeout = 30000

        # Forward headers (skip GNC custom headers)
        foreach ($key in $req.Headers.AllKeys) {
            if ($key -notlike 'X-GNC-*' -and $key -ne 'Host' -and $key -ne 'Connection' -and $key -ne 'Accept') {
                try {
                    $webReq.Headers[$key] = $req.Headers[$key]
                } catch {
                    # Some headers can't be set
                }
            }
        }

        # Forward body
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
        $sr = New-Object System.IO.StreamReader($respStream)
        $responseBody = $sr.ReadToEnd()
        $sr.Close()

        Write-Log "← $($webResp.StatusCode) (length: $($responseBody.Length))"

        # Return response to client
        $buf = [System.Text.Encoding]::UTF8.GetBytes($responseBody)
        $resp.StatusCode = 200
        $resp.OutputStream.Write($buf, 0, $buf.Length)
        $resp.Close()

        # Extract token data from response
        try {
            # Extract JSON from SSE format (data: lines)
            $dataLines = $responseBody -split '\r?\n' | Where-Object { $_ -match '^data:' }

            if ($dataLines.Count -eq 0) {
                Write-Log "No data lines found in response"
            } else {
                # Find the line containing usage data
                $usageData = $null
                foreach ($line in $dataLines) {
                    $jsonStr = $line -replace '^data:\s*', ''
                    if ($jsonStr -match 'usage') {
                        $usageData = $jsonStr
                        break
                    }
                }

                if ($usageData) {
                    $respObj = $usageData | ConvertFrom-Json

                    $inputTokens = $respObj.usage.input_tokens
                    $outputTokens = $respObj.usage.output_tokens

                    if (-not $inputTokens) { $inputTokens = $respObj.usage.prompt_tokens }
                    if (-not $outputTokens) { $outputTokens = $respObj.usage.completion_tokens }

                    if ($inputTokens -or $outputTokens) {
                        $in = if ($inputTokens) { $inputTokens } else { 0 }
                        $out = if ($outputTokens) { $outputTokens } else { 0 }
                        $total = $in + $out

                        Write-Log "Token: $total (in: $in, out: $out, model: $modelName, config: $gncConfig, session: $sessionId)"

                        $tokenData = @{
                            workspace_id = if ($gncWorkspace) { $gncWorkspace } else { 'unknown' }
                            config_name = if ($gncConfig) { $gncConfig } else { 'default' }
                            model_name = $modelName
                            session_id = if ($sessionId) { $sessionId } else { 'unknown' }
                            input_tokens = $in
                            output_tokens = $out
                            total_tokens = $total
                            event_type = 'response'
                        } | ConvertTo-Json -Compress

                        try {
                            Invoke-RestMethod -Uri "$ApiBaseUrl/api/stats/record" -Method POST -Body $tokenData -ContentType 'application/json' -TimeoutSec 5
                        } catch {
                            Write-Log "Failed to record token: $($_.Exception.Message)"
                        }
                    } else {
                        Write-Log "Usage data found but tokens are 0"
                    }
                } else {
                    Write-Log "No usage data in SSE stream"
                }
            }
        } catch {
            Write-Log "Token extraction failed: $($_.Exception.Message)"
        }

    } catch [System.Net.WebException] {
        Write-Log "WebException: $($_.Exception.Message)"
        $resp.StatusCode = 502
        try {
            if ($_.Exception.Response) {
                $errorStream = $_.Exception.Response.GetResponseStream()
                $sr = New-Object System.IO.StreamReader($errorStream)
                $errorBody = $sr.ReadToEnd()
                $sr.Close()
                $buf = [System.Text.Encoding]::UTF8.GetBytes($errorBody)
                $resp.OutputStream.Write($buf, 0, $buf.Length)
            }
        } catch {}
        $resp.Close()
    } catch {
        Write-Log "Error: $($_.Exception.Message)"
        $resp.StatusCode = 502
        $resp.Close()
    }
}

$listener.Stop()
Write-Log "Proxy stopped"
