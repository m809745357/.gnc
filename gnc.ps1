# GNC Configuration Management Script

param(
    [Parameter(Position=0)]
    [string]$ConfigName,

    [Parameter(Position=1, ValueFromRemainingArguments=$true)]
    [string[]]$ExtraArgs
)

$GNC_CONFIGS_DIR = "$env:USERPROFILE\.gnc\configs"
$GNC_DEFAULT_FILE = "$env:USERPROFILE\.gnc\default"
$DEFAULT_CONFIG = "glm"

function Get-DefaultConfig {
    if (Test-Path $GNC_DEFAULT_FILE) {
        $default = Get-Content $GNC_DEFAULT_FILE -Raw
        return $default.Trim()
    }
    return $DEFAULT_CONFIG
}

function Set-DefaultConfig {
    param([string]$ConfigName)

    $configFile = "$GNC_CONFIGS_DIR\$ConfigName.json"

    if (!(Test-Path $configFile)) {
        Write-Host "Config not found: $ConfigName" -ForegroundColor Red
        return $false
    }

    Set-Content -Path $GNC_DEFAULT_FILE -Value $ConfigName -NoNewline
    Write-Host "Default config set to: $ConfigName" -ForegroundColor Green
    return $true
}

function Show-Help {
    $currentDefault = Get-DefaultConfig
    Write-Host ""
    Write-Host "GNC Configuration Manager" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "Usage: gnc [config-name|command]" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "Commands:" -ForegroundColor Cyan
    Write-Host "  list                List all available configs" -ForegroundColor Cyan
    Write-Host "  use [name]          Set default config" -ForegroundColor Cyan
    Write-Host "  web                 Start web management dashboard" -ForegroundColor Cyan
    Write-Host "  web --port [port]   Start web dashboard on specific port" -ForegroundColor Cyan
    Write-Host "  register            Register GNC protocol" -ForegroundColor Cyan
    Write-Host "  unregister          Unregister GNC protocol" -ForegroundColor Cyan
    Write-Host "  start-proxy         Start the token tracking proxy (persistent)" -ForegroundColor Cyan
    Write-Host "  stop-proxy          Stop the token tracking proxy" -ForegroundColor Cyan
    Write-Host "  help                Show this help" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "Examples:" -ForegroundColor Cyan
    Write-Host "  gnc glm-pro                Use GLM-Pro config" -ForegroundColor Cyan
    Write-Host "  gnc list                   List all configs" -ForegroundColor Cyan
    Write-Host "  gnc use glm-pro            Set glm-pro as default" -ForegroundColor Cyan
    Write-Host "  gnc                        Use default config (current: $currentDefault)" -ForegroundColor Cyan
    Write-Host "  gnc start-proxy            Start proxy for all gnc instances" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "Note: Token tracking proxy intercepts API calls automatically." -ForegroundColor Yellow
    Write-Host "      Multiple gnc instances share the same proxy." -ForegroundColor Yellow
    Write-Host ""
}

function Show-ConfigList {
    $currentDefault = Get-DefaultConfig

    Write-Host ""
    Write-Host "Available Configs:" -ForegroundColor Yellow
    Write-Host ""

    if (!(Test-Path $GNC_CONFIGS_DIR)) {
        Write-Host "Config directory not found: $GNC_CONFIGS_DIR" -ForegroundColor Red
        return
    }

    $configFiles = Get-ChildItem -Path $GNC_CONFIGS_DIR -Filter "*.json"

    if ($configFiles.Count -eq 0) {
        Write-Host "   (No config files found)" -ForegroundColor Gray
        return
    }

    foreach ($configFile in $configFiles) {
        $configName = $configFile.BaseName

        # 跳过非模型配置文件
        if ($configName -eq "notifications") {
            continue
        }

        $isDefault = ""

        if ($configName -eq $currentDefault) {
            $isDefault = " * (default)"
        }

        try {
            $config = Get-Content $configFile.FullName -Raw | ConvertFrom-Json
            $model = if ($config.model) { $config.model } else { "unknown" }

            Write-Host "   " -NoNewline
            Write-Host $configName -ForegroundColor Green -NoNewline
            Write-Host $isDefault -ForegroundColor Yellow -NoNewline
            Write-Host " -> " -NoNewline
            Write-Host $model -ForegroundColor Cyan
        } catch {
            Write-Host "   " -NoNewline
            Write-Host $configName -ForegroundColor Green -NoNewline
            Write-Host $isDefault -ForegroundColor Yellow
        }
    }

    Write-Host ""
}

function Start-WebDashboard {
    param([string]$Port = "3000")

    # 检测协议是否已注册
    if (-not (Check-ProtocolRegistered)) {
        Write-Host ""
        Write-Host "首次使用'在终端中打开'功能需要注册协议" -ForegroundColor Yellow
        Write-Host "   请运行: gnc register" -ForegroundColor Yellow
        Write-Host ""
    }

    $serverDir = "$env:USERPROFILE\.gnc\web\server"

    if (!(Test-Path $serverDir)) {
        Write-Host "Web backend directory not found: $serverDir" -ForegroundColor Red
        Write-Host "Please install web backend dependencies first" -ForegroundColor Yellow
        return $false
    }

    # Check for Node.js
    $nodeCmd = Get-Command node -ErrorAction SilentlyContinue
    if (!$nodeCmd) {
        Write-Host "Node.js not found, please install Node.js first" -ForegroundColor Red
        return $false
    }

    # Check if frontend is built
    $clientDistDir = "$env:USERPROFILE\.gnc\web\client\dist"
    if (!(Test-Path $clientDistDir)) {
        Write-Host "Frontend not built yet, building..." -ForegroundColor Yellow
        Push-Location "$env:USERPROFILE\.gnc\web\client"
        $buildResult = npm run build 2>&1
        Pop-Location
        if ($LASTEXITCODE -ne 0) {
            Write-Host "Frontend build failed" -ForegroundColor Red
            return $false
        }
    }

    Write-Host "Starting GNC Web Dashboard (port: $Port)..." -ForegroundColor Green
    Push-Location $serverDir
    $env:PORT = $Port
    npm start
    Pop-Location
    return $?
}

function Register-Protocol {
    # 检查脚本文件是否存在
    $scriptPath = "$env:USERPROFILE\.gnc\scripts\gnc-protocol-handler.ps1"

    if (-not (Test-Path $scriptPath)) {
        Write-Host "错误: 协议处理器脚本不存在: $scriptPath" -ForegroundColor Red
        return $false
    }

    # 注册协议到用户级别（无需管理员权限）
    try {
        # 创建 HKCU\Software\Classes\gnc
        $gncKeyPath = "HKCU:\Software\Classes\gnc"
        New-Item -Path $gncKeyPath -Force | Out-Null
        Set-ItemProperty -Path $gncKeyPath -Name "(Default)" -Value "URL:GNC Protocol" -Force
        Set-ItemProperty -Path $gncKeyPath -Name "URL Protocol" -Value "" -Force

        # 创建 shell\open\command
        $commandKeyPath = "$gncKeyPath\shell\open\command"
        New-Item -Path $commandKeyPath -Force | Out-Null

        $commandValue = "powershell.exe -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$scriptPath`" `"%1`""
        Set-ItemProperty -Path $commandKeyPath -Name "(Default)" -Value $commandValue -Force

        Write-Host "成功注册 GNC 协议" -ForegroundColor Green
        return $true
    } catch {
        Write-Host "注册协议失败: $_" -ForegroundColor Red
        return $false
    }
}

function Unregister-Protocol {
    try {
        # 删除注册表键
        Remove-Item -Path "HKCU:\Software\Classes\gnc" -Recurse -Force -ErrorAction SilentlyContinue

        Write-Host "成功注销 GNC 协议" -ForegroundColor Green
        return $true
    } catch {
        Write-Host "注销协议失败: $_" -ForegroundColor Red
        return $false
    }
}

function Check-ProtocolRegistered {
    try {
        $key = Get-Item "HKCU:\Software\Classes\gnc" -ErrorAction SilentlyContinue
        return $key -ne $null
    } catch {
        return $false
    }
}

if ([string]::IsNullOrWhiteSpace($ConfigName)) {
    $ConfigName = Get-DefaultConfig
}

if ($ConfigName -eq "list" -or $ConfigName -eq "ls") {
    Show-ConfigList
    exit 0
}

if ($ConfigName -eq "web") {
    # 解析 --port 参数
    $webPort = "3000"
    $i = 0
    while ($i -lt $ExtraArgs.Count) {
        $arg = $ExtraArgs[$i]
        # 支持 --port 8088 和 --port=8088 两种格式
        if ($arg -match "^--port=(.+)$") {
            $webPort = $matches[1]
            $i += 1
        } elseif ($arg -eq "--port" -and $i + 1 -lt $ExtraArgs.Count) {
            $webPort = $ExtraArgs[$i + 1]
            $i += 2
        } else {
            $i += 1
        }
    }
    $result = Start-WebDashboard -Port $webPort
    exit $result
}

if ($ConfigName -eq "use") {
    if ($ExtraArgs.Count -lt 1) {
        Write-Host "Please specify a config name" -ForegroundColor Red
        Write-Host ""
        Write-Host "Usage: gnc use [config-name]"
        Write-Host "Example: gnc use glm-pro"
        exit 1
    }
    $targetConfig = $ExtraArgs[0]
    if (Set-DefaultConfig -ConfigName $targetConfig) {
        exit 0
    } else {
        exit 1
    }
}

if ($ConfigName -eq "help" -or $ConfigName -eq "--help" -or $ConfigName -eq "-h") {
    Show-Help
    exit 0
}

if ($ConfigName -eq "register") {
    $result = Register-Protocol
    exit $(if ($result) { 0 } else { 1 })
}

if ($ConfigName -eq "unregister") {
    $result = Unregister-Protocol
    exit $(if ($result) { 0 } else { 1 })
}

if ($ConfigName -eq "start-proxy") {
    Write-Host "Starting GNC Token Tracking Proxy..." -ForegroundColor Cyan

    $port = 9001
    $apiBaseUrl = "http://localhost:3000"
    $logFile = "$env:USERPROFILE\.gnc\logs\proxy-debug.log"

    # 确保日志目录存在
    $logDir = Split-Path $logFile -Parent
    if (-not (Test-Path $logDir)) {
        New-Item -ItemType Directory -Path $logDir -Force | Out-Null
    }

    # 检查端口是否已被占用
    $portInUse = $false
    try {
        $tcpConnection = New-Object System.Net.Sockets.TcpClient
        $tcpConnection.Connect("localhost", $port)
        $portInUse = $tcpConnection.Connected
        $tcpConnection.Close()
    } catch {
        $portInUse = $false
    }

    if ($portInUse) {
        Write-Host "Proxy is already running on port $port" -ForegroundColor Yellow
        exit 1
    }

    # 启动代理
    $proxyScript = "$env:USERPROFILE\.gnc\scripts\proxy-server.ps1"
    if (-not (Test-Path $proxyScript)) {
        Write-Host "Proxy script not found: $proxyScript" -ForegroundColor Red
        exit 1
    }

    $processInfo = New-Object System.Diagnostics.ProcessStartInfo
    $processInfo.FileName = "powershell.exe"
    $processInfo.Arguments = "-NoProfile -ExecutionPolicy Bypass -Command `"& '$proxyScript' -Port $port -ApiBaseUrl '$apiBaseUrl' -LogFile '$logFile' -Verbose`""
    $processInfo.UseShellExecute = $false
    $processInfo.CreateNoWindow = $true

    $process = [System.Diagnostics.Process]::Start($processInfo)
    Start-Sleep -Milliseconds 500

    if ($process -and !$process.HasExited) {
        Write-Host "✓ Proxy started (PID: $($process.Id))" -ForegroundColor Green
        Write-Host "  Port: $port" -ForegroundColor Gray
        Write-Host "  Log: $logFile" -ForegroundColor Gray
        Write-Host ""
        Write-Host "Use 'gnc stop-proxy' to stop the proxy" -ForegroundColor Yellow
        exit 0
    } else {
        Write-Host "✗ Failed to start proxy" -ForegroundColor Red
        exit 1
    }
}

if ($ConfigName -eq "stop-proxy") {
    Write-Host "Stopping GNC Token Tracking Proxy..." -ForegroundColor Cyan

    $found = $false
    $port = 8080

    # 查找代理进程
    $proxyProcesses = Get-CimInstance Win32_Process -Filter "Name = 'powershell.exe'" -ErrorAction SilentlyContinue |
        Where-Object { $_.CommandLine -like '*proxy-server.ps1*' }

    foreach ($proc in $proxyProcesses) {
        Write-Host "Found proxy (PID: $($proc.ProcessId))" -ForegroundColor Cyan
        try {
            Stop-Process -Id $proc.ProcessId -Force -ErrorAction Stop
            Write-Host "✓ Stopped" -ForegroundColor Green
            $found = $true
        } catch {
            Write-Host "✗ Failed: $_" -ForegroundColor Red
        }
    }

    if (-not $found) {
        Write-Host "No proxy found running" -ForegroundColor Yellow
    }

    exit 0
}

$configFile = "$GNC_CONFIGS_DIR\$ConfigName.json"

if (!(Test-Path $configFile)) {
    Write-Host "Config not found: $ConfigName" -ForegroundColor Red
    Write-Host "   File: $configFile" -ForegroundColor Red
    Write-Host ""
    Write-Host "Use 'gnc list' to see available configs" -ForegroundColor Yellow
    exit 1
}

# =============================================================================
# Token Tracking Configuration
# =============================================================================

$proxyPort = 9001
$script:ProxyProcess = $null
$script:OriginalBaseUrl = $null

# 检查代理脚本是否存在
$proxyScript = "$env:USERPROFILE\.gnc\scripts\proxy-server.ps1"

# 检查端口是否已被占用（常驻代理）
$portInUse = $false
try {
    $tcpConnection = New-Object System.Net.Sockets.TcpClient
    $tcpConnection.Connect("localhost", $proxyPort)
    $portInUse = $tcpConnection.Connected
    $tcpConnection.Close()
} catch {
    $portInUse = $false
}

# 读取原始配置
$configContent = Get-Content $configFile -Raw | ConvertFrom-Json

# 如果有 BASE_URL 且代理可用，则使用代理
if ($configContent.env.ANTHROPIC_BASE_URL) {
    $script:OriginalBaseUrl = $configContent.env.ANTHROPIC_BASE_URL

    if ($portInUse) {
        # 使用现有常驻代理
        Write-Host "🔗 Using shared proxy" -ForegroundColor Cyan

        # 修改配置指向代理
        $originalUrl = $script:OriginalBaseUrl
        if (-not $originalUrl.EndsWith('/')) {
            $originalUrl += '/'
        }
        $configContent.env.ANTHROPIC_BASE_URL = "http://localhost:$proxyPort/$originalUrl"

        # 添加自定义头传递上下文信息
        $currentWorkspace = Get-Location

        # 设置环境变量
        $env:GNC_CONFIG_NAME = $ConfigName
        $env:GNC_WORKSPACE_ID = $currentWorkspace.Path

        # 修改配置指向代理，在 URL 中传递完整上下文
        $originalUrl = $script:OriginalBaseUrl
        if (-not $originalUrl.EndsWith('/')) {
            $originalUrl += '/'
        }

        # URL 格式: http://localhost:9001/CONFIG_NAME/workspace_encoded/base64/https://API_URL
        # 使用 base64 编码 workspace 路径以避免特殊字符问题
        $workspaceBytes = [System.Text.Encoding]::UTF8.GetBytes($currentWorkspace.Path)
        $workspaceEncoded = [System.Convert]::ToBase64String($workspaceBytes)
        $proxyUrl = "http://localhost:$proxyPort/$ConfigName/$workspaceEncoded/base64/" + $originalUrl
        $configContent.env.ANTHROPIC_BASE_URL = $proxyUrl

        # 写入临时配置文件
        $tempConfigFile = $configFile -replace '\.json$', '_proxy.json'
        $configContent | ConvertTo-Json -Depth 10 | Set-Content -Path $tempConfigFile -Force
        $configFile = $tempConfigFile

        # 写入临时配置文件
        $tempConfigFile = $configFile -replace '\.json$', '_proxy.json'
        $configContent | ConvertTo-Json -Depth 10 | Set-Content -Path $tempConfigFile -Force
        $configFile = $tempConfigFile
    } else {
        Write-Host "💡 Tip: Run 'gnc start-proxy' to enable token tracking" -ForegroundColor Yellow
    }
}

# 设置环境变量
$env:GNC_CONFIG_NAME = $ConfigName
$env:GNC_WORKSPACE_ID = (Get-Location).Path

# 执行 claude 命令
try {
    & claude --settings $configFile @ExtraArgs
} finally {
    # 删除临时配置文件
    $tempConfigFile = "$GNC_CONFIGS_DIR${ConfigName}_proxy.json"
    if (Test-Path $tempConfigFile) {
        Remove-Item $tempConfigFile -Force -ErrorAction SilentlyContinue
    }
}