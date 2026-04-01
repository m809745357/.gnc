# GNC Token 用量统计功能设计文档

**日期：** 2026-04-02
**状态：** 设计完成
**版本：** 1.0

---

## 概述

本文档描述了 GNC 配置管理系统的 Token 用量统计功能的设计方案。该功能通过 Claude Code hooks 自动收集 API 响应中的 token 数据，存储在本地 SQLite 数据库中，并通过 Web 管理后台提供多维度的数据展示和预算监控。

### 目标

- 自动收集并统计 Claude/GLM 模型的 token 使用量
- 支持按时间、配置、工作区三个维度进行数据分析
- 提供预算监控和超限提醒功能
- 在 Web 管理后台提供可视化展示

---

## 系统架构

### 整体架构图

```
┌─────────────────────────────────────────────────────────────────┐
│                        Claude Code                               │
│  ┌──────────────┐      ┌──────────────┐      ┌──────────────┐  │
│  │  用户消息     │      │  工具调用     │      │  对话结束     │  │
│  └──────┬───────┘      └──────┬───────┘      └──────┬───────┘  │
└─────────┼─────────────────────┼─────────────────────┼──────────┘
          │                     │                     │
          ▼                     ▼                     ▼
┌─────────────────────────────────────────────────────────────────┐
│                      Hook 触发层                                 │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │  notify-hook.ps1 (现有 hook 处理器)                         │ │
│  │  - 现有：通知系统                                           │ │
│  │  - 新增：数据收集 → 统计服务                                │ │
│  └────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│                      GNC 统计服务                                │
│  ┌──────────────┐      ┌──────────────┐      ┌──────────────┐  │
│  │   数据接收    │ ───→ │   数据存储    │ ───→ │   数据分析    │  │
│  │   (API)      │      │   (SQLite)   │      │   (聚合)      │  │
│  └──────────────┘      └──────────────┘      └──────────────┘  │
│  ┌──────────────┐      ┌──────────────┐      ┌──────────────┐  │
│  │   预算监控    │ ───→ │   通知触发    │ ───→ │   数据归档    │  │
│  └──────────────┘      └──────────────┘      └──────────────┘  │
└─────────────────────────────────────────────────────────────────┘
          │                     │                     │
          ▼                     ▼                     ▼
┌─────────────────────────────────────────────────────────────────┐
│                      Web 管理后台                                │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │  摘要卡片 (ConfigList.vue) - 配置列表页面顶部                │ │
│  │  独立页面 (UsageStats.vue) - 完整统计分析                   │ │
│  └────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
```

### 模块职责

| 模块 | 职责 |
|------|------|
| **Hook 层** | 捕获 Claude Code 事件，提取并上报 token 数据 |
| **统计服务** | 数据接收、存储、聚合分析、预算监控 |
| **数据存储** | SQLite 持久化所有统计原始和聚合数据 |
| **Web 前端** | 数据可视化展示、实时更新、预算设置 |

---

## 数据模型

### SQLite 表结构

#### 1. token_usage（原始记录表）

```sql
CREATE TABLE token_usage (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    workspace_id TEXT NOT NULL,           -- 工作区标识
    config_name TEXT NOT NULL,            -- 配置名称 (glm, glm-pro, default)
    model_name TEXT NOT NULL,             -- 模型名称
    session_id TEXT,                      -- 会话ID（用于关联一次对话）
    input_tokens INTEGER DEFAULT 0,       -- 输入 token 数
    output_tokens INTEGER DEFAULT 0,      -- 输出 token 数
    total_tokens INTEGER DEFAULT 0,       -- 总 token 数
    estimated_cost REAL,                  -- 预估费用
    event_type TEXT NOT NULL              -- 事件类型 (session_end, tool_call, etc.)
);

-- 索引优化查询性能
CREATE INDEX idx_timestamp ON token_usage(timestamp);
CREATE INDEX idx_workspace ON token_usage(workspace_id);
CREATE INDEX idx_config ON token_usage(config_name);
CREATE INDEX idx_session ON token_usage(session_id);
```

#### 2. daily_stats（每日汇总表 - 后端聚合）

```sql
CREATE TABLE daily_stats (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL UNIQUE,            -- 日期 YYYY-MM-DD
    config_name TEXT NOT NULL,
    input_tokens INTEGER DEFAULT 0,
    output_tokens INTEGER DEFAULT 0,
    total_tokens INTEGER DEFAULT 0,
    estimated_cost REAL DEFAULT 0,
    sessions_count INTEGER DEFAULT 0,     -- 当天会话数

    PRIMARY KEY (date, config_name)
);
```

#### 3. budget_settings（预算设置表）

```sql
CREATE TABLE budget_settings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    config_name TEXT NOT NULL UNIQUE,     -- 按配置设置预算
    period TEXT NOT NULL,                 -- 周期 (daily, weekly, monthly)
    token_limit INTEGER,                  -- Token 数量限制
    cost_limit REAL,                      -- 费用限制
    alert_threshold REAL DEFAULT 0.8,     -- 触发提醒的阈值百分比 (0-1)
    is_enabled BOOLEAN DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

### 前后端职责划分

| 功能 | 后端 | 前端 |
|------|------|------|
| 原始数据存储 | ✅ | |
| 每日/每周/每月汇总 | ✅ 基础聚合 | |
| 基础统计查询（按时间范围） | ✅ | |
| 动态时间范围筛选 | ✅ 支持范围查询 | |
| 多维度对比（配置/工作区） | ✅ 聚合查询 | |
| 实时数据过滤 | | ✅ 按需筛选 |
| 图表动态调整 | | ✅ 交互式 |
| 预算监控检查 | ✅ | ✅ 实时展示进度 |

---

## API 设计

### 数据接收接口

```http
POST /api/stats/record
Content-Type: application/json

{
  "workspace_id": "C--Users-Administrator--project",
  "config_name": "glm-pro",
  "model_name": "glm-4.7",
  "session_id": "session-123",
  "input_tokens": 1500,
  "output_tokens": 800,
  "total_tokens": 2300,
  "estimated_cost": 0.023,
  "event_type": "session_end"
}

Response: 200 OK
{ "success": true, "id": 1 }
```

### 统计查询接口

```http
# 获取汇总数据
GET /api/stats/summary?period=daily&days=30

# 按配置统计
GET /api/stats/by-config?startDate=2026-03-01&endDate=2026-04-02

# 按工作区统计
GET /api/stats/by-workspace?workspaceId=C--Users-Administrator--project

# 趋势数据
GET /api/stats/trend?granularity=daily&days=30

# 原始记录
GET /api/stats/records?limit=100&offset=0
GET /api/stats/records?sessionId=session-123
```

### 预算管理接口

```http
# 获取预算设置
GET /api/budget/settings

# 设置预算
POST /api/budget/settings
Content-Type: application/json

{
  "config_name": "glm-pro",
  "period": "monthly",
  "token_limit": 1000000,
  "cost_limit": 10.0,
  "alert_threshold": 0.8,
  "is_enabled": true
}

# 获取当前预算状态
GET /api/budget/status?configName=glm-pro
```

---

## 前端组件设计

### 组件树

```
UsageStats.vue (独立页面)
├── StatsHeader.vue
│   ├── PeriodSelector (时间范围选择器)
│   └── GranularityToggle (粒度切换：日/周/月)
├── StatsSummaryCards.vue
│   ├── TotalUsageCard (总用量卡片)
│   ├── CostSummaryCard (费用汇总卡片)
│   └── BudgetProgressCard (预算进度卡片)
├── StatsCharts.vue
│   ├── UsageTrendChart (用量趋势图)
│   ├── ConfigComparisonChart (配置对比图)
│   └── WorkspaceDistributionChart (工作区分布图)
├── StatsTables.vue
│   ├── DailyStatsTable (每日统计明细表)
│   └── SessionRecordsTable (会话记录表)
└── BudgetSettingsModal.vue (预算设置弹窗)

ConfigList.vue (现有页面 - 增强顶部)
├── UsageSummaryBar (新增顶部摘要栏)
│   ├── ConfigUsageCard (单个配置用量卡片)
│   └── QuickTrendMini (迷你趋势图)
```

### 核心组件说明

#### UsageStats.vue（主页面）
- 路由：`/stats` 或 `/usage`
- 职责：整合所有统计组件，管理全局状态
- State：选中的时间范围、粒度、筛选条件

#### StatsSummaryCards.vue
- 职责：展示关键指标摘要
- 展示内容：
  - 今日/本周/本月 token 用量
  - 累计费用估算
  - 预算使用进度（带颜色警告）

#### UsageTrendChart.vue
- 图表库：ECharts
- 支持的视图：
  - 折线图：用量趋势
  - 柱状图：日对比
  - 堆叠图：配置维度拆分
- 交互：鼠标悬停显示详情、点击切换维度

#### BudgetProgressCard.vue
- 职责：预算监控可视化
- 视觉元素：
  - 进度条（根据阈值变色：绿色→黄色→红色）
  - 剩余额度提示
  - 快速设置按钮

---

## 数据流

### 完整数据流

```
┌─────────────────────────────────────────────────────────────────────────┐
│                          Claude Code 用户操作                            │
│  用户发送消息 → Claude 处理 → 返回响应（含 token 信息）                  │
└────────────────────────────┬────────────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                        Hook 触发层                                       │
│  settings.json: stop 事件触发                                            │
│  Environment: $CLAUDE_NOTIFICATION 包含完整响应数据                       │
└────────────────────────────┬────────────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                     notify-hook.ps1 (修改)                               │
│  1. 解析 $CLAUDE_NOTIFICATION 获取 token 信息                            │
│     - input_tokens                                                       │
│     - output_tokens                                                      │
│     - model_name                                                         │
│     - total_tokens                                                       │
│  2. 提取上下文信息                                                       │
│     - $CLAUDE_WORKSPACE (工作区 ID)                                      │
│     - 从 settings.json 读取当前 config_name                              │
│  3. 组装数据包                                                           │
│  4. 调用统计 API: POST /api/stats/record                                │
└────────────────────────────┬────────────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    统计服务 API (routes/stats.js)                        │
│  POST /api/stats/record                                                  │
│  └───> 验证数据格式                                                      │
│  └───> 写入 token_usage 表                                               │
│  └───> 更新 daily_stats 表（每日汇总）                                   │
│  └───> 检查预算 → 触发通知（如超限）                                      │
└────────────────────────────┬────────────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                   WebSocket 实时推送                                     │
│  WebSocket 服务广播更新                                                  │
│  message: { type: 'stats:update', data: {...} }                        │
└────────────────────────────┬────────────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    前端更新展示                                           │
│  ConfigList.vue 摘要卡片更新（迷你数据）                                 │
│  UsageStats.vue 图表实时刷新                                            │
└─────────────────────────────────────────────────────────────────────────┘
```

### Hook 数据提取示例

```powershell
# notify-hook.ps1 新增逻辑
if ($Event -eq "stop") {
    # 从环境变量获取 token 数据
    $notificationData = $env:CLAUDE_NOTIFICATION | ConvertFrom-Json

    $statsPayload = @{
        workspace_id = $Workspace
        config_name = $CurrentConfig  # 从配置读取
        model_name = $notificationData.model
        input_tokens = $notificationData.usage.input_tokens
        output_tokens = $notificationData.usage.output_tokens
        total_tokens = $notificationData.usage.total_tokens
        timestamp = (Get-Date).ToString("o")
        event_type = "session_end"
    } | ConvertTo-Json

    # 发送到统计服务
    Invoke-RestMethod -Uri "http://localhost:3000/api/stats/record" `
                      -Method POST `
                      -Body $statsPayload `
                      -ContentType "application/json"
}
```

### 预算监控流程

```
写入 token_usage
    ↓
检查 budget_settings 表
    ↓
计算当前周期累计用量
    ↓
对比 limit * threshold
    ↓
    ├─ 未超限 → 正常记录
    ├─ 超过阈值 → 触发通知
    └─ 超过限额 → 紧急通知 + 记录警告
```

---

## 错误处理

### Hook 层错误处理

| 场景 | 处理策略 |
|------|----------|
| $CLAUDE_NOTIFICATION 格式异常 | 记录到日志文件，静默失败（不影响用户） |
| 统计服务未启动/不可达 | 本地缓存数据，稍后重试（最多3次） |
| 网络超时 | 异步重试，超时时间 5 秒 |

### 统计服务错误处理

| 场景 | 处理策略 |
|------|----------|
| 数据格式验证失败 | 返回 400，记录详细错误日志 |
| SQLite 写入失败 | 写入失败队列文件，定时重试 |
| 预算计算异常 | 使用默认阈值，记录警告日志 |

### 前端错误处理

| 场景 | 处理策略 |
|------|----------|
| API 请求失败 | 显示友好提示，自动重试 |
| WebSocket 断开 | 自动重连，期间显示连接状态 |
| 图表渲染失败 | 降级为表格展示 |
| 数据为空 | 显示"暂无数据"提示 |

### 失败队列机制

```
Hook 失败记录 → 写入 ~/.gnc/failed-queue.json
    ↓
定时任务每 5 分钟检查
    ↓
重试失败的记录
    ↓
重试成功 → 移除队列
重试失败（超过 24 小时）→ 归档到 failed-archive.json
```

### 降级策略

| 组件 | 降级方案 |
|------|----------|
| 统计服务不可用 | Hook 本地缓存，服务恢复后批量上报 |
| WebSocket 断开 | 前端定时轮询 API（降级为 30 秒一次） |
| 图表库加载失败 | 使用原生 CSS 条形图 |
| SQLite 损坏 | 自动修复 + 备份恢复 |

### 日志策略

```javascript
// 日志级别
ERROR: Hook/服务不可用、数据丢失
WARN: 重试、数据格式异常、预算超限
INFO: 正常记录、启动/停止

// 日志位置
~/.gnc/logs/stats-errors.log      // 错误日志
~/.gnc/logs/stats-audit.log       // 审计日志（所有数据写入记录）
```

---

## 测试设计

### 单元测试

| 模块 | 测试内容 |
|------|----------|
| **统计服务 API** | 数据验证、SQL 查询、预算计算逻辑 |
| **SQLite 操作** | CRUD 操作、索引性能、事务处理 |
| **Hook 数据解析** | JSON 解析、字段提取、异常格式处理 |
| **前端组件** | Props 验证、计算属性、事件触发 |

### 集成测试

| 场景 | 测试内容 |
|------|----------|
| Hook → API → SQLite | 完整数据写入流程 |
| 预算检查 → 通知触发 | 超限场景 |
| WebSocket → 前端更新 | 实时推送 |
| API → 前端渲染 | 查询展示 |

### 端到端测试

| 用户操作流程 | 验证点 |
|-------------|--------|
| 用户发送消息 → 查看统计 | 数据正确记录 |
| 设置预算 → 超限 → 收到通知 | 预算监控生效 |
| 多工作区切换 → 统计分开 | 数据隔离正确 |
| Web 后台关闭 → Hook 降级 | 降级策略有效 |

### 边界情况测试

| 场景 | 测试 |
|------|------|
| token 数为 0 | 正常记录 |
| token 数异常大（百万级） | 正常处理 |
| 负数 token | 拒绝记录 |
| 重复 session_id | 去重或累加 |
| 并发写入 | 事务正确性 |
| 数据库损坏 | 自动修复 |

### 性能测试

| 指标 | 目标 |
|------|------|
| Hook 上报延迟 | < 100ms（异步） |
| 统计 API 响应 | < 200ms |
| 前端页面加载 | < 500ms |
| 1000 条记录查询 | < 100ms |
| WebSocket 消息延迟 | < 50ms |

---

## 新增依赖

```json
{
  "better-sqlite3": "^9.0.0",  // SQLite 数据库
  "echarts": "^5.4.0",         // 图表库
  "date-fns": "^3.0.0"         // 日期处理
}
```

---

## 目录结构变更

```
.gnc/
├── web/
│   ├── server/
│   │   ├── src/
│   │   │   ├── db/
│   │   │   │   ├── sqlite.js          # SQLite 初始化
│   │   │   │   └── schema.sql          # 数据库 schema
│   │   │   ├── routes/
│   │   │   │   ├── stats.js           # 统计 API 路由
│   │   │   │   └── budget.js          # 预算管理 API 路由
│   │   │   ├── services/
│   │   │   │   ├── stats.js           # 统计服务
│   │   │   │   └── budget.js          # 预算监控服务
│   │   │   └── utils/
│   │   │       └── stats-queue.js     # 失败队列管理
│   │   └── tests/
│   │       ├── stats.test.js
│   │       └── budget.test.js
│   └── client/
│       ├── src/
│       │   ├── views/
│       │   │   └── UsageStats.vue      # 统计页面
│       │   ├── components/
│       │   │   ├── stats/
│       │   │   │   ├── StatsSummaryCards.vue
│       │   │   │   ├── StatsCharts.vue
│       │   │   │   ├── StatsTables.vue
│       │   │   │   └── BudgetSettingsModal.vue
│       │   │   └── ConfigList.vue      # 修改：添加摘要卡片
│       │   ├── api/
│       │   │   └── stats.js
│       │   └── composables/
│       │       └── useStats.js         # 统计数据管理
├── scripts/
│   └── notify-hook.ps1                 # 修改：添加数据上报
├── data/
│   ├── stats.db                        # SQLite 数据库文件
│   ├── failed-queue.json               # 失败队列
│   └── failed-archive.json             # 归档的失败记录
└── logs/
    ├── stats-errors.log                # 错误日志
    └── stats-audit.log                 # 审计日志
```

---

## 实施阶段概述

| 阶段 | 内容 |
|------|------|
| **阶段 1：数据存储** | SQLite 初始化、表结构创建 |
| **阶段 2：后端服务** | 统计 API、预算监控、WebSocket |
| **阶段 3：Hook 集成** | 修改 notify-hook.ps1，数据上报 |
| **阶段 4：前端开发** | 统计页面组件、摘要卡片 |
| **阶段 5：测试验证** | 单元测试、集成测试、E2E 测试 |

---

## 附录

### 预算计算逻辑

```javascript
// 计算当前周期累计用量
function getCurrentUsage(configName, period) {
    const now = new Date();
    let startDate;

    switch (period) {
        case 'daily':
            startDate = startOfDay(now);
            break;
        case 'weekly':
            startDate = startOfWeek(now);
            break;
        case 'monthly':
            startDate = startOfMonth(now);
            break;
    }

    return db.query(`
        SELECT SUM(total_tokens) as tokens, SUM(estimated_cost) as cost
        FROM token_usage
        WHERE config_name = ? AND timestamp >= ?
    `, [configName, startDate.toISOString()]);
}

// 检查预算
function checkBudget(configName) {
    const budget = db.getBudget(configName);
    const usage = getCurrentUsage(configName, budget.period);

    // 检查是否超过阈值
    if (usage.tokens >= budget.token_limit * budget.alert_threshold) {
        // 触发通知
        sendNotification({
            type: 'budget_alert',
            configName,
            usage: usage.tokens,
            limit: budget.token_limit,
            percentage: (usage.tokens / budget.token_limit * 100).toFixed(1)
        });
    }
}
```

### 测试数据示例

```javascript
// 模拟 Hook 数据
const mockHookData = {
    workspace_id: "test-workspace-123",
    config_name: "glm-pro",
    model_name: "glm-4.7",
    session_id: "session-" + Date.now(),
    input_tokens: 1500,
    output_tokens: 800,
    total_tokens: 2300,
    estimated_cost: 0.023,
    event_type: "session_end"
};
```