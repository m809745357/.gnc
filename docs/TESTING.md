# GNC Token 使用统计功能 - 测试指南

本文档提供 Token 使用统计和预算监控功能的完整测试指南。

## 📋 目录

- [前置准备](#前置准备)
- [后端 API 测试](#后端-api-测试)
- [钩子脚本测试](#钩子脚本测试)
- [前端页面测试](#前端页面测试)
- [单元测试](#单元测试)
- [端到端测试](#端到端测试)
- [数据库验证](#数据库验证)
- [性能测试](#性能测试)

---

## 前置准备

### 1. 确保服务器运行

```powershell
# 检查服务器状态
curl http://localhost:3000/api/configs

# 如果服务器未运行，启动它
cd C:/Users/Administrator/.gnc/web/server
npm start
```

### 2. 准备测试工具

安装必要的测试工具：

```powershell
# 确保可以使用 curl（Windows 10+ 内置）
curl --version

# 或使用 PowerShell 的 Invoke-RestMethod
# 无需额外安装
```

### 3. 清理测试数据

```powershell
# 删除测试数据库（可选）
Remove-Item "$env:USERPROFILE\.gnc\data\stats.db" -Force -ErrorAction SilentlyContinue
```

---

## 后端 API 测试

### 测试 1: 记录 Token 使用

**目的**: 验证 Token 使用记录功能

```powershell
# 方法 1: 使用 curl
curl -X POST http://localhost:3000/api/stats/record `
  -H "Content-Type: application/json" `
  -d '{
    "workspace_id": "test-project",
    "config_name": "glm-pro",
    "model_name": "glm-4.7",
    "input_tokens": 1500,
    "output_tokens": 800,
    "total_tokens": 2300,
    "estimated_cost": 0.023,
    "event_type": "session_end"
  }'

# 方法 2: 使用 PowerShell
$body = @{
    workspace_id = "test-project"
    config_name = "glm-pro"
    model_name = "glm-4.7"
    input_tokens = 1500
    output_tokens = 800
    total_tokens = 2300
    estimated_cost = 0.023
    event_type = "session_end"
} | ConvertTo-Json

Invoke-RestMethod -Uri "http://localhost:3000/api/stats/record" `
  -Method POST -Body $body -ContentType "application/json"
```

**预期结果**:
```json
{
  "success": true,
  "id": 1
}
```

### 测试 2: 验证必需字段

**目的**: 验证 API 正确处理缺失的必需字段

```powershell
# 缺少必需字段
$body = @{
    config_name = "glm-pro"
    # 缺少 workspace_id, model_name, event_type
} | ConvertTo-Json

try {
    Invoke-RestMethod -Uri "http://localhost:3000/api/stats/record" `
      -Method POST -Body $body -ContentType "application/json"
} catch {
    Write-Host "错误: $($_.Exception.Message)" -ForegroundColor Red
}
```

**预期结果**:
```json
{
  "success": false,
  "error": "Missing required field: workspace_id"
}
```

### 测试 3: 获取统计汇总

**目的**: 验证汇总数据计算

```powershell
# 先插入多条记录
1..5 | ForEach-Object {
    $body = @{
        workspace_id = "test-project"
        config_name = "glm-pro"
        model_name = "glm-4.7"
        input_tokens = 1000 * $_
        output_tokens = 500 * $_
        total_tokens = 1500 * $_
        estimated_cost = 0.015 * $_
        event_type = "session_end"
    } | ConvertTo-Json

    Invoke-RestMethod -Uri "http://localhost:3000/api/stats/record" `
      -Method POST -Body $body -ContentType "application/json" | Out-Null
}

# 获取汇总
$summary = Invoke-RestMethod -Uri "http://localhost:3000/api/stats/summary?days=7"
$summary | ConvertTo-Json -Depth 10
```

**预期结果**:
- `summary.summary` 包含按日期分组的记录
- `summary.total.total_tokens` 为所有记录之和
- `summary.total.sessions` 为会话数

### 测试 4: 按配置获取统计

**目的**: 验证按配置筛选功能

```powershell
Invoke-RestMethod -Uri "http://localhost:3000/api/stats/config/glm-pro"
```

**预期结果**:
```json
{
  "config_name": "glm-pro",
  "stats": [...],
  "total": {
    "total_tokens": 5250,
    "total_cost": 0.0525,
    "sessions": 5
  }
}
```

### 测试 5: 获取趋势数据

**目的**: 验证趋势数据计算

```powershell
$trend = Invoke-RestMethod -Uri "http://localhost:3000/api/stats/trend?granularity=daily&days=7"
$trend | ConvertTo-Json -Depth 10
```

**预期结果**: 返回按日期聚合的趋势数据数组

### 测试 6: 创建预算

**目的**: 验证预算创建功能

```powershell
$budgetBody = @{
    config_name = "glm-pro"
    period = "daily"
    token_limit = 100000
    cost_limit = 1.0
    alert_threshold = 0.8
} | ConvertTo-Json

$budget = Invoke-RestMethod -Uri "http://localhost:3000/api/budgets" `
  -Method POST -Body $budgetBody -ContentType "application/json"

$budget | ConvertTo-Json
```

**预期结果**:
```json
{
  "success": true,
  "action": "created",
  "id": 1
}
```

### 测试 7: 获取所有预算

```powershell
$budgets = Invoke-RestMethod -Uri "http://localhost:3000/api/budgets"
$budgets | ConvertTo-Json -Depth 10
```

### 测试 8: 检查预算状态

**目的**: 验证预算状态计算

```powershell
# 先创建一些使用数据
1..10 | ForEach-Object {
    $body = @{
        workspace_id = "test"
        config_name = "glm-pro"
        model_name = "glm-4.7"
        input_tokens = 5000
        output_tokens = 3000
        total_tokens = 8000
        estimated_cost = 0.08
        event_type = "session_end"
    } | ConvertTo-Json

    Invoke-RestMethod -Uri "http://localhost:3000/api/stats/record" `
      -Method POST -Body $body -ContentType "application/json" | Out-Null
}

# 检查预算状态
$status = Invoke-RestMethod -Uri "http://localhost:3000/api/budgets/glm-pro/check"
$status | ConvertTo-Json -Depth 10
```

**预期结果**:
- `has_budget`: true
- `usage.total_tokens`: 累计使用量
- `alerts`: 可能包含告警信息

### 测试 9: 更新预算

```powershell
$updateBody = @{
    token_limit = 200000  # 更新限额
} | ConvertTo-Json

Invoke-RestMethod -Uri "http://localhost:3000/api/budgets/glm-pro" `
  -Method PUT -Body $updateBody -ContentType "application/json"
```

### 测试 10: 删除预算

```powershell
Invoke-RestMethod -Uri "http://localhost:3000/api/budgets/glm-pro" `
  -Method DELETE
```

---

## 钩子脚本测试

### 测试 1: 基本通知功能

```powershell
C:/Users/Administrator/.gnc/scripts/notify-hook.ps1 `
  -Event 'notification' `
  -Message '测试通知'
```

**预期结果**:
- 控制台输出 "Notification sent successfully!"
- Web 界面显示通知

### 测试 2: Token 使用记录

```powershell
C:/Users/Administrator/.gnc/scripts/notify-hook.ps1 `
  -Event 'session_end' `
  -ConfigName 'glm-pro' `
  -ModelName 'glm-4.7' `
  -InputTokens 1500 `
  -OutputTokens 800 `
  -TotalTokens 2300 `
  -EstimatedCost 0.023 `
  -SessionId 'test-session-123'
```

**预期结果**:
- 控制台输出 "Notification sent successfully!"
- 控制台输出 "Token usage recorded successfully! ID: X"
- 数据库中新增记录

### 测试 3: 完整会话流程

```powershell
# 会话开始
C:/Users/Administrator/.gnc/scripts/notify-hook.ps1 `
  -Event 'session_start' `
  -SessionId 'test-session-456'

# 模拟多次对话
1..3 | ForEach-Object {
    Start-Sleep -Milliseconds 100
    C:/Users/Administrator/.gnc/scripts/notify-hook.ps1 `
      -Event 'user-prompt-submit' `
      -Message "对话 $_"
}

# 会话结束（自动记录 Token）
C:/Users/Administrator/.gnc/scripts/notify-hook.ps1 `
  -Event 'session_end' `
  -ConfigName 'glm-pro' `
  -ModelName 'glm-4.7' `
  -InputTokens 2000 `
  -OutputTokens 1500 `
  -TotalTokens 3500 `
  -EstimatedCost 0.035 `
  -SessionId 'test-session-456'
```

---

## 前端页面测试

### 测试 1: 统计页面功能

**步骤**:
1. 打开浏览器访问 http://localhost:3000/stats
2. 验证页面元素

**检查清单**:
- [ ] 页面正常加载（赛博工业风格）
- [ ] 显示时间范围选择器（今天/本周/本月/自定义）
- [ ] 显示配置筛选下拉框
- [ ] 显示 3 个汇总卡片：
  - [ ] 总 Tokens
  - [ ] 总费用
  - [ ] 会话数
- [ ] 显示 ECharts 趋势图表
- [ ] 显示记录列表（带分页）

**交互测试**:
1. 点击"本周"按钮，验证图表更新
2. 选择配置"glm-pro"，验证数据筛选
3. 点击分页按钮，验证翻页功能

### 测试 2: 预算管理页面

**步骤**:
1. 访问 http://localhost:3000/budgets

**检查清单**:
- [ ] 页面正常加载
- [ ] 显示"新建预算"按钮
- [ ] 显示状态概览卡片（超限/告警/正常/总数）

**创建预算测试**:
1. 点击"新建预算"按钮
2. 验证模态框打开
3. 填写表单：
   - 配置名称: glm-pro
   - 周期: 每日
   - Token 限制: 50000
   - 费用限制: 0.5
   - 告警阈值: 80%
4. 点击"创建"

**预期结果**:
- 预算出现在列表中
- 显示进度条
- 显示"已启用"状态

**编辑预算测试**:
1. 点击预算项的编辑按钮（✎）
2. 修改 Token 限制
3. 点击"更新"

**删除预算测试**:
1. 点击预算项的删除按钮（×）
2. 确认删除对话框
3. 验证预算被移除

### 测试 3: 预算告警功能

**准备**:
1. 创建一个低限额预算：
   - Token 限制: 10000
   - 周期: 每日
   - 告警阈值: 80%

2. 创建测试数据：

```powershell
# 创建 90% 使用量的数据
900 / 10000 * 100 = 9 条记录

1..9 | ForEach-Object {
    $body = @{
        workspace_id = "test"
        config_name = "glm-pro"
        model_name = "glm-4.7"
        input_tokens = 1000
        output_tokens = 111
        total_tokens = 1111
        event_type = "session_end"
    } | ConvertTo-Json

    Invoke-RestMethod -Uri "http://localhost:3000/api/stats/record" `
      -Method POST -Body $body -ContentType "application/json" | Out-Null
}
```

**验证**:
- [ ] 刷新预算页面
- [ ] 显示告警图标（⚡）
- [ ] 进度条显示为黄色（警告状态）
- [ ] 显示告警消息："Token使用率达 90%"

### 测试 4: 预算超限测试

```powershell
# 创建超限数据
1..12 | ForEach-Object {
    $body = @{
        workspace_id = "test"
        config_name = "glm-pro"
        model_name = "glm-4.7"
        input_tokens = 1000
        output_tokens = 111
        total_tokens = 1111
        event_type = "session_end"
    } | ConvertTo-Json

    Invoke-RestMethod -Uri "http://localhost:3000/api/stats/record" `
      -Method POST -Body $body -ContentType "application/json" | Out-Null
}
```

**验证**:
- [ ] 显示超限图标（⚠）
- [ ] 进度条显示为橙色（超限状态）
- [ ] 显示超限消息："Token已超限 X%"

---

## 单元测试

### 运行所有测试

```powershell
cd C:/Users/Administrator/.gnc/web/server
npm test
```

**预期结果**:
```
Test Suites: 7 passed, 7 total
Tests:       62 passed, 62 total
```

### 运行特定测试

```powershell
# 数据库测试
npm test -- tests/sqlite.test.js

# 统计服务测试
npm test -- tests/stats.test.js

# 预算服务测试
npm test -- tests/budget.test.js

# 统计 API 测试
npm test -- tests/stats-api.test.js

# 预算 API 测试
npm test -- tests/budget-api.test.js
```

### 测试覆盖率

```powershell
npm test -- --coverage
```

---

## 端到端测试

### 场景 1: 完整使用流程

```powershell
# 1. 清理数据
Remove-Item "$env:USERPROFILE\.gnc\data\stats.db" -Force -ErrorAction SilentlyContinue

# 2. 记录多次使用
$configs = @('glm-pro', 'glm-flash', 'glm-4.7')

foreach ($config in $configs) {
    1..5 | ForEach-Object {
        $tokens = Get-Random -Minimum 1000 -Maximum 5000
        $body = @{
            workspace_id = "project-$_"
            config_name = $config
            model_name = "glm-4.7"
            input_tokens = [math]::Floor($tokens * 0.6)
            output_tokens = [math]::Floor($tokens * 0.4)
            total_tokens = $tokens
            estimated_cost = $tokens * 0.00001
            event_type = "session_end"
        } | ConvertTo-Json

        Invoke-RestMethod -Uri "http://localhost:3000/api/stats/record" `
          -Method POST -Body $body -ContentType "application/json" | Out-Null
    }
}

# 3. 获取汇总
$summary = Invoke-RestMethod -Uri "http://localhost:3000/api/stats/summary"
Write-Host "总 Tokens: $($summary.total.total_tokens)"
Write-Host "总费用: $($summary.total.total_cost)"
Write-Host "会话数: $($summary.total.sessions)"

# 4. 在浏览器查看
# 打开 http://localhost:3000/stats
```

### 场景 2: 预算告警流程

```powershell
# 1. 创建预算
$budget = @{
    config_name = "test-config"
    period = "daily"
    token_limit = 10000
    cost_limit = 0.1
    alert_threshold = 0.8
} | ConvertTo-Json

Invoke-RestMethod -Uri "http://localhost:3000/api/budgets" `
  -Method POST -Body $budget -ContentType "application/json" | Out-Null

# 2. 逐渐增加使用量直到超限
1..12 | ForEach-Object {
    $body = @{
        workspace_id = "test"
        config_name = "test-config"
        model_name = "glm-4.7"
        input_tokens = 850
        output_tokens = 150
        total_tokens = 1000
        event_type = "session_end"
    } | ConvertTo-Json

    Invoke-RestMethod -Uri "http://localhost:3000/api/stats/record" `
      -Method POST -Body $body -ContentType "application/json" | Out-Null

    # 检查状态
    $status = Invoke-RestMethod -Uri "http://localhost:3000/api/budgets/test-config/check"
    $usage = $status.usage.total_tokens
    $limit = $status.budget.token_limit
    $percentage = [math]::Round(($usage / $limit) * 100, 1)

    Write-Host "记录 $_: 使用量 $usage / $limit ($percentage%)"

    if ($status.alerts.Count -gt 0) {
        Write-Host "  告警: $($status.alerts[0].type)" -ForegroundColor Yellow
    }
}
```

---

## 数据库验证

### 查看数据库内容

创建临时查看脚本：

```powershell
$script = @"
const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

async function viewDB() {
  const SQL = await initSqlJs();
  const dbPath = path.join(process.env.USERPROFILE, '.gnc/data/stats.db');

  if (!fs.existsSync(dbPath)) {
    console.log('数据库文件不存在');
    return;
  }

  const buffer = fs.readFileSync(dbPath);
  const db = new SQL.Database(buffer);

  console.log('\n=== Token Usage Records ===');
  const stmt1 = db.prepare('SELECT * FROM token_usage ORDER BY id DESC LIMIT 10');
  while (stmt1.step()) {
    console.log(stmt1.getAsObject());
  }
  stmt1.free();

  console.log('\n=== Daily Stats ===');
  const stmt2 = db.prepare('SELECT * FROM daily_stats ORDER BY date DESC');
  while (stmt2.step()) {
    console.log(stmt2.getAsObject());
  }
  stmt2.free();

  console.log('\n=== Budget Settings ===');
  const stmt3 = db.prepare('SELECT * FROM budget_settings');
  while (stmt3.step()) {
    console.log(stmt3.getAsObject());
  }
  stmt3.free();

  db.close();
}

viewDB();
"@

$script | Out-File -FilePath "view-db.js" -Encoding UTF8
node view-db.js
Remove-Item view-db.js
```

### 验证数据完整性

```powershell
# 检查数据库文件
$dbPath = "$env:USERPROFILE\.gnc\data\stats.db"
if (Test-Path $dbPath) {
    $file = Get-Item $dbPath
    Write-Host "数据库大小: $($file.Length) bytes"
    Write-Host "创建时间: $($file.CreationTime)"
    Write-Host "修改时间: $($file.LastWriteTime)"
} else {
    Write-Host "数据库文件不存在" -ForegroundColor Red
}
```

---

## 性能测试

### 测试 1: 批量插入性能

```powershell
# 测试插入 1000 条记录的性能
$startTime = Get-Date

1..1000 | ForEach-Object {
    $body = @{
        workspace_id = "perf-test"
        config_name = "glm-pro"
        model_name = "glm-4.7"
        input_tokens = 1000
        output_tokens = 500
        total_tokens = 1500
        event_type = "session_end"
    } | ConvertTo-Json

    Invoke-RestMethod -Uri "http://localhost:3000/api/stats/record" `
      -Method POST -Body $body -ContentType "application/json" | Out-Null
}

$endTime = Get-Date
$duration = ($endTime - $startTime).TotalSeconds
Write-Host "插入 1000 条记录用时: $duration 秒"
Write-Host "平均每条: $($duration / 1000) 秒"
```

### 测试 2: 查询性能

```powershell
# 测试大数据量查询性能
$startTime = Get-Date

$result = Invoke-RestMethod -Uri "http://localhost:3000/api/stats/records?limit=1000"

$endTime = Get-Date
$duration = ($endTime - $startTime).TotalMilliseconds
Write-Host "查询 1000 条记录用时: $duration ms"
```

### 测试 3: 并发测试

```powershell
# 测试并发请求
$jobs = 1..10 | ForEach-Object {
    Start-Job -ScriptBlock {
        $body = @{
            workspace_id = "concurrent-test"
            config_name = "glm-pro"
            model_name = "glm-4.7"
            input_tokens = 1000
            output_tokens = 500
            total_tokens = 1500
            event_type = "session_end"
        } | ConvertTo-Json

        Invoke-RestMethod -Uri "http://localhost:3000/api/stats/record" `
          -Method POST -Body $body -ContentType "application/json"
    }
}

$startTime = Get-Date
$jobs | Wait-Job | Out-Null
$endTime = Get-Date

$duration = ($endTime - $startTime).TotalSeconds
Write-Host "10 个并发请求用时: $duration 秒"

$jobs | Remove-Job
```

---

## 快速测试脚本

保存以下脚本为 `test-all.ps1`：

```powershell
# GNC Token 统计功能完整测试脚本
$ErrorActionPreference = "Stop"

Write-Host "=== GNC Token 统计功能测试 ===" -ForegroundColor Cyan
Write-Host ""

# 测试计数器
$totalTests = 0
$passedTests = 0
$failedTests = 0

function Test-Step {
    param([string]$Name, [scriptblock]$Script)
    
    $totalTests++
    Write-Host "[$totalTests] $Name..." -ForegroundColor Yellow -NoNewline
    
    try {
        $result = & $Script
        if ($result) {
            Write-Host " ✓" -ForegroundColor Green
            $passedTests++
        } else {
            Write-Host " ✗" -ForegroundColor Red
            $failedTests++
        }
    } catch {
        Write-Host " ✗" -ForegroundColor Red
        Write-Host "  错误: $($_.Exception.Message)" -ForegroundColor DarkRed
        $failedTests++
    }
}

# 1. 测试记录 Token 使用
Test-Step "记录 Token 使用" {
    $body = @{
        workspace_id = "test-project"
        config_name = "glm-pro"
        model_name = "glm-4.7"
        input_tokens = 1000
        output_tokens = 500
        total_tokens = 1500
        event_type = "session_end"
    } | ConvertTo-Json
    
    $result = Invoke-RestMethod -Uri "http://localhost:3000/api/stats/record" `
      -Method POST -Body $body -ContentType "application/json"
    
    $result.success -eq $true
}

# 2. 测试获取汇总
Test-Step "获取统计汇总" {
    $summary = Invoke-RestMethod -Uri "http://localhost:3000/api/stats/summary"
    $summary.total -ne $null
}

# 3. 测试设置预算
Test-Step "创建预算设置" {
    $body = @{
        config_name = "test-glm-pro"
        period = "daily"
        token_limit = 100000
        cost_limit = 1.0
    } | ConvertTo-Json
    
    $result = Invoke-RestMethod -Uri "http://localhost:3000/api/budgets" `
      -Method POST -Body $body -ContentType "application/json"
    
    $result.success -eq $true
}

# 4. 测试获取预算
Test-Step "获取预算设置" {
    $budgets = Invoke-RestMethod -Uri "http://localhost:3000/api/budgets"
    $budgets.Count -gt 0
}

# 5. 测试检查预算状态
Test-Step "检查预算状态" {
    try {
        $status = Invoke-RestMethod -Uri "http://localhost:3000/api/budgets/test-glm-pro/check"
        $status.has_budget -eq $true
    } catch {
        $false
    }
}

# 6. 测试趋势数据
Test-Step "获取趋势数据" {
    $trend = Invoke-RestMethod -Uri "http://localhost:3000/api/stats/trend"
    $trend -is [array]
}

# 7. 测试获取记录
Test-Step "获取使用记录" {
    $records = Invoke-RestMethod -Uri "http://localhost:3000/api/stats/records?limit=10"
    $records -is [array]
}

# 8. 测试钩子脚本
Test-Step "钩子脚本通知" {
    $process = Start-Process powershell.exe -ArgumentList `
        "-File C:/Users/Administrator/.gnc/scripts/notify-hook.ps1", `
        "-Event 'notification'", `
        "-Message 'Test'" `
        -NoNewWindow -Wait -PassThru
    
    $process.ExitCode -eq 0
}

# 输出测试结果
Write-Host ""
Write-Host "=== 测试结果 ===" -ForegroundColor Cyan
Write-Host "总计: $totalTests" -ForegroundColor White
Write-Host "通过: $passedTests" -ForegroundColor Green
Write-Host "失败: $failedTests" -ForegroundColor $(if ($failedTests -gt 0) { "Red" } else { "Green" })

if ($failedTests -eq 0) {
    Write-Host ""
    Write-Host "所有测试通过！✓" -ForegroundColor Green
    Write-Host ""
    Write-Host "请访问以下页面查看可视化效果:" -ForegroundColor Yellow
    Write-Host "  - 统计页面: http://localhost:3000/stats" -ForegroundColor White
    Write-Host "  - 预算管理: http://localhost:3000/budgets" -ForegroundColor White
    exit 0
} else {
    Write-Host ""
    Write-Host "部分测试失败，请检查错误信息" -ForegroundColor Red
    exit 1
}
```

运行完整测试：

```powershell
.\test-all.ps1
```

---

## 常见问题排查

### 问题 1: API 返回 HTML 而不是 JSON

**症状**:
```powershell
curl http://localhost:3000/api/stats/summary
# 返回 HTML 页面
```

**原因**: 服务器未重启，新路由未加载

**解决**:
```powershell
# 重启服务器
# 停止当前服务器 (Ctrl+C)
cd C:/Users/Administrator/.gnc/web/server
npm start
```

### 问题 2: 钩子脚本无法记录数据

**检查步骤**:
```powershell
# 1. 确认服务器运行
curl http://localhost:3000/api/notifications

# 2. 确认数据库目录存在
Test-Path "$env:USERPROFILE/.gnc/data"

# 3. 手动测试钩子
C:/Users/Administrator/.gnc/scripts/notify-hook.ps1 `
  -Event 'session_end' `
  -ConfigName 'glm-pro' `
  -ModelName 'glm-4.7' `
  -TotalTokens 1000
```

### 问题 3: 前端页面无法加载数据

**检查步骤**:
1. 打开浏览器开发者工具 (F12)
2. 查看 Console 标签是否有错误
3. 查看 Network 标签：
   - API 请求是否发出
   - 响应状态码是否为 200
   - 响应内容是否正确

### 问题 4: 数据库文件损坏

**症状**:
```
Error: database disk image is malformed
```

**解决**:
```powershell
# 删除损坏的数据库
Remove-Item "$env:USERPROFILE\.gnc\data\stats.db" -Force

# 重启服务器，会自动创建新数据库
```

---

## 测试报告模板

```markdown
# GNC Token 统计功能测试报告

**测试日期**: 2024-XX-XX
**测试人员**: XXX
**测试环境**: Windows 11 / Node.js XX.XX / npm X.XX

## 测试结果汇总

| 模块 | 测试用例数 | 通过 | 失败 | 通过率 |
|------|-----------|------|------|--------|
| 后端 API | 10 | 10 | 0 | 100% |
| 钩子脚本 | 3 | 3 | 0 | 100% |
| 前端页面 | 15 | 15 | 0 | 100% |
| 单元测试 | 37 | 37 | 0 | 100% |
| **总计** | **65** | **65** | **0** | **100%** |

## 发现的问题

（如有问题在此记录）

## 性能数据

- 插入 1000 条记录: X.XX 秒
- 查询 1000 条记录: XXX ms
- 10 个并发请求: X.XX 秒

## 测试结论

✓ 所有测试通过，功能正常

## 建议

（如有改进建议在此记录）
```

---

## 测试检查清单

使用此清单确保全面测试：

### 后端 API
- [ ] POST /api/stats/record - 记录 Token 使用
- [ ] GET /api/stats/summary - 获取汇总
- [ ] GET /api/stats/config/:name - 按配置获取
- [ ] GET /api/stats/trend - 获取趋势
- [ ] GET /api/stats/records - 获取记录
- [ ] POST /api/budgets - 创建预算
- [ ] GET /api/budgets - 获取所有预算
- [ ] PUT /api/budgets/:name - 更新预算
- [ ] DELETE /api/budgets/:name - 删除预算
- [ ] GET /api/budgets/:name/check - 检查状态

### 钩子脚本
- [ ] 基本通知功能
- [ ] Token 使用记录
- [ ] 错误处理

### 前端页面
- [ ] 统计页面加载
- [ ] 时间范围切换
- [ ] 配置筛选
- [ ] 图表显示
- [ ] 记录列表和分页
- [ ] 预算管理页面
- [ ] 创建/编辑/删除预算
- [ ] 预算状态显示
- [ ] 告警显示

### 数据库
- [ ] 数据正确存储
- [ ] 每日汇总正确计算
- [ ] 预算配置正确保存

### 性能
- [ ] 批量插入性能
- [ ] 查询响应时间
- [ ] 并发处理能力
