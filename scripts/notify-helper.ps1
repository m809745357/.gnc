# GNC 通知辅助模块
# 提供 Windows 系统通知功能

function Show-BalloonNotification {
    <#
    .SYNOPSIS
        显示 Windows 系统托盘气泡通知
    .PARAMETER Title
        通知标题
    .PARAMETER Message
        通知内容
    .PARAMETER Icon
        通知图标类型: Info, Warning, Error, None
    .PARAMETER Duration
        显示时长（毫秒），默认 3000ms
    #>
    param(
        [Parameter(Mandatory=$true)]
        [string]$Title,

        [Parameter(Mandatory=$true)]
        [string]$Message,

        [ValidateSet('Info', 'Warning', 'Error', 'None')]
        [string]$Icon = 'Info',

        [int]$Duration = 3000
    )

    try {
        # 加载必要的 .NET 程序集
        Add-Type -AssemblyName System.Windows.Forms
        Add-Type -AssemblyName System.Drawing

        # 创建 NotifyIcon 实例
        $notifyIcon = New-Object System.Windows.Forms.NotifyIcon

        # 设置图标
        $iconType = [System.Windows.Forms.ToolTipIcon]::$Icon
        $notifyIcon.Icon = [System.Drawing.SystemIcons]::Information
        $notifyIcon.BalloonTipIcon = $iconType

        # 设置文本
        $notifyIcon.BalloonTipTitle = $Title
        $notifyIcon.BalloonTipText = $Message

        # 显示图标
        $notifyIcon.Visible = $true

        # 显示气泡通知
        $notifyIcon.ShowBalloonTip($Duration)

        # 创建定时器清理资源
        $timer = New-Object System.Windows.Forms.Timer
        $timer.Interval = $Duration + 500
        $timer.Add_Tick({
            $notifyIcon.Visible = $false
            $notifyIcon.Dispose()
            $timer.Stop()
            $timer.Dispose()
        })
        $timer.Start()

        # 启动消息泵（必需）
        $form = New-Object System.Windows.Forms.Form
        $form.Opacity = 0
        $form.ShowInTaskbar = $false
        $form.WindowState = [System.Windows.Forms.FormWindowState]::Minimized
        $form.Load = {
            # 在后台处理消息
            [System.Windows.Forms.Application]::DoEvents()
        }
        $form.Show()
        $form.Close()

    } catch {
        Write-Error "显示通知失败: $($_.Exception.Message)"
    }
}

function Show-ToastNotificationV2 {
    <#
    .SYNOPSIS
        使用 Windows 10/11 原生 Toast 通知（需要 BurntToast 模块）
    #>
    param(
        [Parameter(Mandatory=$true)]
        [string]$Title,

        [Parameter(Mandatory=$true)]
        [string]$Message,

        [string]$AppId = "GNC",

        [string]$Logo = ""
    )

    try {
        # 尝试使用 BurntToast 模块
        if (Get-Module -ListAvailable -Name BurntToast) {
            Import-Module BurntToast -ErrorAction Stop

            $params = @{
                Title = $Title
                Body = $Message
                AppId = $AppId
            }

            if ($Logo -and (Test-Path $Logo)) {
                $params['Logo'] = $Logo
            }

            $null = New-BurntToastNotification @params
            return $true
        }
    } catch {
        # BurntToast 不可用或失败
    }

    return $false
}

function Get-NotificationIconForEvent {
    param([string]$EventType)

    $iconMap = @{
        'Notification' = 'Info'
        'Stop' = 'Info'
        'Start' = 'Info'
        'Error' = 'Error'
        'Warning' = 'Warning'
        'Success' = 'Info'
        'Info' = 'Info'
        'TaskComplete' = 'Info'
        'AgentComplete' = 'Info'
        'ToolSuccess' = 'Info'
        'ToolError' = 'Error'
    }

    if ($iconMap.ContainsKey($EventType)) {
        return $iconMap[$EventType]
    }

    return 'Info'
}

function Show-GncNotification {
    <#
    .SYNOPSIS
        显示 GNC 系统通知（自动选择最佳方式）
    #>
    param(
        [Parameter(Mandatory=$true)]
        [string]$Title,

        [Parameter(Mandatory=$true)]
        [string]$Message,

        [string]$EventType = 'Info',

        [int]$Duration = 3000
    )

    $icon = Get-NotificationIconForEvent -EventType $EventType

    # 首先尝试原生 Toast 通知
    $toastSuccess = Show-ToastNotificationV2 -Title $Title -Message $Message

    # 如果失败，使用 Balloon Tip 通知
    if (-not $toastSuccess) {
        Show-BalloonNotification -Title $Title -Message $Message -Icon $icon -Duration $Duration
    }
}

# 导出函数
Export-ModuleMember -Function Show-BalloonNotification, Show-ToastNotificationV2, Get-NotificationIconForEvent, Show-GncNotification
