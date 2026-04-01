param(
    [string]$Title,
    [string]$Workspace,
    [string]$Message,
    [string]$Timestamp
)

# Load WPF assemblies
Add-Type -AssemblyName PresentationFramework, PresentationCore, System.Windows.Forms, WindowsBase

# Helper function to create solid brush
function New-SolidBrush {
    param([byte]$r, [byte]$g, [byte]$b)
    $color = [Windows.Media.Color]::FromRgb($r, $g, $b)
    $brush = [Windows.Media.SolidColorBrush]::new($color)
    return $brush
}

# Global offset for notification stacking
$Global:NotificationOffset = 0
if ($Global:LastNotificationTime -and ((Get-Date) - $Global:LastNotificationTime).TotalSeconds -lt 5) {
    $Global:NotificationOffset += 170
} else {
    $Global:NotificationOffset = 0
}
$Global:LastNotificationTime = Get-Date

# Format timestamp
if (-not $Timestamp) {
    $Timestamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
}

# Create window
$window = New-Object Windows.Window
$window.Width = 360
$window.Height = 140
$window.WindowStyle = [Windows.WindowStyle]::None
$window.AllowsTransparency = $true
$window.Background = [Windows.Media.Brushes]::Transparent
$window.Topmost = $true

# Main border with background
$border = New-Object Windows.Controls.Border
$border.Background = New-SolidBrush 30 30 46
$border.CornerRadius = [Windows.CornerRadius]::new(12)
$border.BorderThickness = [Windows.Thickness]::new(1)
$border.BorderBrush = New-SolidBrush 49 50 68
$border.Margin = [Windows.Thickness]::new(0)

# Add shadow effect
$shadow = New-Object Windows.Media.Effects.DropShadowEffect
$shadow.Color = [Windows.Media.Color]::FromRgb(0,0,0)
$shadow.Direction = 270
$shadow.ShadowDepth = 4
$shadow.BlurRadius = 12
$shadow.Opacity = 0.4
$border.Effect = $shadow

# Main grid
$grid = New-Object Windows.Controls.Grid
$grid.Margin = [Windows.Thickness]::new(16)

# Column definitions
$col1 = New-Object Windows.Controls.ColumnDefinition
$col1.Width = [Windows.GridLength]::Auto
$col2 = New-Object Windows.Controls.ColumnDefinition
$col2.Width = [Windows.GridLength]::new(1, [Windows.GridUnitType]::Star)
$grid.ColumnDefinitions.Add($col1)
$grid.ColumnDefinitions.Add($col2)

# Row definitions
$row1 = New-Object Windows.Controls.RowDefinition
$row1.Height = [Windows.GridLength]::Auto
$row2 = New-Object Windows.Controls.RowDefinition
$row2.Height = [Windows.GridLength]::new(1, [Windows.GridUnitType]::Star)
$row3 = New-Object Windows.Controls.RowDefinition
$row3.Height = [Windows.GridLength]::Auto
$grid.RowDefinitions.Add($row1)
$grid.RowDefinitions.Add($row2)
$grid.RowDefinitions.Add($row3)

# Icon
$iconBorder = New-Object Windows.Controls.Border
$iconBorder.Background = New-SolidBrush 137 180 250
$iconBorder.CornerRadius = [Windows.CornerRadius]::new(10)
$iconBorder.Width = 48
$iconBorder.Height = 48
$iconBorder.Margin = [Windows.Thickness]::new(0,0,14,0)
[Windows.Controls.Grid]::SetRow($iconBorder, 0)
[Windows.Controls.Grid]::SetRowSpan($iconBorder, 2)
[Windows.Controls.Grid]::SetColumn($iconBorder, 0)

$iconText = New-Object Windows.Controls.TextBlock
$iconText.Text = "G"
$iconText.FontSize = 24
$iconText.FontWeight = [Windows.FontWeights]::Bold
$iconText.Foreground = New-SolidBrush 30 30 46
$iconText.HorizontalAlignment = [Windows.HorizontalAlignment]::Center
$iconText.VerticalAlignment = [Windows.VerticalAlignment]::Center
$iconBorder.Child = $iconText
$grid.Children.Add($iconBorder)

# Header dock panel
$headerDock = New-Object Windows.Controls.DockPanel
[Windows.Controls.Grid]::SetRow($headerDock, 1)
[Windows.Controls.Grid]::SetColumn($headerDock, 1)

# Close button
$closeBtn = New-Object Windows.Controls.Button
$closeBtn.Content = "X"
$closeBtn.Width = 28
$closeBtn.Height = 28
$closeBtn.Background = [Windows.Media.Brushes]::Transparent
$closeBtn.Foreground = New-SolidBrush 166 173 200
$closeBtn.BorderThickness = [Windows.Thickness]::new(0)
$closeBtn.FontSize = 14
$closeBtn.Cursor = [Windows.Input.Cursors]::Hand
[Windows.Controls.DockPanel]::SetDock($closeBtn, [Windows.Controls.Dock]::Right)
$closeBtn.Add_Click({
    $window.Close()
    $Global:NotificationOffset = 0
})
$headerDock.Children.Add($closeBtn)

# Title
$titleText = New-Object Windows.Controls.TextBlock
$titleText.Text = $Title
$titleText.FontWeight = [Windows.FontWeights]::SemiBold
$titleText.Foreground = New-SolidBrush 205 214 244
$titleText.FontSize = 15
$titleText.VerticalAlignment = [Windows.VerticalAlignment]::Center
$headerDock.Children.Add($titleText)
$grid.Children.Add($headerDock)

# Content stack panel
$contentStack = New-Object Windows.Controls.StackPanel
$contentStack.Margin = [Windows.Thickness]::new(0,8,0,0)
[Windows.Controls.Grid]::SetRow($contentStack, 1)
[Windows.Controls.Grid]::SetColumn($contentStack, 1)

# Message
$messageText = New-Object Windows.Controls.TextBlock
$messageText.Text = $Message
$messageText.Foreground = New-SolidBrush 186 194 222
$messageText.FontSize = 13
$messageText.TextWrapping = [Windows.TextWrapping]::Wrap
$messageText.LineHeight = 18
$contentStack.Children.Add($messageText)

# Timestamp
$timeText = New-Object Windows.Controls.TextBlock
$timeText.Text = $Timestamp
$timeText.Foreground = New-SolidBrush 108 112 134
$timeText.FontSize = 11
$timeText.Margin = [Windows.Thickness]::new(0,4,0,0)
$contentStack.Children.Add($timeText)
$grid.Children.Add($contentStack)

# Actions stack panel
$actionsStack = New-Object Windows.Controls.StackPanel
$actionsStack.Orientation = [Windows.Controls.Orientation]::Horizontal
$actionsStack.HorizontalAlignment = [Windows.HorizontalAlignment]::Right
$actionsStack.Margin = [Windows.Thickness]::new(0,12,0,0)
[Windows.Controls.Grid]::SetRow($actionsStack, 2)
[Windows.Controls.Grid]::SetColumn($actionsStack, 0)
[Windows.Controls.Grid]::SetColumnSpan($actionsStack, 2)

# Detail button
$detailBtn = New-Object Windows.Controls.Button
$detailBtn.Content = "Details"
$detailBtn.Width = 90
$detailBtn.Height = 32
$detailBtn.Margin = [Windows.Thickness]::new(0,0,8,0)
$detailBtn.Background = New-SolidBrush 137 180 250
$detailBtn.Foreground = New-SolidBrush 30 30 46
$detailBtn.BorderThickness = [Windows.Thickness]::new(0)
$detailBtn.FontSize = 12
$detailBtn.Cursor = [Windows.Input.Cursors]::Hand
$detailBtn.Add_Click({
    Start-Process "http://localhost:3000"
    $window.Close()
    $Global:NotificationOffset = 0
})
$actionsStack.Children.Add($detailBtn)

# Dismiss button
$ignoreBtn = New-Object Windows.Controls.Button
$ignoreBtn.Content = "Dismiss"
$ignoreBtn.Width = 90
$ignoreBtn.Height = 32
$ignoreBtn.Background = [Windows.Media.Brushes]::Transparent
$ignoreBtn.Foreground = New-SolidBrush 166 173 200
$ignoreBtn.BorderThickness = [Windows.Thickness]::new(1)
$ignoreBtn.BorderBrush = New-SolidBrush 69 71 90
$ignoreBtn.FontSize = 12
$ignoreBtn.Cursor = [Windows.Input.Cursors]::Hand
$ignoreBtn.Add_Click({
    $window.Close()
    $Global:NotificationOffset = 0
})
$actionsStack.Children.Add($ignoreBtn)
$grid.Children.Add($actionsStack)

$border.Child = $grid
$window.Content = $border

# Position window
$screen = [System.Windows.Forms.Screen]::PrimaryScreen
$window.Left = $screen.WorkingArea.Right - 380
$window.Top = $screen.WorkingArea.Bottom - 160 - $Global:NotificationOffset

# Show window (modal - blocks until closed)
$window.ShowDialog() | Out-Null