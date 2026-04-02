# GNC Notification Hook
# 接收 Claude Code 通知事件并显示 Windows 系统通知

param(
    [Parameter(Mandatory=$false)]
    [string]$Workspace = (Get-Location).Path,
    [switch]$NoSystemNotification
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
    try { Add-Content -Path $logFile -Value $logEntry } catch { }
}

function Get-NotificationLabel {
    param([string]$EventType)
    $labels = @{
        'Notification' = '[通知]'
        'Stop' = '[完成]'
        'Start' = '[启动]'
        'Error' = '[错误]'
        'Warning' = '[警告]'
        'Success' = '[成功]'
        'Info' = '[信息]'
        'TaskComplete' = '[任务完成]'
        'AgentComplete' = '[代理完成]'
        'ToolSuccess' = '[工具成功]'
        'ToolError' = '[工具失败]'
    }
    if ($labels.ContainsKey($EventType)) { return $labels[$EventType] }
    return '[通知]'
}

function Show-BalloonNotification {
    param([string]$Title, [string]$Message, [int]$Duration = 4000)
    try {
        Add-Type -AssemblyName System.Windows.Forms
        $notifyIcon = New-Object System.Windows.Forms.NotifyIcon
        $notifyIcon.Icon = [System.Drawing.SystemIcons]::Information
        $notifyIcon.BalloonTipIcon = [System.Windows.Forms.ToolTipIcon]::Info
        $notifyIcon.BalloonTipTitle = $Title
        $notifyIcon.BalloonTipText = $Message
        $notifyIcon.Visible = $true
        $notifyIcon.ShowBalloonTip($Duration)
        Start-Sleep -Milliseconds 500
        $notifyIcon.Visible = $false
        $notifyIcon.Dispose()
    } catch {
        Write-DebugLog "[FAIL] Notification display failed: $($_.Exception.Message)"
    }
}

# =============================================================================
# Read stdin JSON
# =============================================================================
$Event = $null
$Message = $null
$script:HookData = $null

try {
    $stdinInput = [Console]::In.ReadToEnd()
    if ($stdinInput -and $stdinInput.Trim()) {
        $script:HookData = $stdinInput | ConvertFrom-Json
        if ($script:HookData.hook_event_name) { $Event = $script:HookData.hook_event_name }
        if ($script:HookData.message) { $Message = $script:HookData.message }
        if ($script:HookData.cwd) { $Workspace = $script:HookData.cwd }
    }
} catch { }

# =============================================================================
# Main Execution
# =============================================================================
Write-DebugLog "=== Hook Started ==="
Write-DebugLog "Workspace: $Workspace"
Write-DebugLog "Event: $Event"

$defaultMessages = @{
    'Notification' = 'Notification received'
    'Stop' = 'Task completed'
    'Start' = 'Task started'
    'Error' = 'An error occurred'
    'Warning' = 'Warning'
    'Success' = 'Operation successful'
    'TaskComplete' = 'Task completed successfully'
    'AgentComplete' = 'Agent finished'
}

$notificationMessage = if ($Message) {
    $Message
} elseif ($Event -and $defaultMessages.ContainsKey($Event)) {
    $defaultMessages[$Event]
} else {
    if ($Event) { $Event } else { 'Notification' }
}

# =============================================================================
# Display Windows System Notification
# =============================================================================
if (-not $NoSystemNotification) {
    $label = Get-NotificationLabel -EventType $Event
    $title = if ($Event) { "GNC $label" } else { "GNC Notification" }

    try {
        Show-BalloonNotification -Title $title -Message $notificationMessage
        Write-DebugLog "[OK] System notification displayed"
    } catch {
        Write-DebugLog "[FAIL] System notification failed: $($_.Exception.Message)"
    }
}

# =============================================================================
# Send notification to GNC API (使用异步调用)
# =============================================================================
$notification = @{
    type = $Event
    workspace = $Workspace
    timestamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
    message = $notificationMessage
}

try {
    $jsonBody = $notification | ConvertTo-Json -Compress
    $apiUrl = "$apiBaseUrl/api/notifications"

    # 直接异步调用，不使用 Start-Job 避免嵌套问题
    Invoke-RestMethod -Uri $apiUrl -Method POST -Body $jsonBody -ContentType 'application/json' -TimeoutSec 1 -ErrorAction SilentlyContinue | Out-Null

    Write-DebugLog "[OK] API notification sent"
} catch {
    Write-DebugLog "[WARN] API notification skipped"
}

Write-DebugLog "=== Hook Completed ==="
