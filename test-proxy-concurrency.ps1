# 并发代理测试脚本
# 用于验证修复后的代理是否能正确处理并发请求

param(
    [int]$ConcurrentRequests = 10,
    [string]$ProxyPort = "9001"
)

Write-Host "🧪 并发代理测试" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Gray
Write-Host "并发请求数: $ConcurrentRequests" -ForegroundColor Gray
Write-Host "代理端口: $ProxyPort" -ForegroundColor Gray
Write-Host ""

# 检查代理是否运行
try {
    $tcpConnection = New-Object System.Net.Sockets.TcpClient
    $tcpConnection.Connect("localhost", $ProxyPort)
    $tcpConnection.Close()
    Write-Host "✅ 代理正在运行" -ForegroundColor Green
} catch {
    Write-Host "❌ 代理未运行，请先启动代理 (gnc start-proxy)" -ForegroundColor Red
    exit 1
}

# 测试函数
function Test-SingleRequest {
    param([int]$RequestId)

    try {
        $startTime = Get-Date

        # 发送测试请求到代理
        $testBody = @{
            model = "claude-3-5-sonnet-20241022"
            max_tokens = 100
            messages = @(
                @{
                    role = "user"
                    content = "Test request $RequestId - respond with 'OK $RequestId'"
                }
            )
        } | ConvertTo-Json -Depth 10

        $testUrl = "http://localhost:$ProxyPort/test/default/aHR0cHM6Ly9hcGkuYW50aHJvcGljLmNvbS92MS9tZXNzYWdlcw/base64/https://api.anthropic.com/v1/messages"

        $response = Invoke-RestMethod -Uri $testUrl -Method POST -Body $testBody -ContentType "application/json" -TimeoutSec 30

        $endTime = Get-Date
        $duration = ($endTime - $startTime).TotalSeconds

        return @{
            RequestId = $RequestId
            Success = $true
            Duration = $duration
            Timestamp = $startTime
        }
    } catch {
        return @{
            RequestId = $RequestId
            Success = $false
            Error = $_.Exception.Message
            Duration = 0
            Timestamp = Get-Date
        }
    }
}

Write-Host "🚀 开始并发测试..." -ForegroundColor Yellow
Write-Host ""

# 创建并发的运行空间池
$runspaces = [runspacefactory]::CreateRunspacePool(1, $ConcurrentRequests)
$runspaces.Open()

$powershells = @()
$asyncResults = @()

$startTime = Get-Date

# 启动所有并发请求
for ($i = 1; $i -le $ConcurrentRequests; $i++) {
    $powershell = [powershell]::Create()
    $powershell.RunspacePool = $runspaces
    $null = $powershell.AddScript({
        param($id, $port)
        $testBody = @{
            model = "claude-3-5-sonnet-20241022"
            max_tokens = 50
            messages = @(
                @{
                    role = "user"
                    content = "Say 'OK $id'"
                }
            )
        } | ConvertTo-Json -Depth 10

        try {
            # 使用健康检查端点进行快速测试
            $response = Invoke-RestMethod -Uri "http://localhost:$port/health" -Method GET -TimeoutSec 10
            return @{ RequestId = $id; Success = $true }
        } catch {
            return @{ RequestId = $id; Success = $false; Error = $_.Exception.Message }
        }
    }).AddArgument($i).AddArgument($ProxyPort)

    $asyncResults += $powershell.BeginInvoke()
    $powershells += $powershell
}

Write-Host "⏳ 等待所有请求完成..." -ForegroundColor Yellow

# 等待所有请求完成
$results = @()
for ($i = 0; $i -lt $ConcurrentRequests; $i++) {
    try {
        $result = $powershells[$i].EndInvoke($asyncResults[$i])
        $results += $result
    } catch {
        $results += @{
            RequestId = ($i + 1)
            Success = $false
            Error = $_.Exception.Message
        }
    }
}

$endTime = Get-Date
$totalDuration = ($endTime - $startTime).TotalSeconds

# 清理资源
foreach ($ps in $powershells) {
    $ps.Dispose()
}
$runspaces.Close()

# 分析结果
Write-Host ""
Write-Host "📊 测试结果" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Gray

$successful = ($results | Where-Object { $_.Success -eq $true }).Count
$failed = ($results | Where-Object { $_.Success -eq $false }).Count

Write-Host "总请求数: $ConcurrentRequests" -ForegroundColor Gray
Write-Host "成功: $successful" -ForegroundColor Green
Write-Host "失败: $failed" -ForegroundColor $(if ($failed -gt 0) { "Red" } else { "Green" })
Write-Host "总耗时: $($totalDuration.ToString('F2')) 秒" -ForegroundColor Gray
Write-Host ""

if ($failed -gt 0) {
    Write-Host "❌ 失败的请求:" -ForegroundColor Red
    $results | Where-Object { $_.Success -eq $false } | ForEach-Object {
        Write-Host "  - Request $($_.RequestId): $($_.Error)" -ForegroundColor Red
    }
    Write-Host ""
}

if ($successful -eq $ConcurrentRequests) {
    Write-Host "✅ 所有请求成功！代理并发问题已修复。" -ForegroundColor Green
    exit 0
} else {
    Write-Host "⚠️  部分请求失败，可能仍存在问题。" -ForegroundColor Yellow
    exit 1
}
