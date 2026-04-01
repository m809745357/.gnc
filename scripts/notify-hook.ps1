param(
    [Parameter(Mandatory=$true)]
    [string]$Event,

    [Parameter(Mandatory=$true)]
    [string]$Workspace,

    [string]$Message
)

# 通知类型默认消息映射
$defaultMessages = @{
    'user-prompt-submit' = '已发送消息，等待响应'
    'tool-use-start'     = '开始执行工具'
    'tool-use-end'       = '工具执行完成'
    'notification'       = '收到通知'
    'stop'               = '任务已完成'
}

# 构建通知数据
$notification = @{
    type = $Event
    workspace = $Workspace
    timestamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
    message = if ($Message) { $Message } elseif ($defaultMessages[$Event]) { $defaultMessages[$Event] } else { $Event }
}

# 发送到 GNC Server
try {
    $jsonBody = $notification | ConvertTo-Json -Compress
    Invoke-RestMethod -Uri 'http://localhost:3000/api/notifications' -Method POST -Body $jsonBody -ContentType 'application/json' -ErrorAction Stop | Out-Null
} catch {
    # 静默失败，不影响 Claude Code 主流程
    Write-Debug "通知发送失败: $_"
}