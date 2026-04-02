# 实时 Token 监控系统设计（优化版）

## 概述

利用 Claude Code Notification Hook 在会话活动时自动触发，检查 transcript 文件是否有新数据并提取 usage 统计。无需后台常驻进程。

## 架构

```
┌─────────────────────────────────────────────────────────────┐
│                    Claude Code Session                       │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  transcript.jsonl (实时写入)                           │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                          │
                          │ 用户操作触发事件
                          │ (user-prompt-submit, tool-use-end, etc.)
                          ↓
┌─────────────────────────────────────────────────────────────┐
│              Notification Hook (notify-hook.ps1)              │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  1. 获取当前会话的 transcript 路径                     │   │
│  │  2. 检查 LastWrite 是否更新                           │   │
│  │  3. 如果有新数据，读取新增行                           │   │
│  │  4. 解析 assistant 消息提取 usage                      │   │
│  │  5. 发送到 GNC 后端 API                               │   │
│  │  6. 更新已处理位置记录                                │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                          │ POST /api/stats/record
                          ↓
┌─────────────────────────────────────────────────────────────┐
│                    GNC Backend Server                        │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  • 接收 usage 数据                                     │   │
│  │  • 存储到 SQLite                                      │   │
│  │  • 检查预算规则                                        │   │
│  │  • WebSocket 推送到前端                                │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                          │
                          ↓
┌─────────────────────────────────────────────────────────────┐
│                      GNC Web Frontend                        │
│  • 实时显示统计  • 历史图表  • 预算管理  • 预警通知           │
└─────────────────────────────────────────────────────────────┘
```

## 工作流程

```
1. 用户发送消息 / AI 响应
   ↓
2. Claude Code 触发 Notification Hook
   ↓
3. Hook 获取 transcript_path（通过环境变量或参数）
   ↓
4. 检查本地缓存的 LastWrite 时间戳
   ↓
5. 如果文件更新了：
   - 读取新增行（基于上次处理位置）
   - 解析 assistant 消息
   - 提取 usage 数据
   - 发送到 GNC API
   - 更新缓存（LastWrite + 文件位置）
   ↓
6. 如果文件未更新：跳过
```

## Hook 参数处理

**Notification Hook 提供的上下文：**
```powershell
param(
    [string]$Event,           # 事件类型（tool-use-end, stop 等）
    [string]$Workspace,       # 工作目录
    [string]$Message,         # 简短消息
    [string]$SessionId        # 会话ID（需要确认是否传递）
)
```

**获取 transcript 路径：**
```powershell
# 方式1：从 SessionId 推导
if ($SessionId) {
    $transcriptPath = "$env:USERPROFILE\.claude\projects\$((Get-Location).Path -replace '\\|:', '_' | Select-Object -Last 1)\$SessionId.jsonl"
}

# 方式2：扫描最近修改的文件
$projectsDir = "$env:USERPROFILE\.claude\projects"
$transcriptPath = Get-ChildItem $projectsDir -Filter "*.jsonl" -Recurse |
    Sort-Object LastWriteTime -Descending |
    Select-Object -First 1 -ExpandProperty FullName
```

## 核心脚本设计

```powershell
# notify-hook.ps1

param(
    [string]$Event,
    [string]$Workspace,
    [string]$SessionId
)

# 状态缓存目录
$stateDir = "$env:USERPROFILE\.gnc\state"
$stateFile = Join-Path $stateDir "transcript-state.json"

# 读取状态
$state = if (Test-Path $stateFile) {
    Get-Content $stateFile | ConvertFrom-Json
} else {
    @{}
}

# 获取当前会话的 transcript 路径
$transcriptPath = Find-TranscriptPath -Workspace $Workspace -SessionId $SessionId

if (-not $transcriptPath -or -not (Test-Path $transcriptPath)) {
    return
}

# 检查文件是否更新
$fileInfo = Get-Item $transcriptPath
$lastProcessed = $state.($transcriptPath)

if ($lastProcessed -and $fileInfo.LastWriteTime -le $lastProcessed.LastWrite) {
    # 文件未更新，跳过
    return
}

# 读取新增内容
$lastPosition = if ($lastProcessed) { $lastProcessed.Position } else { 0 }
$newData = Read-NewLines -Path $transcriptPath -StartPosition $lastPosition

# 解析并发送
foreach ($line in $newData) {
    $msg = $line | ConvertFrom-Json

    if ($msg.type -eq 'assistant' -and $msg.message.usage) {
        $usage = @{
            session_id = $msg.sessionId
            model = $msg.message.model
            input_tokens = $msg.message.usage.input_tokens
            output_tokens = $msg.message.usage.output_tokens
            timestamp = $msg.timestamp
        }

        # 发送到 GNC API
        Invoke-RestMethod -Uri 'http://localhost:3000/api/stats/record' `
            -Method POST -Body ($usage | ConvertTo-Json) `
            -ContentType 'application/json'
    }
}

# 更新状态
$state.($transcriptPath) = @{
    LastWrite = $fileInfo.LastWriteTime
    Position = $fileInfo.Length
}
$state | ConvertTo-Json | Out-File $stateFile
```

## 后端 API

```javascript
// web/server/src/routes/stats.js

router.post('/record', async (req, res) => {
  const { session_id, model, input_tokens, output_tokens, timestamp } = req.body;

  // 存储到数据库
  await db.insert('token_usage', {
    session_id,
    model,
    input_tokens,
    output_tokens,
    total_tokens: input_tokens + output_tokens,
    estimated_cost: calculateCost(model, input_tokens, output_tokens),
    recorded_at: new Date(timestamp)
  });

  // 检查预算
  const budget = await getActiveBudget(session_id);
  if (budget) {
    const totalUsage = await getTotalUsage(budget.period_start, budget.period_end);
    if (totalUsage >= budget.limit) {
      // WebSocket 预警
      ws.emit('budget-alert', { session_id, usage: totalUsage, limit: budget.limit });
    }
  }

  // 推送更新到前端
  ws.emit('token-update', { session_id, model, tokens: { input: input_tokens, output: output_tokens } });

  res.json({ success: true });
});
```

## 配置

**settings.json 中配置 Notification Hook：**
```json
{
  "hooks": {
    "Notification": "powershell -ExecutionPolicy Bypass -File \"C:\\Users\\Administrator\\.gnc\\scripts\\notify-hook.ps1\" -Event {{event}} -Workspace {{cwd}}"
  }
}
```

## 错误处理

| 场景 | 处理 |
|------|------|
| transcript 文件不存在 | 跳过处理 |
| API 服务未启动 | 本地缓存，下次 hook 时重试 |
| 解析失败 | 记录日志，继续处理 |
| 网络请求失败 | 缓存到队列，下次重试 |

## 优势

- ✅ 无需后台常驻进程
- ✅ Hook 自动触发，无需手动启动
- ✅ 基于 LastWrite 判断，避免重复处理
- ✅ 简单可靠，资源占用低
