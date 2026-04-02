# GNC 对话统计分析功能设计文档

## 概述

为 GNC 配置管理系统添加对话统计分析功能，通过 Claude Code hooks 捕获用户输入，使用 SQLite 存储数据，在 Web 管理后台展示词云图、频率排行榜和时间趋势图。

## 项目结构

```
~/.gnc/
├── hooks/
│   └── dialogue-tracker-hook.ps1    # 新增：捕获用户输入
├── data/
│   └── stats.db                    # 现有：复用此数据库，添加对话统计表
├── web/
│   ├── server/
│   │   └── src/
│   │       ├── routes/
│   │       │   └── dialogue-stats.js  # 新增：对话统计 API
│   │       ├── services/
│   │       │   ├── dialogueDB.js      # 新增：数据库操作
│   │       │   └── sqlite.js          # 现有：sql.js 封装
│   │       └── utils/
│   │           └── textAnalyzer.js    # 新增：文本分析
│   └── client/
│       └── src/
│           ├── views/
│           │   └── DialogueStats.vue  # 新增：对话统计页面
│           ├── components/
│           │   ├── WordCloud.vue      # 新增：词云组件
│           │   ├── TrendChart.vue     # 新增：趋势图组件
│           │   └── FreqRanking.vue    # 新增：排行榜组件
│           └── api/
│               └── dialogueStats.js   # 新增：API 调用
```

## 核心组件职责

| 组件 | 职责 |
|------|------|
| **dialogue-tracker-hook.ps1** | 监听用户输入，发送原始内容到后端 API |
| **textAnalyzer.js** | 中文分词、关键词提取、指令识别（后端执行） |
| **dialogueDB.js** | 基于 sql.js 的数据库操作，复用现有架构 |
| **dialogue-stats.js (API)** | 提供对话统计数据接口 |
| **DialogueStats.vue** | 对话统计页面主容器 |
| **WordCloud.vue** | 词云可视化（使用 wordcloud2.js） |
| **TrendChart.vue** | 时间趋势图（使用 ECharts） |
| **FreqRanking.vue** | 频率排行榜列表 |

## 架构设计

### 数据流

```
┌─────────────────┐     hooks     ┌──────────────────┐
│  Claude Code    │  ──────────>  │  Dialogue Hook   │
│  用户输入        │               │  (捕获输入)       │
└─────────────────┘               └────────┬─────────┘
                                           │ HTTP POST
                                           ▼
                                  ┌──────────────────┐
                                  │  Express 后端    │
                                  │  /api/dialogue-  │
                                  │  stats/track     │
                                  └────────┬─────────┘
                                           │
                                           ▼
                                  ┌──────────────────┐
                                  │  Text Analyzer   │
                                  │  (分词+关键词)    │
                                  └────────┬─────────┘
                                           │
                                           ▼
                                  ┌──────────────────┐
                                  │  SQLite 数据库    │
                                  │  (sql.js)        │
                                  └────────┬─────────┘
                                           │
                                           ▼
┌─────────────────┐     API      ┌──────────────────┐
│  Vue 前端       │  <─────────  │  Express 后端    │
│  /dialogue-stats│               │  /api/dialogue-  │
│                 │               │  stats/*         │
└─────────────────┘               └──────────────────┘
```

## 数据库设计

### 数据库文件

复用现有的 `stats.db` 文件，在其中添加对话统计相关表。

### SQLite 表结构

在 `web/server/src/db/sqlite.js` 的 `initDB()` 函数中添加以下表：

```sql
-- 数据库版本表（用于迁移管理）
CREATE TABLE IF NOT EXISTS db_version (
  key TEXT PRIMARY KEY,
  version INTEGER
);

-- 对话记录表
CREATE TABLE IF NOT EXISTS dialogues (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  content TEXT NOT NULL,
  timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
  workspace TEXT,
  workspace_id TEXT,
  session_id TEXT,
  config_name TEXT
);

-- 词语频率表
CREATE TABLE IF NOT EXISTS word_frequency (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  word TEXT NOT NULL UNIQUE,
  frequency INTEGER DEFAULT 1,
  last_seen DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 关键词表
CREATE TABLE IF NOT EXISTS keywords (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  keyword TEXT NOT NULL,
  weight REAL,
  dialogue_id INTEGER,
  timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (dialogue_id) REFERENCES dialogues(id)
);

-- 指令统计表
CREATE TABLE IF NOT EXISTS commands (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  command TEXT NOT NULL,
  args TEXT,
  frequency INTEGER DEFAULT 1,
  last_used DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

### 数据库版本管理

在 `web/server/src/db/sqlite.js` 的 `initDB()` 函数中添加对话统计表的初始化逻辑：

```javascript
// web/server/src/db/sqlite.js
const DIALOGUE_STATS_VERSION = 1;

async function initDB(customPath = null) {
  if (db) {
    return db;
  }

  // ... 现有初始化代码 ...

  // 检查对话统计表版本
  const versionResult = await query(
    "SELECT version FROM db_version WHERE key = 'dialogue_stats'"
  );

  const currentVersion = versionResult.length > 0 ? versionResult[0].version : 0;

  if (currentVersion < DIALOGUE_STATS_VERSION) {
    // 创建对话统计表
    await createDialogueStatsTables();
    // 更新版本
    await run(
      "INSERT OR REPLACE INTO db_version (key, version) VALUES (?, ?)",
      ['dialogue_stats', DIALOGUE_STATS_VERSION]
    );
  }

  return db;
}

async function createDialogueStatsTables() {
  // 数据库版本表
  await run(`CREATE TABLE IF NOT EXISTS db_version (
    key TEXT PRIMARY KEY,
    version INTEGER
  )`);

  // 对话记录表
  await run(`CREATE TABLE IF NOT EXISTS dialogues (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    content TEXT NOT NULL,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    workspace TEXT,
    workspace_id TEXT,
    session_id TEXT,
    config_name TEXT
  )`);

  // 词语频率表
  await run(`CREATE TABLE IF NOT EXISTS word_frequency (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    word TEXT NOT NULL UNIQUE,
    frequency INTEGER DEFAULT 1,
    last_seen DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // 关键词表
  await run(`CREATE TABLE IF NOT EXISTS keywords (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    keyword TEXT NOT NULL,
    weight REAL,
    dialogue_id INTEGER,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (dialogue_id) REFERENCES dialogues(id)
  )`);

  // 指令统计表
  await run(`CREATE TABLE IF NOT EXISTS commands (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    command TEXT NOT NULL,
    args TEXT,
    frequency INTEGER DEFAULT 1,
    last_used DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // 创建索引
  try {
    await run('CREATE INDEX IF NOT EXISTS idx_dialogues_timestamp ON dialogues(timestamp)');
  } catch (e) { /* ignore */ }
  try {
    await run('CREATE INDEX IF NOT EXISTS idx_dialogues_session ON dialogues(session_id)');
  } catch (e) { /* ignore */ }
}
```

## API 设计

### 路由前缀

所有对话统计 API 使用 `/api/dialogue-stats` 前缀，避免与现有的 Token 统计 API (`/api/stats`) 冲突。

### 接口列表

| 方法 | 路径 | 说明 | 成功响应 |
|------|------|------|----------|
| `POST` | `/api/dialogue-stats/track` | 记录对话（原始内容，后端分析） | `200: {success: true}` |
| `GET` | `/api/dialogue-stats/words` | 获取词云数据 | `200: {words: [{text, value}]}` |
| `GET` | `/api/dialogue-stats/trend` | 获取趋势数据 | `200: {dates: [], series: []}` |
| `GET` | `/api/dialogue-stats/summary` | 获取统计概览 | `200: {totalDialogues, uniqueWords}` |
| `DELETE` | `/api/dialogue-stats/clear` | 清空历史数据 | `200: {success: true}` |
| `GET` | `/api/dialogue-stats/export` | 导出统计数据（JSON） | `200: {...}` |

### 响应示例

```json
// GET /api/dialogue-stats/words
{
  "words": [
    {"text": "配置", "value": 156},
    {"text": "统计", "value": 89},
    {"text": "分析", "value": 67}
  ]
}

// GET /api/dialogue-stats/trend?days=7
{
  "dates": ["2026-03-27", "2026-03-28", ...],
  "series": [
    {"name": "配置", "data": [12, 15, 8, ...]},
    {"name": "统计", "data": [5, 8, 12, ...]}
  ]
}

// POST /api/dialogue-stats/track
{
  "success": true,
  "id": 1234,
  "wordsProcessed": 5,
  "keywordsExtracted": 3
}

// DELETE /api/dialogue-stats/clear
{
  "success": true,
  "deletedCount": 1234
}
```

### 错误响应格式

所有错误响应统一格式（与现有 stats.js 一致）：

```json
{
  "error": "错误描述信息"
}
```

**注意：** 为保持与现有 `stats.js` 架构一致，GET 请求成功时直接返回数据对象，不包装 `success` 字段。POST/DELETE 请求返回包含 `success` 字段的对象。

### HTTP 状态码规范

| 状态码 | 说明 | 使用场景 |
|--------|------|----------|
| `200` | 成功 | GET/POST/DELETE 成功 |
| `400` | 请求错误 | 参数缺失、格式错误 |
| `500` | 服务器错误 | 数据库错误、分析失败 |
| `503` | 服务不可用 | 文本分析服务未启动 |

## 文本分析服务

### 功能

- **中文分词**：使用 `nodejieba` 库
- **关键词提取**：TF-IDF 算法提取 top 20
- **指令识别**：识别 `/` 开头的命令（如 `/commit`、`/superpowers:brainstorming`）

### 停用词处理

过滤常见停用词（的、是、在、有等）和无意义符号。

## Hook 组件设计

### dialogue-tracker-hook.ps1

基于现有 `notify-hook.ps1` 的模式，监听 `preUserPromptHook` 事件。

**职责：** 仅捕获用户输入并发送到后端 API，不进行任何文本分析。

```powershell
# 从 stdin 读取 hook 数据
$stdinInput = [Console]::In.ReadToEnd()
$hookData = $stdinInput | ConvertFrom-Json

# 捕获用户输入内容
$userInput = $hookData.message_content
$timestamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss.fff'
$workspace = $hookData.cwd

# 调用后端 API（文本分析在后端执行）
$payload = @{
    content = $userInput
    timestamp = $timestamp
    workspace = $workspace
    session_id = $hookData.session_id
    config_name = $env:GNC_CONFIG_NAME
} | ConvertTo-Json -Compress

Invoke-RestMethod -Uri "http://localhost:3000/api/dialogue-stats/track" `
    -Method POST -Body $payload `
    -ContentType 'application/json' -TimeoutSec 1 `
    -ErrorAction SilentlyContinue | Out-Null
```

### Hook 配置

**`~/.claude/settings.json`：**

```json
{
  "hooks": {
    "preUserPromptHook": "powershell -NoProfile -ExecutionPolicy Bypass -File C:\\Users\\Administrator\\.gnc\\hooks\\dialogue-tracker-hook.ps1"
  }
}
```

### 后端分析逻辑

Hook 发送原始内容到后端后，后端执行文本分析：

```javascript
// web/server/src/routes/dialogue-stats.js
router.post('/track', async (req, res) => {
  try {
    const { content, timestamp, workspace, session_id, config_name } = req.body;

    // 文本分析（在后端执行）
    const words = analyzer.tokenize(content);
    const keywords = analyzer.extractKeywords(content);
    const commands = analyzer.extractCommands(content);

    // 存储到数据库
    dialogueDB.insertDialogue({
      content,
      timestamp,
      workspace,
      workspace_id: workspace,
      session_id,
      config_name,
      words,
      keywords,
      commands
    });

    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});
```

## 前端页面设计

### 页面布局

```
┌─────────────────────────────────────────────────────────┐
│  Header: GNC 配置管理    [配置管理] [对话统计] [Token统计] │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  ┌─────────────────────────────────────────────────┐   │
│  │  统计概览                                       │   │
│  │  总输入: 1,234 条  |  去重词语: 856 个         │   │
│  └─────────────────────────────────────────────────┘   │
│                                                         │
│  ┌────────────────────┐  ┌────────────────────────┐   │
│  │   词云图           │  │   高频词语排行榜       │   │
│  │   (WordCloud)      │  │   (FreqRanking)        │   │
│  └────────────────────┘  └────────────────────────┘   │
│                                                         │
│  ┌─────────────────────────────────────────────────┐   │
│  │   使用趋势 (最近7天)                            │   │
│  │   (TrendChart - ECharts)                        │   │
│  └─────────────────────────────────────────────────┘   │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

### 路由配置

```javascript
const routes = [
  { path: '/', redirect: '/configs' },
  { path: '/configs', component: ConfigList },
  { path: '/configs/:name', component: ConfigDetail },
  { path: '/dialogue-stats', component: DialogueStats }  // 避免与 /stats (Token统计) 冲突
];
```

### 前端组件说明

**注意：** 具体的 UI/UX 实现将在开发阶段通过 `/frontend-design` 技能完成，确保符合现有 GNC Web 管理后台的美学风格（深色主题 #1a1a2e，卡片式布局）。

## 技术栈

| 层级 | 技术 | 说明 |
|------|------|------|
| 数据库 | sql.js | 复用现有 `web/server/src/db/sqlite.js` 架构 |
| 中文分词 | nodejieba | 结巴分词 Node.js 版 |
| 词云可视化 | wordcloud2.js | 轻量级词云库 |
| 图表 | ECharts | 百度开源图表库 |
| 后端框架 | Express | 现有架构 |
| 前端框架 | Vue 3 | 现有架构 |

## 错误处理

### Hook 错误处理

**原则：** Hook 失败不能影响 Claude Code 正常运行

- 使用 `ErrorAction SilentlyContinue` 静默失败
- 失败时记录日志到 `~/.gnc/logs/dialogue-stats-errors.log`
- 设置 3 秒超时，避免阻塞（适度延长以应对网络波动）
- API 服务器未启动时，静默失败（不阻塞用户操作）

### 降级策略

当 API 服务器不可用时，Hook 将数据临时保存到本地队列：

```powershell
# dialogue-tracker-hook.ps1
$queuePath = "$env:USERPROFILE\.gnc\data\dialogue-queue.json"
$queueMaxSize = 1000  # 最大队列条目数

try {
    Invoke-RestMethod -Uri $apiUrl -Method POST -Body $payload `
        -ContentType 'application/json' -TimeoutSec 3 `
        -ErrorAction Stop
} catch {
    # API 失败，写入本地队列
    $queue = if (Test-Path $queuePath) {
        Get-Content $queuePath | ConvertFrom-Json
    } else { @() }

    # 限制队列大小
    if ($queue.Count -lt $queueMaxSize) {
        $queue += $payload
        $queue | ConvertTo-Json -Depth 10 | Set-Content $queuePath
    }
}
```

**后端队列处理：**

```javascript
// web/server/src/services/dialogueDB.js
class DialogueDB {
  async processQueue() {
    const queuePath = path.join(getDataDir(), 'dialogue-queue.json');

    if (!fs.existsSync(queuePath)) {
      return 0;
    }

    try {
      const queue = JSON.parse(fs.readFileSync(queuePath, 'utf8'));
      let processed = 0;

      for (const item of queue) {
        try {
          await this.insertDialogueFromQueue(item);
          processed++;
        } catch (e) {
          log('ERROR', 'Failed to process queue item', { error: e.message });
        }
      }

      // 清空队列
      if (processed > 0) {
        fs.writeFileSync(queuePath, '[]');
      }

      return processed;
    } catch (e) {
      log('ERROR', 'Failed to process queue', { error: e.message });
      return 0;
    }
  }
}

// 定时任务：每 5 分钟处理一次队列
setInterval(async () => {
  const processed = await dialogueDB.processQueue();
  if (processed > 0) {
    log('INFO', `Processed ${processed} items from queue`);
  }
}, 5 * 60 * 1000);
```

### 数据库事务

使用 `sql.js` 的数据库操作，注意需要在修改后手动保存：

```javascript
// web/server/src/services/dialogueDB.js
class DialogueDB {
  constructor(dbPath) {
    this.dbPath = dbPath;
    this.db = null;
  }

  async init() {
    const SQL = await initSqlJs();

    // 读取现有数据库或创建新的
    try {
      const buffer = fs.readFileSync(this.dbPath);
      this.db = new SQL.Database(buffer);
    } catch {
      this.db = new SQL.Database();
      this.createTables();
    }
  }

  insertDialogue(data) {
    // 执行数据库操作
    // ...

    // 手动保存到磁盘
    this.save();
  }

  save() {
    const data = this.db.export();
    fs.writeFileSync(this.dbPath, data);
  }
}
```

## 部署步骤

1. **安装编译工具（Windows）**
   ```bash
   # nodejieba 是原生 C++ 模块，需要编译环境
   # 方法一：使用 windows-build-tools（已弃用，但仍可用）
   npm install --global windows-build-tools

   # 方法二：手动安装
   # 1. 安装 Visual Studio Build Tools
   # 2. 安装 Python 3.x
   # 3. 设置环境变量
   ```

2. **安装依赖**
   ```bash
   cd ~/.gnc/web/server
   npm install nodejieba  # sql.js 已在现有项目中

   # 如果 nodejieba 安装失败，可以使用预编译版本
   # npm install nodejieba@2.6.0 --build-from-source=false

   cd ../client
   npm install echarts wordcloud2.js
   ```

3. **初始化数据库表**
   - 首次启动时会自动在 `stats.db` 中创建对话统计表
   - 或手动运行初始化脚本

4. **创建 Hook 文件**
   ```bash
   mkdir -p ~/.gnc/hooks
   # 复制 dialogue-tracker-hook.ps1
   ```

5. **配置 Claude Code Hook**
   - 编辑 `~/.claude/settings.json` 添加 preUserPromptHook

6. **启动服务**
   ```bash
   cd ~/.gnc/web
   npm start
   ```

### 依赖安装注意事项

**nodejieba 安装可能遇到的问题：**

- **编译错误**：确保已安装 Python 和 C++ 编译工具
- **版本兼容**：nodejieba 与 Node.js 版本有关，建议使用 Node.js 16-20
- **备选方案**：如果安装失败，可以考虑使用纯 JavaScript 实现的分词库（如 `segmentit`）

## 测试方案

### 数据库测试

```javascript
// web/server/tests/dialogueDB.test.js
describe('DialogueDB', () => {
  test('should insert dialogue and update word frequency', () => {
    const db = new DialogueDB(':memory:');
    db.init();
    db.insertDialogue(['配置', '分析'], [{word: '配置', weight: 0.8}], []);
    const words = db.getTopWords(10);
    expect(words[0].word).toBe('配置');
    expect(words[0].frequency).toBe(1);
  });
});
```

### API 测试

```javascript
// web/server/tests/dialogue-stats.test.js
describe('Dialogue Stats API', () => {
  test('POST /api/dialogue-stats/track should record dialogue', async () => {
    const res = await request(app)
      .post('/api/dialogue-stats/track')
      .send({ content: '查看配置文件', timestamp: Date.now() });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  test('GET /api/dialogue-stats/words should return word frequency', async () => {
    const res = await request(app)
      .get('/api/dialogue-stats/words');
    expect(res.status).toBe(200);
    expect(res.body.words).toBeInstanceOf(Array);
  });
});
```

## 约束与假设

- **数据量**：预期 < 10,000 条对话记录
- **并发**：单用户场景，无需处理并发冲突
- **性能**：SQLite 足够，无需考虑分页
- **隐私**：数据仅在本地存储，不上传外部服务
- **兼容性**：仅支持 Windows（PowerShell Hook）
- **服务依赖**：需要 Web 服务器运行才能记录数据
- **数据保留**：默认保留最近 90 天的数据，超过期限的自动清理

## 数据管理策略

### 数据保留策略

- **默认保留期**：90 天
- **自动清理**：每天凌晨 3 点清理过期数据
- **手动清理**：提供 `DELETE /api/dialogue-stats/clear` 接口

### 清理实现

```javascript
// web/server/src/services/dialogueDB.js
class DialogueDB {
  cleanOldData(days = 90) {
    const cutoffDate = Date.now() - (days * 24 * 60 * 60 * 1000);

    this.db.run(`
      DELETE FROM dialogues
      WHERE timestamp < ${cutoffDate}
    `);

    // 清理孤立的关键词记录
    this.db.run(`
      DELETE FROM keywords
      WHERE dialogue_id NOT IN (SELECT id FROM dialogues)
    `);

    this.save();
  }
}
```

**定时任务实现：**

使用 `node-schedule` 包实现每天凌晨 3 点自动清理：

```javascript
// web/server/src/index.js
const schedule = require('node-schedule');
const DialogueDB = require('./services/dialogueDB');
const dialogueDB = new DialogueDB();

// 数据清理定时任务（每天凌晨 3 点）
schedule.scheduleJob('0 3 * * *', async () => {
  try {
    await dialogueDB.cleanOldData(90);
    log('INFO', 'Cleaned old dialogue data (90 days)');
  } catch (e) {
    log('ERROR', 'Data cleanup failed', { error: e.message });
  }
});
```

## 安全性说明

### 安全边界

本功能仅适用于本地开发环境，存在以下安全限制：

- **无认证机制**：API 未实现身份验证，任何能访问 `localhost:3000` 的主体都可操作数据
- **仅监听 localhost**：服务仅绑定 `127.0.0.1`，不对外暴露
- **数据敏感性**：用户输入可能包含敏感信息（API 密钥、密码等），需注意数据保护

### 安全建议

1. **防火墙配置**：确保端口 3000 不对外网开放
2. **定期备份**：定期备份 `stats.db` 数据库文件
3. **敏感信息过滤**：考虑在 Hook 中过滤常见敏感信息（如 `sk-` 开头的 API 密钥）
