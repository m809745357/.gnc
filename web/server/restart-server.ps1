# 检查并重启 GNC 服务器
Write-Host "=== GNC 服务器重启助手 ===" -ForegroundColor Cyan
Write-Host ""

# 1. 查找占用端口 3000 的进程
Write-Host "[1] 检查端口 3000..." -ForegroundColor Yellow
$process = Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue |
    Select-Object -ExpandProperty OwningProcess |
    Select-Object -Unique

if ($process) {
    $procInfo = Get-Process -Id $process -ErrorAction SilentlyContinue
    Write-Host "    发现进程: $($procInfo.ProcessName) (PID: $process)" -ForegroundColor Red
    Write-Host ""

    # 询问是否停止
    $response = Read-Host "    是否停止此进程? (Y/N)"
    if ($response -eq 'Y' -or $response -eq 'y') {
        Write-Host "    正在停止进程..." -ForegroundColor Yellow
        Stop-Process -Id $process -Force
        Start-Sleep -Seconds 2
        Write-Host "    ✓ 进程已停止" -ForegroundColor Green
    } else {
        Write-Host "    ! 请手动停止服务器后继续" -ForegroundColor Yellow
        exit 1
    }
} else {
    Write-Host "    端口 3000 未被占用" -ForegroundColor Green
}

Write-Host ""

# 2. 确认路由文件存在
Write-Host "[2] 检查路由文件..." -ForegroundColor Yellow
$routesPath = "C:/Users/Administrator/.gnc/web/server/src/routes"

$routes = @(
    "$routesPath/stats.js",
    "$routesPath/budget.js"
)

foreach ($route in $routes) {
    if (Test-Path $route) {
        Write-Host "    ✓ $(Split-Path $route -Leaf)" -ForegroundColor Green
    } else {
        Write-Host "    ✗ $(Split-Path $route -Leaf) 不存在!" -ForegroundColor Red
        exit 1
    }
}

Write-Host ""

# 3. 启动服务器
Write-Host "[3] 启动服务器..." -ForegroundColor Yellow
Write-Host ""
Write-Host "请在新的终端窗口中运行以下命令:" -ForegroundColor Cyan
Write-Host ""
Write-Host "    cd C:/Users/Administrator/.gnc/web/server" -ForegroundColor White
Write-Host "    npm start" -ForegroundColor White
Write-Host ""
Write-Host "然后按 Ctrl+C 退出此脚本" -ForegroundColor Gray
Write-Host ""

# 等待用户启动服务器
Write-Host "等待服务器启动..." -ForegroundColor Yellow
Write-Host "(服务器启动后按任意键继续)" -ForegroundColor Gray
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")

Write-Host ""

# 4. 验证服务器
Write-Host "[4] 验证服务器..." -ForegroundColor Yellow
Start-Sleep -Seconds 2

try {
    # 测试基本 API
    $response = Invoke-RestMethod -Uri "http://localhost:3000/api/configs" -TimeoutSec 3
    Write-Host "    ✓ 基本接口正常" -ForegroundColor Green

    # 测试 stats API
    $summary = Invoke-RestMethod -Uri "http://localhost:3000/api/stats/summary" -TimeoutSec 3
    Write-Host "    ✓ 统计 API 正常" -ForegroundColor Green

    # 测试 budget API
    $budgets = Invoke-RestMethod -Uri "http://localhost:3000/api/budgets" -TimeoutSec 3
    Write-Host "    ✓ 预算 API 正常" -ForegroundColor Green

    # 测试 check/all API
    $checkAll = Invoke-RestMethod -Uri "http://localhost:3000/api/budgets/check/all" -TimeoutSec 3
    Write-Host "    ✓ 预算检查 API 正常" -ForegroundColor Green

    Write-Host ""
    Write-Host "=== 所有 API 验证通过！=== " -ForegroundColor Green
    Write-Host ""
    Write-Host "现在可以访问以下页面:" -ForegroundColor Cyan
    Write-Host "  - 统计页面: http://localhost:3000/stats" -ForegroundColor White
    Write-Host "  - 预算管理: http://localhost:3000/budgets" -ForegroundColor White

} catch {
    Write-Host ""
    Write-Host "API 验证失败: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host ""
    Write-Host "请检查:" -ForegroundColor Yellow
    Write-Host "  1. 服务器是否成功启动" -ForegroundColor White
    Write-Host "  2. 终端是否有错误信息" -ForegroundColor White
    Write-Host "  3. 端口 3000 是否被占用" -ForegroundColor White
}
