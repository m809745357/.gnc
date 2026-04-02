# 实时 Token 监控系统设计（v2）

## 概述

利用 Claude Code Notification Hook 在会话活动时触发，解析 transcript 文件提取 token usage 数据并上报到 GNC 后端。无需后台常驻进程。

## 架构

```
┌─────────────────────────────────────────────────────────────┐
│                    Claude Code Session                       │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  transcript.jsonl (实时写入)                           │   │
│  │  - type: "assistant" 消息包含 usage 数据               │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                          │
                          │ Notification Hook 触发
                          │ (tool-use-end, stop 等事件)
                          ↓
┌─────────────────────────────────────────────────────────────┐
│              Notification Hook (notify-hook.ps1)              │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  1. 获取当前会话的 transcript 路径                     │   │
│  │  2. 检查 LastWrite 是否更新（基于会话ID去重）         │   │
│  │  3. 读取新增行（基于文件位置偏移）                     │   │
│  │  4. 解析 assistant 消息提取 usage                      │   │
│  │  5. 构建符合 API 契约的数据                            │   │
│  │  6. 发送到 GNC 后端 API                                │   │
│  │  7. 更新处理位置（按会话隔离）                         │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                          │ POST /api/stats/record
                          ↓
┌─────────────────────────────────────────────────────────────┐
│                    GNC Backend Server                        │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  1. 验证必需字段                                       │   │
│  │  2. 存储到 SQLite (token_usage 表)                    │   │
│  │  3. 检查预算规则（按 config_name）                     │   │
│  │  4. WebSocket 广播到前端                               │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                          │ WebSocket /ws
                          ↓
┌─────────────────────────────────────────────────────────────┐
│                      GNC Web Frontend                        │
│  • 实时显示统计  • 历史图表  • 预算管理  • 预警通知           │
└─────────────────────────────────────────────────────────────┘
```

## 工作流程

```
1. AI 响应完成（assistant 消息写入 transcript）
   ↓
2. Claude Code 触发 Notification Hook（tool-use-end 或 stop 事件）
   ↓
3. Hook 获取会话上下文：
   - SessionId（从环境变量或参数）
   - Workspace 路径
   ↓
4. 定位 transcript 文件：
   - 路径模式：.claude/projects/<workspace-hash>/<session-id>.jsonl
   ↓
5. 检查文件是否更新（按会话隔离）：
   - 从状态文件读取该会话的 LastWrite 和 Position
   - 比较文件的 LastWriteTime
   ↓
6. 如果有新内容：
   - Seek 到上次位置
   - 读取新增行
   - 解析 JSONL，提取 type=assistant 的消息
   - 从 message.usage 提取 token 数据
   ↓
7. 构建请求数据（符合 API 契约）：
   - workspace_id: 从 workspace 路径提取
   - config_name: 从 transcript 消息中获取
   - model_name: message.model
   - event_type: "response"
   - input_tokens/output_tokens/total_tokens
   ↓
8. 发送到 GNC API
   ↓
9. 更新状态文件
```

## 核心脚本设计

### notify-hook.ps1 关键逻辑

```powershell
param(
    [Parameter(Mandatory=$true)]
    [string]$Event,

    [Parameter(Mandatory=$false)]
    [string]$Workspace = (Get-Location).Path,

    [string]$SessionId  # 需要确认 Hook 是否传递此参数
)

# 状态文件（按会话隔离）
$stateDir = "$env:USERPROFILE\.gnc\state"
New-Item -ItemType Directory -Force -Path $stateDir | Out-Null
$stateFile = Join-Path $stateDir "transcript-state.json"

# 读取状态（使用文件锁避免并发问题）
$state = if (Test-Path $stateFile) {
    [System.IO.File]::OpenText($stateFile) | ForEach-Object { $_.ReadToEnd() } | ConvertFrom-Json
} else {
    @{}
}

# 定位 transcript 文件
$transcriptPath = Find-TranscriptPath -Workspace $Workspace -SessionId $SessionId

if (-not $transcriptPath -or -not (Test-Path $transcriptPath)) {
    return
}

# 检查文件更新
$fileInfo = Get-Item $transcriptPath
$sessionKey = if ($SessionId) { $SessionId } else { $transcriptPath }
$lastProcessed = $state.$sessionKey

if ($lastProcessed) {
    $lastWriteTime = [DateTime]::Parse($lastProcessed.LastWrite)
    if ($fileInfo.LastWriteTime -le $lastWriteTime) {
        return  # 无新内容
    }
}

# 读取新增内容
$lastPosition = if ($lastProcessed) { $lastProcessed.Position } else { 0 }
$newLines = Read-NewLines -Path $transcriptPath -StartPosition $lastPosition

# 处理新行
foreach ($line in $newLines) {
    try {
        $msg = $line | ConvertFrom-Json

        if ($msg.type -eq 'assistant' -and $msg.message.usage) {
            # 提取 workspace_id（从路径）
            # 路径格式：.claude/projects/<workspace-id>/<session-id>.jsonl
            $workspaceId = Split-Path (Split-Path $transcriptPath -Parent) -Leaf

            # config_name：transcript 中没有此字段，使用默认值
            # 后续可考虑：从环境变量、配置文件或 workspace 推断
            $configName = "default"

            # 构建请求数据（符合 API 契约）
            $requestData = @{
                workspace_id = $workspaceId
                config_name = $configName
                model_name = $msg.message.model
                event_type = "response"
                session_id = $msg.sessionId
                input_tokens = $msg.message.usage.input_tokens
                output_tokens = $msg.message.usage.output_tokens
                total_tokens = ($msg.message.usage.input_tokens + $msg.message.usage.output_tokens)
                estimated_cost = 0  # TODO: 根据 model 计算
            }

            # 发送到 API
            try {
                $response = Invoke-RestMethod -Uri 'http://localhost:3000/api/stats/record' `
                    -Method POST `
                    -Body ($requestData | ConvertTo-Json) `
                    -ContentType 'application/json' `
                    -ErrorAction Stop
            } catch {
                # API 失败时记录日志，继续处理
                Write-Warning "API call failed: $_"
            }
        }
    } catch {
        # 解析失败，跳过该行
    }
}

# 更新状态（使用原子写入避免并发冲突）
$state.$sessionKey = @{
    LastWrite = $fileInfo.LastWriteTime.ToString("o")
    Position = $fileInfo.Length
}
$tempFile = $stateFile + ".tmp"
$state | ConvertTo-Json | Out-File -FilePath $tempFile -Encoding utf8
Move-Item -Path $tempFile -Destination $stateFile -Force
```

### 辅助函数实现

```powershell
# 查找 transcript 文件路径
function Find-TranscriptPath {
    param(
        [string]$Workspace,
        [string]$SessionId
    )

    $projectsDir = "$env:USERPROFILE\.claude\projects"

    if ($SessionId) {
        # 按 SessionId 查找
        $path = Get-ChildItem $projectsDir -Recurse -Filter "$SessionId.jsonl" |
                Select-Object -First 1 -ExpandProperty FullName
        if ($path) { return $path }
    }

    # 备选方案：查找最近修改的文件（限制时间范围避免误匹配）
    $recentPath = Get-ChildItem $projectsDir -Filter "*.jsonl" -Recurse |
        Where-Object { $_.LastWriteTime -gt (Get-Date).AddMinutes(-5) } |
        Sort-Object LastWriteTime -Descending |
        Select-Object -First 1 -ExpandProperty FullName

    return $recentPath
}

# 读取新增行（基于位置偏移）
function Read-NewLines {
    param(
        [string]$Path,
        [long]$StartPosition
    )

    $lines = @()

    try {
        $stream = [System.IO.File]::Open($Path, [System.IO.FileMode]::Open,
                                        [System.IO.FileAccess]::Read,
                                        [System.IO.FileShare]::ReadWrite)
        $stream.Seek($StartPosition, [System.IO.SeekOrigin]::Begin) | Out-Null
        $reader = New-Object System.IO.StreamReader($stream)

        while ($null -ne ($line = $reader.ReadLine())) {
            $lines += $line
        }

        $reader.Close()
        $stream.Close()
    } catch {
        # 文件被占用，返回空数组
    }

    return $lines
}
```

## 后端 API 集成

### API 契约（现有）

`POST /api/stats/record`

**必需字段：**
- `workspace_id` - 工作区 ID
- `config_name` - 配置名称
- `model_name` - 模型名称
- `event_type` - 事件类型（如 "response"）

**可选字段：**
- `session_id` - 会话 ID
- `input_tokens` - 输入 token 数
- `output_tokens` - 输出 token 数
- `total_tokens` - 总 token 数
- `estimated_cost` - 预估成本

### WebSocket 广播实现（需新增）

当前 `stats.js` 中的 `/api/stats/record` 端点没有 WebSocket 广播功能。需要添加：

```javascript
// web/server/src/routes/stats.js

const { getWss } = require('../utils/websocket');

// 修改现有的 POST /api/stats/record 端点
router.post('/stats/record', async (req, res) => {
  try {
    const result = await StatsService.recordTokenUsage(req.body);

    if (result.success) {
      // 新增：WebSocket 广播
      const { wss } = getWss();
      if (wss && wss.clients.size > 0) {
        const broadcast = {
          type: 'token-update',
          data: {
            session_id: req.body.session_id,
            model_name: req.body.model_name,
            tokens: {
              input: req.body.input_tokens,
              output: req.body.output_tokens,
              total: req.body.total_tokens
            },
            timestamp: new Date().toISOString()
          }
        };

        wss.clients.forEach(client => {
          if (client.readyState === WebSocket.OPEN) {
            client.send(JSON.stringify(broadcast));
          }
        });
      }

      res.status(201).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});
```

## 配置

### settings.json Hook 配置

```json
{
  "hooks": {
    "Notification": "powershell -ExecutionPolicy Bypass -File \"C:\\Users\\Administrator\\.gnc\\scripts\\notify-hook.ps1\" -Event {{event}} -Workspace {{cwd}}"
  }
}
```

**注意：** 需要确认 Claude Code 是否传递 `SessionId` 参数。如果不传递，需要使用替代方案（如最近文件匹配）。

## 移除后台监听进程

### 修改 web/server/src/index.js

**移除以下代码（第 52-63 行）：**
```javascript
// 删除这段代码
const watchScript = path.join(process.env.USERPROFILE || require('os').homedir(), '.gnc', 'scripts', 'watch-transcript.ps1');
const watchProc = spawn('powershell.exe', [...]);
watchProc.unref();
```

## 数据模型

### token_usage 表（现有 schema）

```sql
CREATE TABLE IF NOT EXISTS token_usage (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id TEXT NOT NULL,
  config_name TEXT NOT NULL,
  model_name TEXT NOT NULL,
  event_type TEXT NOT NULL,
  session_id TEXT,
  input_tokens INTEGER DEFAULT 0,
  output_tokens INTEGER DEFAULT 0,
  total_tokens INTEGER DEFAULT 0,
  estimated_cost REAL DEFAULT 0,
  recorded_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

## 错误处理

| 场景 | 处理方式 |
|------|---------|
| transcript 文件不存在 | 跳过处理，等待下次 Hook 触发 |
| 文件被占用 | 等待下次 Hook 触发（不重试） |
| API 服务未启动 | 记录日志，数据丢失（可接受，下次 Hook 会获取新数据） |
| JSON 解析失败 | 跳过该行，继续处理 |
| 状态文件并发冲突 | 使用临时文件 + 原子移动操作 |
| 重复处理同一行 | 基于 LastWrite + Position 检测，跳过已处理内容 |

## 并发控制

**多会话同时运行：**
- 状态文件按 SessionId/Path 隔离
- 使用原子写入（temp + move）避免文件损坏
- 不使用文件锁，接受少量竞态（数据去重在数据库层处理）

**文件损坏恢复：**
- 状态文件损坏时重置（重新处理整个文件）
- 数据库层去重（基于 session_id + timestamp）

## 测试计划

### 单元测试
- `Read-NewLines` 函数
- `Find-TranscriptPath` 函数
- API 集成

### 集成测试
- 启动 Claude Code 会话
- 验证 Hook 触发
- 验证数据上报
- 检查数据库记录
- 验证 WebSocket 广播

### 手动测试用例
1. 单会话正常流程
2. 多会话并发
3. API 服务未启动
4. transcript 文件被占用
5. 状态文件损坏恢复

## 迁移计划

1. ✅ 更新 `notify-hook.ps1` 脚本
2. ⬜ 移除 `index.js` 中的后台进程启动代码
3. ⬜ 配置 `settings.json` Notification Hook
4. ⬜ 添加 WebSocket 广播到 `stats.js`
5. ⬜ 测试验证

## 优势

- ✅ 无需后台常驻进程
- ✅ Hook 自动触发
- ✅ 基于 LastWrite + Position 避免重复处理
- ✅ 按会话隔离，支持多会话并发
- ✅ 简单可靠，资源占用低
- ✅ 与现有 API 契约完全兼容
