# GNC Notification Hook
# 接收 Claude Code 通知事件并发送到 GNC API

param(
    # Workspace path with default fallback
    # All other data comes from stdin JSON (hook_event_name, message, etc.)
    [Parameter(Mandatory=$false)]
    [string]$Workspace = (Get-Location).Path
)

# =============================================================================
# Configuration
# =============================================================================
$hookTimestamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss.fff'
$logFile = "$env:USERPROFILE\.gnc\logs\hook-debug.log"
$apiBaseUrl = "http://localhost:3000"

# =============================================================================
# Helper Functions
# =============================================================================

function Write-DebugLog {
    param([string]$Message)
    $logEntry = "[$hookTimestamp] [$Event] $Message"
    Write-Host $logEntry
    Add-Content -Path $logFile -Value $logEntry -ErrorAction SilentlyContinue
}

# =============================================================================
# Read stdin JSON (Notification hook input)
# =============================================================================
$Event = $null
$Message = $null
$script:HookData = $null

try {
    $stdinInput = [Console]::In.ReadToEnd()
    if ($stdinInput -and $stdinInput.Trim()) {
        $script:HookData = $stdinInput | ConvertFrom-Json

        # Extract basic fields from stdin JSON
        if ($script:HookData.hook_event_name) {
            $Event = $script:HookData.hook_event_name
        }
        if ($script:HookData.message) {
            $Message = $script:HookData.message
        }
        if ($script:HookData.cwd) {
            $Workspace = $script:HookData.cwd
        }
    }
} catch {
    # Silently continue if stdin read fails (backward compatibility)
}

# =============================================================================
# Main Execution
# =============================================================================

Write-DebugLog "=== Hook Started ==="
Write-DebugLog "Workspace: $Workspace"
Write-DebugLog "Event: $Event"

# Default messages for common events
$defaultMessages = @{
    'Notification'       = 'Notification received'
    'Stop'               = 'Task completed'
    'user-prompt-submit' = 'Message sent'
    'tool-use-start'     = 'Tool execution started'
    'tool-use-end'       = 'Tool execution completed'
}

# Build notification payload
$notificationMessage = if ($Message) {
    $Message
} elseif ($Event -and $defaultMessages.ContainsKey($Event)) {
    $defaultMessages[$Event]
} else {
    if ($Event) { $Event } else { 'Notification' }
}

$notification = @{
    type = $Event
    workspace = $Workspace
    timestamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
    message = $notificationMessage
}

# Send notification to GNC API
try {
    $jsonBody = $notification | ConvertTo-Json -Compress
    $response = Invoke-RestMethod -Uri "$apiBaseUrl/api/notifications" `
        -Method POST `
        -Body $jsonBody `
        -ContentType 'application/json' `
        -ErrorAction Stop

    Write-DebugLog "Notification sent successfully"
} catch {
    Write-DebugLog "Notification failed: $($_.Exception.Message)"
}

Write-DebugLog "=== Hook Completed ==="
