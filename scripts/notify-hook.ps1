param(
    [Parameter(Mandatory=$true)]
    [string]$Event,

    [Parameter(Mandatory=$false)]
    [string]$Workspace = (Get-Location).Path,

    [string]$Message,

    # Token usage tracking parameters
    [string]$ConfigName,
    [string]$ModelName,
    [int]$InputTokens = 0,
    [int]$OutputTokens = 0,
    [int]$TotalTokens = 0,
    [double]$EstimatedCost = 0.0,
    [string]$SessionId
)

# Notification type default message mapping
$defaultMessages = @{
    'user-prompt-submit' = 'Message sent, waiting for response'
    'tool-use-start'     = 'Tool execution started'
    'tool-use-end'       = 'Tool execution completed'
    'notification'       = 'Notification received'
    'stop'               = 'Task completed'
    'session_start'      = 'Session started'
    'session_end'        = 'Session ended'
}

# Build notification data
$notification = @{
    type = $Event
    workspace = $Workspace
    timestamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
    message = if ($Message) { $Message } elseif ($defaultMessages[$Event]) { $defaultMessages[$Event] } else { $Event }
}

# Send to GNC Server
try {
    $jsonBody = $notification | ConvertTo-Json -Compress
    Write-Host "Sending notification: $jsonBody" -ForegroundColor Cyan
    $response = Invoke-RestMethod -Uri 'http://localhost:3000/api/notifications' -Method POST -Body $jsonBody -ContentType 'application/json' -ErrorAction Stop
    Write-Host "Notification sent successfully!" -ForegroundColor Green
} catch {
    # Show error for debugging
    Write-Host "Notification failed: $_" -ForegroundColor Red
    Write-Host "Error details: $($_.Exception.Message)" -ForegroundColor Red
}

# Record token usage for session events
if ($Event -eq 'session_end' -and $TotalTokens -gt 0) {
    # Generate workspace ID from path
    $workspaceId = $Workspace -replace '\\', '/' -replace '^.*?/([^/]+)$', '$1'

    # Build token usage data
    $tokenData = @{
        workspace_id = $workspaceId
        config_name = if ($ConfigName) { $ConfigName } else { 'default' }
        model_name = if ($ModelName) { $ModelName } else { 'unknown' }
        session_id = $SessionId
        input_tokens = $InputTokens
        output_tokens = $OutputTokens
        total_tokens = $TotalTokens
        estimated_cost = $EstimatedCost
        event_type = 'session_end'
    }

    try {
        $tokenJson = $tokenData | ConvertTo-Json -Compress
        Write-Host "Recording token usage: $tokenJson" -ForegroundColor Cyan
        $tokenResponse = Invoke-RestMethod -Uri 'http://localhost:3000/api/stats/record' -Method POST -Body $tokenJson -ContentType 'application/json' -ErrorAction Stop
        Write-Host "Token usage recorded successfully! ID: $($tokenResponse.id)" -ForegroundColor Green
    } catch {
        # Show error but don't fail the notification
        Write-Host "Token usage recording failed: $_" -ForegroundColor Yellow
        Write-Host "Error details: $($_.Exception.Message)" -ForegroundColor Yellow
    }
}