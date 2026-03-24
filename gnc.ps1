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

if ([string]::IsNullOrWhiteSpace($ConfigName)) {
    $ConfigName = Get-DefaultConfig
}

if ($ConfigName -eq "list" -or $ConfigName -eq "ls") {
    Show-ConfigList
    exit 0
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
