# ~/.gnc/scripts/gnc-protocol-handler.ps1
# GNC 协议处理器 - 处理 gnc://claude/ 协议并打开终端

param(
    [Parameter(Mandatory=$true)]
    [string]$ProtocolUrl
)

# 获取用户主目录
$userProfile = [System.Environment]::GetFolderPath('UserProfile')
if ([string]::IsNullOrWhiteSpace($userProfile)) {
    $userProfile = $env:USERPROFILE
}
if ([string]::IsNullOrWhiteSpace($userProfile)) {
    $userProfile = "$env:HOME"
}
if ([string]::IsNullOrWhiteSpace($userProfile)) {
    $userProfile = "C:\Users\Administrator"
}

$ErrorActionPreference = 'Continue'

try {
    # 加载必要的程序集
    Add-Type -AssemblyName System.Web
    Add-Type -AssemblyName System.Windows.Forms
} catch {
    [System.Windows.Forms.MessageBox]::Show(
        "无法加载必要的组件: $_",
        "GNC 协议错误",
        [System.Windows.Forms.MessageBoxButtons]::OK,
        [System.Windows.Forms.MessageBoxIcon]::Error
    )
    exit 1
}

# 解析协议 URL
try {
    # 使用正则表达式提取查询字符串
    if ($ProtocolUrl -match '\?(.+)$') {
        $queryString = $matches[1]
    } else {
        $queryString = ""
    }

    # 手动解析参数
    $params = @{}
    if ($queryString) {
        foreach ($pair in $queryString.Split('&')) {
            $kv = $pair.Split('=')
            if ($kv.Count -eq 2) {
                $name = [System.Web.HttpUtility]::UrlDecode($kv[0])
                $value = [System.Web.HttpUtility]::UrlDecode($kv[1])
                $params[$name] = $value
            }
        }
    }

    $configName = $params['config']
    $targetPath = $params['dir']
    $shellType = $params['shell']

    if ([string]::IsNullOrWhiteSpace($shellType)) {
        $shellType = 'powershell'
    }
} catch {
    [System.Windows.Forms.MessageBox]::Show(
        "无效的协议 URL: $ProtocolUrl",
        "GNC 协议错误",
        [System.Windows.Forms.MessageBoxButtons]::OK,
        [System.Windows.Forms.MessageBoxIcon]::Error
    )
    exit 1
}

# 获取工作区目录
$userProfile = [System.Environment]::GetEnvironmentVariable('USERPROFILE')
$workspaceDir = Join-Path $userProfile '.gnc\workspaces'

# 验证路径
try {
    $validPaths = @()

    if (Test-Path $workspaceDir) {
        Get-ChildItem $workspaceDir -Filter "*.json" | ForEach-Object {
            try {
                $content = Get-Content $_.FullName -Raw | ConvertFrom-Json
                $validPaths += $content.path
            } catch {}
        }
    }

    if ($targetPath -notin $validPaths) {
        [System.Windows.Forms.MessageBox]::Show(
            "无效的工作区路径: $targetPath",
            "GNC 协议错误",
            [System.Windows.Forms.MessageBoxButtons]::OK,
            [System.Windows.Forms.MessageBoxIcon]::Error
        )
        exit 1
    }
} catch {
    [System.Windows.Forms.MessageBox]::Show(
        "无法验证工作区路径: $_",
        "GNC 协议错误",
        [System.Windows.Forms.MessageBoxButtons]::OK,
        [System.Windows.Forms.MessageBoxIcon]::Error
    )
    exit 1
}

# 启动终端
try {
    $command = $null
    $exePath = $null
    $arguments = @()

    # 转换路径为 Windows 格式
    $windowsPath = $targetPath -replace '/', '\'

    # 获取 gnc.ps1 的完整路径
    $actualUserProfile = $env:USERPROFILE
    if ([string]::IsNullOrWhiteSpace($actualUserProfile)) {
        $actualUserProfile = "C:\Users\Administrator"
    }
    $gncScriptPath = "$actualUserProfile\.gnc\gnc.ps1"

    switch ($shellType) {
        'powershell' {
            $pwshExe = Get-Command pwsh.exe -ErrorAction SilentlyContinue
            if ($pwshExe) {
                $exePath = $pwshExe.Path
            } else {
                $exePath = "powershell.exe"
            }
            $command = "Set-Location '$windowsPath'; & '$gncScriptPath' '$configName'"
            $arguments = @('-NoExit', '-Command', $command)
        }

        'powershell-legacy' {
            $exePath = "powershell.exe"
            $command = "Set-Location '$windowsPath'; & '$gncScriptPath' '$configName'"
            $arguments = @('-NoExit', '-Command', $command)
        }

        'git-bash' {
            $gitBashPaths = @(
                "$env:ProgramFiles\Git\bin\bash.exe",
                "${env:ProgramFiles(x86)}\Git\bin\bash.exe",
                "$env:LOCALAPPDATA\Programs\Git\bin\bash.exe",
                $env:GIT_BASH_PATH
            )
            $exePath = $gitBashPaths | Where-Object { Test-Path $_ } | Select-Object -First 1
            if (-not $exePath) {
                [System.Windows.Forms.MessageBox]::Show(
                    "未找到 Git Bash",
                    "GNC 协议错误",
                    [System.Windows.Forms.MessageBoxButtons]::OK,
                    [System.Windows.Forms.MessageBoxIcon]::Error
                )
                exit 1
            }
            $bashPath = $targetPath -replace '\\', '/' -replace '^([A-Z]):', '/$1'
            $bashGncPath = $gncScriptPath -replace '\\', '/'
            $command = "cd '$bashPath' && powershell.exe -File '$bashGncPath' '$configName' && exec bash"
            $arguments = @('-l', '-i', '-c', $command)
        }

        'cmd' {
            $exePath = "cmd.exe"
            $command = "cd /d `"$windowsPath`" && powershell.exe -File `"$gncScriptPath`" $configName"
            $arguments = @('/k', $command)
        }

        default {
            [System.Windows.Forms.MessageBox]::Show(
                "不支持的 shell 类型: $shellType",
                "GNC 协议错误",
                [System.Windows.Forms.MessageBoxButtons]::OK,
                [System.Windows.Forms.MessageBoxIcon]::Error
            )
            exit 1
        }
    }

    Start-Process -FilePath $exePath -ArgumentList $arguments -PassThru -NoNewWindow
} catch {
    [System.Windows.Forms.MessageBox]::Show(
        "无法启动终端: $_",
        "GNC 协议错误",
        [System.Windows.Forms.MessageBoxButtons]::OK,
        [System.Windows.Forms.MessageBoxIcon]::Error
    )
    exit 1
}

exit 0