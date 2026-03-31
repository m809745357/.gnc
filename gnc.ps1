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
    Write-Host "  list         List all available configs" -ForegroundColor Cyan
    Write-Host "  use [name]   Set default config" -ForegroundColor Cyan
    Write-Host "  web          Start web management dashboard" -ForegroundColor Cyan
    Write-Host "  web --port [port]  Start web dashboard on specific port" -ForegroundColor Cyan
    Write-Host "  help         Show this help" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "Examples:" -ForegroundColor Cyan
    Write-Host "  gnc glm-pro          Use GLM-Pro config" -ForegroundColor Cyan
    Write-Host "  gnc list             List all configs" -ForegroundColor Cyan
    Write-Host "  gnc use glm-pro      Set glm-pro as default" -ForegroundColor Cyan
    Write-Host "  gnc                  Use default config (current: $currentDefault)" -ForegroundColor Cyan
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

$configFile = "$GNC_CONFIGS_DIR\$ConfigName.json"

if (!(Test-Path $configFile)) {
    Write-Host "Config not found: $ConfigName" -ForegroundColor Red
    Write-Host "   File: $configFile" -ForegroundColor Red
    Write-Host ""
    Write-Host "Use 'gnc list' to see available configs" -ForegroundColor Yellow
    exit 1
}

& claude --settings $configFile @ExtraArgs
