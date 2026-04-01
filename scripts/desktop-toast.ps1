param(
    [string]$Title,
    [string]$Workspace,
    [string]$Message,
    [string]$Timestamp
)

# 加载 WPF assemblies
Add-Type -AssemblyName PresentationFramework, System.Windows.Forms

# 全局变量存储窗口位置（用于多通知堆叠）
$Global:NotificationOffset = 0
if ($Global:LastNotificationTime -and ((Get-Date) - $Global:LastNotificationTime).TotalSeconds -lt 5) {
    $Global:NotificationOffset += 160
} else {
    $Global:NotificationOffset = 0
}
$Global:LastNotificationTime = Get-Date

# 时间戳格式化
if (-not $Timestamp) {
    $Timestamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
}

# 创建 XAML 窗口
$xaml = @"
<Window xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
        xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"
        Width="300" Height="150"
        WindowStyle="None" AllowsTransparency="True"
        Background="#1a1a2e" Topmost="True"
        x:Name="MainWindow">
    <Grid Margin="10">
        <StackPanel>
            <DockPanel>
                <TextBlock Text="$Title" FontWeight="Bold" Foreground="White" FontSize="14" DockPanel.Dock="Left"/>
                <Button Content="x" Width="20" Height="20" DockPanel.Dock="Right" x:Name="CloseBtn" Background="Transparent" Foreground="#666" BorderThickness="0"/>
            </DockPanel>
            <TextBlock Text="工作区: $Workspace" Foreground="#aaa" Margin="0,5,0,0" FontSize="11"/>
            <TextBlock Text="$Message" Foreground="White" Margin="0,10,0,0" TextWrapping="Wrap" FontSize="12"/>
            <TextBlock Text="$Timestamp" Foreground="#666" FontSize="10" Margin="0,5,0,0"/>
            <StackPanel Orientation="Horizontal" Margin="0,10,0,0" HorizontalAlignment="Center">
                <Button Content="查看详情" Width="80" Margin="5,0" x:Name="DetailBtn" Background="#0f4c75" Foreground="White" BorderThickness="0"/>
                <Button Content="忽略" Width="60" Margin="5,0" x:Name="IgnoreBtn" Background="#333" Foreground="White" BorderThickness="0"/>
            </StackPanel>
        </StackPanel>
    </Grid>
</Window>
"@

# 解析 XAML
$window = [Windows.Markup.XamlReader]::Parse($xaml)

# 获取按钮引用
$closeBtn = $window.FindName('CloseBtn')
$detailBtn = $window.FindName('DetailBtn')
$ignoreBtn = $window.FindName('IgnoreBtn')

# 绑定事件
$closeBtn.Add_Click({ $window.Close() })
$ignoreBtn.Add_Click({ $window.Close() })
$detailBtn.Add_Click({
    Start-Process "http://localhost:3000"
    $window.Close()
})

# 设置位置（右下角，考虑堆叠偏移）
$screen = [System.Windows.Forms.Screen]::PrimaryScreen
$window.Left = $screen.WorkingArea.Right - 320
$window.Top = $screen.WorkingArea.Bottom - 170 - $Global:NotificationOffset

# 自动关闭计时器
$timer = New-Object System.Windows.Threading.DispatcherTimer
$timer.Interval = [TimeSpan]::FromSeconds(10)
$timer.Add_Tick({
    $window.Close()
    $Global:NotificationOffset = 0
})
$timer.Start()

# 窗口关闭时停止计时器
$window.Add_Closed({ $timer.Stop() })

# 显示窗口（非阻塞）
$window.Show()