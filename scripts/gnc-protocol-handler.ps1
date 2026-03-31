# ~/.gnc/scripts/gnc-protocol-handler.ps1
# GNC 协议处理器 - 处理 gnc://claude/ 协议并打开终端

param(
    [Parameter(Mandatory=$true)]
    [string]$ProtocolUrl
)

# 加载 System.Web 模块用于 URL 解码
Add-Type -AssemblyName System.Web

# 获取工作区目录
$workspaceDir = "$env:USERPROFILE\.gnc\workspaces"

# 解析协议 URL
try {
    # 移除协议前缀
    $queryString = $ProtocolUrl -replace '^gnc://claude\?', ''

    # 解析查询参数
    $params = [System.Web.HttpUtility]::ParseQueryString($queryString)

    $configName = [System.Web.HttpUtility]::UrlDecode($params['config'])
    $targetPath = [System.Web.HttpUtility]::UrlDecode($params['dir'])
    $shellType = [System.Web.HttpUtility]::UrlDecode($params['shell'])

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

# 读取所有工作区并验证路径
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

    # 验证路径是否在工作区列表中
    if ($targetPath -notin $validPaths) {
        [System.Windows.Forms.MessageBox]::Show(
            "无效的工作区路径，该路径不在已配置的工作区列表中。",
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

# 根据 shell 类型生成启动命令
try {
    switch ($shellType) {
        'powershell' {
            # 检测 PowerShell 7+ 是否可用
            $pwshExe = Get-Command pwsh.exe -ErrorAction SilentlyContinue
            $powerShellExe = if ($pwshExe) { $pwshExe.Source } else { "powershell.exe" }

            $command = "cd '$targetPath'; if (`$LASTEXITCODE -eq 0) { gnc '$configName' }"
            Start-Process $powerShellExe -ArgumentList '-NoExit', '-Command', $command
        }

        'powershell-legacy' {
            $command = "cd '$targetPath'; if (`$LASTEXITCODE -eq 0) { gnc '$configName' }"
            Start-Process powershell.exe -ArgumentList '-NoExit', '-Command', $command
        }

        'git-bash' {
            # 检测 Git Bash 路径
            $gitBashPaths = @(
                "$env:ProgramFiles\Git\bin\bash.exe",
                "${env:ProgramFiles(x86)}\Git\bin\bash.exe",
                "$env:LOCALAPPDATA\Programs\Git\bin\bash.exe",
                $env:GIT_BASH_PATH
            )

            $gitBashPath = $gitBashPaths | Where-Object { Test-Path $_ } | Select-Object -First 1

            if (-not $gitBashPath) {
                [System.Windows.Forms.MessageBox]::Show(
                    "未找到 Git Bash，请安装 Git 或选择其他 shell 类型。",
                    "GNC 协议错误",
                    [System.Windows.Forms.MessageBoxButtons]::OK,
                    [System.Windows.Forms.MessageBoxIcon]::Error
                )
                exit 1
            }

            $command = "cd '$targetPath' && gnc '$configName' && exec bash"
            Start-Process $gitBashPath -ArgumentList '-l', '-i', '-c', $command
        }

        'cmd' {
            $command = "cd /d $targetPath && gnc $configName"
            Start-Process cmd.exe -ArgumentList '/k', $command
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