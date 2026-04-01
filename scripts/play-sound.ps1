param([string]$SoundFile = 'default')

# 构建声音文件路径
$soundsDir = Join-Path $env:USERPROFILE '.gnc\sounds'
$soundPath = Join-Path $soundsDir "$SoundFile.wav"

# 检查文件是否存在
if (-not (Test-Path $soundPath)) {
    # 尝试默认通知音
    $soundPath = Join-Path $soundsDir 'notify.wav'
    if (-not (Test-Path $soundPath)) {
        exit 0
    }
}

# 播放声音
try {
    $player = New-Object System.Media.SoundPlayer $soundPath
    $player.Play()
} catch {
    # 静默失败
}