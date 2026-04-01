param(
    [Parameter(Mandatory=$true)]
    [string]$Event,

    [Parameter(Mandatory=$false)]
    [string]$Workspace = (Get-Location).Path,

    [string]$Message
)

# Notification type default message mapping
$defaultMessages = @{
    'user-prompt-submit' = 'Message sent, waiting for response'
    'tool-use-start'     = 'Tool execution started'
    'tool-use-end'       = 'Tool execution completed'
    'notification'       = 'Notification received'
    'stop'               = 'Task completed'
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