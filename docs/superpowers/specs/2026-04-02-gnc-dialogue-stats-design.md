# GNC 对话统计分析功能设计文档

## 概述

为 GNC 配置管理系统添加对话统计分析功能，通过 Claude Code hooks 捕获用户输入，使用 SQLite 存储数据，在 Web 管理后台展示词云图、频率排行榜和时间趋势图。

## 项目结构

```
~/.gnc/
├── hooks/
│   └── dialogue-tracker-hook.ps1    # 新增：捕获用户输入
├── data/
│   └── dialogue-stats.db           # 新增：SQLite 数据库
├── web/
│   ├── server/
│   │   └── src/
│   │       ├── routes/
│   │       │   └── stats.js        # 新增：统计 API
│   │       ├── services/
│   │       │   └── dialogueDB.js   # 新增：数据库操作
│   │       └── utils/
│   │           └── textAnalyzer.js # 新增：文本分析
│   └── client/
│       └── src/
│           ├── views/
│           │   └── DialogueStats.vue  # 新增：统计页面
│           ├── components/
│           │   ├── WordCloud.vue      # 新增：词云组件
│           │   ├── TrendChart.vue     # 新增：趋势图组件
│           │   └── FreqRanking.vue    # 新增：排行榜组件
│           └── api/
│               └── stats.js           # 新增：API 调用
```

## 核心组件职责

| 组件 | 职责 |
|------|------|
| **dialogue-tracker-hook.ps1** | 监听用户输入，调用文本分析服务，写入数据库 |
| **textAnalyzer.js** | 中文分词、关键词提取、指令识别 |
| **dialogueDB.js** | SQLite 增删查改操作 |
| **stats.js (API)** | 提供统计数据接口 |
| **DialogueStats.vue** | 统计页面主容器 |
| **WordCloud.vue** | 词云可视化（使用 wordcloud2.js） |
| **TrendChart.vue** | 时间趋势图（使用 ECharts） |
| **FreqRanking.vue** | 频率排行榜列表 |

## 架构设计

### 数据流

```
┌─────────────────┐     hooks     ┌──────────────────┐
│  Claude Code    │  ──────────>  │  Dialogue Hook   │
│  用户输入        │               │  (捕获+分析)      │
└─────────────────┘               └────────┬─────────┘
                                           │
                                           ▼
                                  ┌──────────────────┐
                                  │  SQLite 数据库    │
                                  │  dialogue.db     │
                                  └────────┬─────────┘
                                           │
                                           ▼
┌─────────────────┐     API      ┌──────────────────┐
│  Vue 前端       │  <─────────  │  Express 后端    │
│  对话统计页面   │               │  /api/stats/*    │
└─────────────────┘               └──────────────────┘
```

## 数据库设计

### SQLite 表结构

```sql
-- 对话记录表
CREATE TABLE dialogues (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  content TEXT NOT NULL,
  timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
  workspace TEXT
);

-- 词语频率表
CREATE TABLE word_frequency (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  word TEXT NOT NULL UNIQUE,
  frequency INTEGER DEFAULT 1,
  last_seen DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 关键词表
CREATE TABLE keywords (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  keyword TEXT NOT NULL,
  weight REAL,
  dialogue_id INTEGER,
  timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (dialogue_id) REFERENCES dialogues(id)
);

-- 指令统计表
CREATE TABLE commands (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  command TEXT NOT NULL,
  args TEXT,
  frequency INTEGER DEFAULT 1,
  last_used DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

## API 设计

### 路由前缀

所有统计 API 使用 `/api/stats` 前缀。

### 接口列表

| 方法 | 路径 | 说明 | 成功响应 |
|------|------|------|----------|
| `POST` | `/api/stats/track` | 记录对话 | `200: {success: true}` |
| `GET` | `/api/stats/words` | 获取词云数据 | `200: {words: [{text, value}]}` |
| `GET` | `/api/stats/trend` | 获取趋势数据 | `200: {dates: [], series: []}` |
| `GET` | `/api/stats/summary` | 获取统计概览 | `200: {totalDialogues, uniqueWords}` |

### 响应示例

```json
// GET /api/stats/words
{
  "words": [
    {"text": "配置", "value": 156},
    {"text": "统计", "value": 89},
    {"text": "分析", "value": 67}
  ]
}

// GET /api/stats/trend?days=7
{
  "dates": ["2026-03-27", "2026-03-28", ...],
  "series": [
    {"name": "配置", "data": [12, 15, 8, ...]},
    {"name": "统计", "data": [5, 8, 12, ...]}
  ]
}
```

## 文本分析服务

### 功能

- **中文分词**：使用 `nodejieba` 库
- **关键词提取**：TF-IDF 算法提取 top 20
- **指令识别**：识别 `/` 开头的命令（如 `/commit`、`/superpowers:brainstorming`）

### 停用词处理

过滤常见停用词（的、是、在、有等）和无意义符号。

## Hook 组件设计

### dialogue-tracker-hook.ps1

基于现有 `notify-hook.ps1` 的模式，监听 `preUserPromptHook` 事件：

```powershell
# 从 stdin 读取 hook 数据
$stdinInput = [Console]::In.ReadToEnd()
$hookData = $stdinInput | ConvertFrom-Json

# 捕获用户输入内容
$userInput = $hookData.message_content
$timestamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss.fff'

# 调用 API 存储数据
$payload = @{
    content = $userInput
    timestamp = $timestamp
    workspace = $Workspace
} | ConvertTo-Json -Compress

Invoke-RestMethod -Uri "http://localhost:3000/api/stats/track" `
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

## 前端页面设计

### 页面布局

```
┌─────────────────────────────────────────────────────────┐
│  Header: GNC 配置管理    [配置管理] [对话统计]          │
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
  { path: '/stats', component: DialogueStats }
];
```

### 前端组件说明

**注意：** 具体的 UI/UX 实现将在开发阶段通过 `/frontend-design` 技能完成，确保符合现有 GNC Web 管理后台的美学风格（深色主题 #1a1a2e，卡片式布局）。

## 技术栈

| 层级 | 技术 | 说明 |
|------|------|------|
| 数据库 | better-sqlite3 | 同步 API，性能优秀 |
| 中文分词 | nodejieba | 结巴分词 Node.js 版 |
| 词云可视化 | wordcloud2.js | 轻量级词云库 |
| 图表 | ECharts | 百度开源图表库 |
| 后端框架 | Express | 现有架构 |
| 前端框架 | Vue 3 | 现有架构 |

## 错误处理

### Hook 错误处理

**原则：** Hook 失败不能影响 Claude Code 正常运行

- 使用 `ErrorAction SilentlyContinue` 静默失败
- 失败时记录日志到 `~/.gnc/logs/dialogue-hook.log`
- 设置 1 秒超时，避免阻塞

### 数据库事务

使用 `better-sqlite3` 的事务机制确保数据一致性：

```javascript
const insert = this.db.transaction((content, words, keywords, commands) => {
  // 原子操作：插入对话 + 更新频率 + 插入关键词 + 更新指令
});
```

## 部署步骤

1. **安装依赖**
   ```bash
   cd ~/.gnc/web/server
   npm install better-sqlite3 nodejieba
   cd ../client
   npm install echarts wordcloud2.js
   ```

2. **创建 Hook 文件**
   ```bash
   mkdir -p ~/.gnc/hooks
   # 复制 dialogue-tracker-hook.ps1
   ```

3. **配置 Claude Code Hook**
   - 编辑 `~/.claude/settings.json` 添加 preUserPromptHook

4. **启动服务**
   ```bash
   cd ~/.gnc/web
   npm start
   ```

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
// web/server/tests/stats.test.js
describe('Stats API', () => {
  test('POST /api/stats/track should record dialogue', async () => {
    const res = await request(app)
      .post('/api/stats/track')
      .send({ content: '查看配置文件', timestamp: Date.now() });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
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
