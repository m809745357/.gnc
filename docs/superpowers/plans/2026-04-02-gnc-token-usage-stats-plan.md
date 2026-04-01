# GNC Token 用量统计功能实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-step. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 通过 Claude Code hooks 自动收集 token 数据，存储在 SQLite 数据库，在 Web 后台提供多维度统计和预算监控功能

**Architecture:** Hook 层收集数据 → 后端 API 存储到 SQLite → 前端实时展示（混合聚合策略：后端基础聚合 + 前端灵活筛选）

**Tech Stack:** better-sqlite3 (数据库), date-fns (日期处理), ECharts (图表), Express (后端), Vue 3 (前端)

---

## 文件结构概览

### 新建文件
- `web/server/src/db/sqlite.js` - SQLite 数据库初始化和连接
- `web/server/src/db/schema.sql` - 数据库表结构定义
- `web/server/src/routes/stats.js` - 统计 API 路由
- `web/server/src/routes/budget.js` - 预算管理 API 路由
- `web/server/src/services/stats.js` - 统计业务逻辑
- `web/server/src/services/budget.js` - 预算监控业务逻辑
- `web/server/src/utils/stats-queue.js` - 失败队列管理
- `web/server/tests/stats.test.js` - 统计功能测试
- `web/server/tests/budget.test.js` - 预算功能测试
- `web/client/src/views/UsageStats.vue` - 统计独立页面
- `web/client/src/components/stats/StatsSummaryCards.vue` - 摘要卡片组件
- `web/client/src/components/stats/StatsCharts.vue` - 图表组件
- `web/client/src/components/stats/StatsTables.vue` - 表格组件
- `web/client/src/components/stats/BudgetSettingsModal.vue` - 预算设置弹窗
- `web/client/src/api/stats.js` - 统计 API 客户端
- `web/client/src/composables/useStats.js` - 统计数据管理 composable

### 修改文件
- `web/server/src/index.js` - 添加统计和预算路由、初始化数据库
- `web/client/src/App.vue` - 添加统计页面导航链接
- `web/client/src/router/index.js` - 添加统计路由
- `web/client/src/components/ConfigList.vue` - 添加用量摘要卡片
- `scripts/notify-hook.ps1` - 添加数据上报逻辑

---

## 阶段 1：依赖安装

### Task 1: 安装后端依赖

**Files:**
- Modify: `web/server/package.json`

- [ ] **Step 1: 添加 better-sqlite3 和 date-fns 依赖**

编辑 `web/server/package.json`，在 dependencies 中添加：
```json
{
  "dependencies": {
    "better-sqlite3": "^9.0.0",
    "date-fns": "^3.0.0"
  }
}
```

- [ ] **Step 2: 安装依赖**

Run: `cd web/server && npm install`

Expected: 依赖安装成功，无错误

- [ ] **Step 3: 提交**

```bash
git add web/server/package.json web/server/package-lock.json
git commit -m "chore: install better-sqlite3 and date-fns"
```

---

### Task 2: 安装前端依赖

**Files:**
- Modify: `web/client/package.json`

- [ ] **Step 1: 添加 echarts 依赖**

编辑 `web/client/package.json`，在 dependencies 中添加：
```json
{
  "dependencies": {
    "echarts": "^5.4.0"
  }
}
```

- [ ] **Step 2: 安装依赖**

Run: `cd web/client && npm install`

Expected: 依赖安装成功，无错误

- [ ] **Step 3: 提交**

```bash
git add web/client/package.json web/client/package-lock.json
git commit -m "chore: install echarts"
```

---

## 阶段 2：数据库层

### Task 3: 创建数据库表结构

**Files:**
- Create: `web/server/src/db/schema.sql`

- [ ] **Step 1: 创建 schema.sql 文件**

创建 `web/server/src/db/schema.sql`：
```sql
-- Token 使用记录表
CREATE TABLE IF NOT EXISTS token_usage (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    workspace_id TEXT NOT NULL,
    config_name TEXT NOT NULL,
    model_name TEXT NOT NULL,
    session_id TEXT,
    input_tokens INTEGER DEFAULT 0,
    output_tokens INTEGER DEFAULT 0,
    total_tokens INTEGER DEFAULT 0,
    estimated_cost REAL,
    event_type TEXT NOT NULL
);

-- 索引
CREATE INDEX IF NOT EXISTS idx_timestamp ON token_usage(timestamp);
CREATE INDEX IF NOT EXISTS idx_workspace ON token_usage(workspace_id);
CREATE INDEX IF NOT EXISTS idx_config ON token_usage(config_name);
CREATE INDEX IF NOT EXISTS idx_session ON token_usage(session_id);

-- 每日汇总表
CREATE TABLE IF NOT EXISTS daily_stats (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    config_name TEXT NOT NULL,
    input_tokens INTEGER DEFAULT 0,
    output_tokens INTEGER DEFAULT 0,
    total_tokens INTEGER DEFAULT 0,
    estimated_cost REAL DEFAULT 0,
    sessions_count INTEGER DEFAULT 0,
    PRIMARY KEY (date, config_name)
);

-- 预算设置表
CREATE TABLE IF NOT EXISTS budget_settings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    config_name TEXT NOT NULL UNIQUE,
    period TEXT NOT NULL,
    token_limit INTEGER,
    cost_limit REAL,
    alert_threshold REAL DEFAULT 0.8,
    is_enabled BOOLEAN DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

- [ ] **Step 2: 提交**

```bash
git add web/server/src/db/schema.sql
git commit -m "feat: add database schema for token usage statistics"
```

---

### Task 4: 创建数据库初始化模块

**Files:**
- Create: `web/server/src/db/sqlite.js`

- [ ] **Step 1: 编写失败测试**

创建 `web/server/tests/sqlite.test.js`：
```javascript
const { initDB, getDB } = require('../src/db/sqlite');
const path = require('path');
const fs = require('fs');

describe('SQLite Database', () => {
  const testDbPath = path.join(__dirname, 'test-stats.db');

  afterEach(() => {
    // 清理测试数据库
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
  });

  test('should initialize database', () => {
    const db = initDB(testDbPath);
    expect(db).toBeDefined();
    expect(fs.existsSync(testDbPath)).toBe(true);
  });

  test('should create tables', () => {
    const db = initDB(testDbPath);
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
    const tableNames = tables.map(t => t.name);
    expect(tableNames).toContain('token_usage');
    expect(tableNames).toContain('daily_stats');
    expect(tableNames).toContain('budget_settings');
  });

  test('should insert and query token_usage record', () => {
    const db = initDB(testDbPath);
    const result = db.prepare(`
      INSERT INTO token_usage (workspace_id, config_name, model_name, session_id, input_tokens, output_tokens, total_tokens, estimated_cost, event_type)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'test-workspace',
      'test-config',
      'test-model',
      'session-123',
      1000,
      500,
      1500,
      0.015,
      'session_end'
    );

    expect(result.changes).toBe(1);

    const record = db.prepare('SELECT * FROM token_usage WHERE id = ?').get(result.lastInsertRowid);
    expect(record.workspace_id).toBe('test-workspace');
    expect(record.total_tokens).toBe(1500);
  });
});
```

- [ ] **Step 2: 运行测试验证失败**

Run: `cd web/server && npm test -- tests/sqlite.test.js`

Expected: FAIL - 文件不存在

- [ ] **Step 3: 实现 SQLite 模块**

创建 `web/server/src/db/sqlite.js`：
```javascript
const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

// 获取 GNC 数据目录
const getDataDir = () => {
  const homeDir = process.env.HOME || process.env.USERPROFILE;
  const dataDir = path.join(homeDir, '.gnc', 'data');

  // 确保目录存在
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  return dataDir;
};

// 获取日志目录
const getLogsDir = () => {
  const homeDir = process.env.HOME || process.env.USERPROFILE;
  const logsDir = path.join(homeDir, '.gnc', 'logs');

  // 确保目录存在
  if (!fs.existsSync(logsDir)) {
    fs.mkdirSync(logsDir, { recursive: true });
  }

  return logsDir;
};

let db = null;

/**
 * 初始化数据库
 * @param {string} customPath - 自定义数据库路径（用于测试）
 * @returns {Database} 数据库实例
 */
function initDB(customPath = null) {
  if (db) {
    return db;
  }

  const dbPath = customPath || path.join(getDataDir(), 'stats.db');
  db = new Database(dbPath);

  // 启用外键约束
  db.pragma('foreign_keys = ON');

  // 读取并执行 schema
  const schemaPath = path.join(__dirname, 'schema.sql');
  const schema = fs.readFileSync(schemaPath, 'utf8');
  db.exec(schema);

  return db;
}

/**
 * 获取数据库实例
 * @returns {Database} 数据库实例
 */
function getDB() {
  if (!db) {
    return initDB();
  }
  return db;
}

/**
 * 关闭数据库连接
 */
function closeDB() {
  if (db) {
    db.close();
    db = null;
  }
}

/**
 * 获取日志文件路径
 * @param {string} logType - 日志类型 'errors' | 'audit'
 * @returns {string} 日志文件路径
 */
function getLogFilePath(logType) {
  return path.join(getLogsDir(), `stats-${logType}.log`);
}

/**
 * 记录日志
 * @param {string} level - 日志级别 'ERROR' | 'WARN' | 'INFO'
 * @param {string} message - 日志消息
 * @param {object} data - 附加数据
 */
function log(level, message, data = {}) {
  const timestamp = new Date().toISOString();
  const logLine = `[${timestamp}] [${level}] ${message} ${JSON.stringify(data)}\n`;
  const logPath = getLogFilePath(level === 'ERROR' ? 'errors' : 'audit');

  fs.appendFileSync(logPath, logLine, 'utf8');
}

module.exports = {
  initDB,
  getDB,
  closeDB,
  getLogFilePath,
  log,
  getDataDir,
  getLogsDir
};
```

- [ ] **Step 4: 运行测试验证通过**

Run: `cd web/server && npm test -- tests/sqlite.test.js`

Expected: PASS - 所有测试通过

- [ ] **Step 5: 提交**

```bash
git add web/server/src/db/sqlite.js web/server/tests/sqlite.test.js
git commit -m "feat: add SQLite database initialization module"
```

---

## 阶段 3：统计服务

### Task 5: 创建统计业务逻辑服务

**Files:**
- Create: `web/server/src/services/stats.js`

- [ ] **Step 1: 编写失败测试**

创建 `web/server/services/stats.test.js`：
```javascript
const StatsService = require('../src/services/stats');
const { initDB, closeDB } = require('../src/db/sqlite');
const path = require('path');
const fs = require('fs');

describe('Stats Service', () => {
  const testDbPath = path.join(__dirname, 'test-stats.db');

  beforeEach(() => {
    initDB(testDbPath);
  });

  afterEach(() => {
    closeDB();
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
  });

  test('should record token usage', () => {
    const data = {
      workspace_id: 'test-workspace',
      config_name: 'glm-pro',
      model_name: 'glm-4.7',
      session_id: 'session-123',
      input_tokens: 1500,
      output_tokens: 800,
      total_tokens: 2300,
      estimated_cost: 0.023,
      event_type: 'session_end'
    };

    const result = StatsService.recordTokenUsage(data);
    expect(result.success).toBe(true);
    expect(result.id).toBeDefined();
  });

  test('should validate required fields', () => {
    const data = {
      config_name: 'glm-pro'
      // 缺少必需字段
    };

    const result = StatsService.recordTokenUsage(data);
    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
  });

  test('should get summary by config', () => {
    StatsService.recordTokenUsage({
      workspace_id: 'test-workspace',
      config_name: 'glm-pro',
      model_name: 'glm-4.7',
      input_tokens: 1000,
      output_tokens: 500,
      total_tokens: 1500,
      event_type: 'session_end'
    });

    const summary = StatsService.getSummaryByConfig('glm-pro');
    expect(summary.total_tokens).toBe(1500);
  });
});
```

- [ ] **Step 2: 运行测试验证失败**

Run: `cd web/server && npm test -- services/stats.test.js`

Expected: FAIL - 文件不存在

- [ ] **Step 3: 实现统计服务**

创建 `web/server/src/services/stats.js`：
```javascript
const { getDB, log } = require('../db/sqlite');
const { format, startOfDay, startOfWeek, startOfMonth } = require('date-fns');

/**
 * 记录 token 使用数据
 * @param {object} data - token 使用数据
 * @returns {object} 结果对象
 */
function recordTokenUsage(data) {
  const db = getDB();

  // 验证必需字段
  const required = ['workspace_id', 'config_name', 'model_name', 'event_type'];
  for (const field of required) {
    if (!data[field]) {
      log('ERROR', 'Missing required field for token usage', { field, data });
      return {
        success: false,
        error: `Missing required field: ${field}`
      };
    }
  }

  // 验证 token 数值
  if (data.total_tokens < 0 || data.input_tokens < 0 || data.output_tokens < 0) {
    log('ERROR', 'Invalid token values', { data });
    return {
      success: false,
      error: 'Token values cannot be negative'
    };
  }

  try {
    // 插入原始记录
    const result = db.prepare(`
      INSERT INTO token_usage (
        workspace_id, config_name, model_name, session_id,
        input_tokens, output_tokens, total_tokens,
        estimated_cost, event_type
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      data.workspace_id,
      data.config_name,
      data.model_name,
      data.session_id || null,
      data.input_tokens || 0,
      data.output_tokens || 0,
      data.total_tokens || 0,
      data.estimated_cost || null,
      data.event_type
    );

    // 更新每日汇总
    updateDailyStats(data.config_name, data.total_tokens || 0, data.estimated_cost || 0, data.event_type === 'session_end' ? 1 : 0);

    log('INFO', 'Token usage recorded', { id: result.lastInsertRowid, config_name: data.config_name });

    return {
      success: true,
      id: result.lastInsertRowid
    };
  } catch (err) {
    log('ERROR', 'Failed to record token usage', { error: err.message, data });
    return {
      success: false,
      error: err.message
    };
  }
}

/**
 * 更新每日统计数据
 * @param {string} configName - 配置名称
 * @param {number} totalTokens - 总 token 数
 * @param {number} estimatedCost - 预估费用
 * @param {number} sessionCount - 会话数
 */
function updateDailyStats(configName, totalTokens, estimatedCost, sessionCount) {
  const db = getDB();
  const today = format(new Date(), 'yyyy-MM-dd');

  // 尝试更新现有记录
  const updateResult = db.prepare(`
    UPDATE daily_stats
    SET total_tokens = total_tokens + ?,
        estimated_cost = estimated_cost + ?,
        sessions_count = sessions_count + ?
    WHERE date = ? AND config_name = ?
  `).run(totalTokens, estimatedCost || 0, sessionCount, today, configName);

  // 如果没有更新任何行，则插入新记录
  if (updateResult.changes === 0) {
    db.prepare(`
      INSERT INTO daily_stats (date, config_name, total_tokens, estimated_cost, sessions_count)
      VALUES (?, ?, ?, ?, ?)
    `).run(today, configName, totalTokens, estimatedCost || 0, sessionCount);
  }
}

/**
 * 获取汇总数据
 * @param {object} options - 查询选项
 * @returns {object} 汇总数据
 */
function getSummary(options = {}) {
  const db = getDB();
  const { days = 30, period = 'daily' } = options;

  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);

  const summary = db.prepare(`
    SELECT
      DATE(timestamp) as date,
      config_name,
      SUM(total_tokens) as total_tokens,
      SUM(estimated_cost) as estimated_cost,
      COUNT(DISTINCT session_id) as sessions_count
    FROM token_usage
    WHERE timestamp >= ?
    GROUP BY DATE(timestamp), config_name
    ORDER BY date DESC
  `).all(startDate.toISOString());

  // 按周期聚合
  const aggregated = aggregateByPeriod(summary, period);

  return {
    summary: aggregated,
    total: {
      total_tokens: summary.reduce((sum, r) => sum + r.total_tokens, 0),
      total_cost: summary.reduce((sum, r) => sum + (r.estimated_cost || 0), 0),
      sessions: summary.reduce((sum, r) => sum + r.sessions_count, 0)
    }
  };
}

/**
 * 按配置获取汇总
 * @param {string} configName - 配置名称
 * @param {object} options - 查询选项
 * @returns {object} 汇总数据
 */
function getSummaryByConfig(configName, options = {}) {
  const db = getDB();
  const { startDate, endDate } = options;

  let query = 'SELECT * FROM daily_stats WHERE config_name = ?';
  const params = [configName];

  if (startDate) {
    query += ' AND date >= ?';
    params.push(startDate);
  }

  if (endDate) {
    query += ' AND date <= ?';
    params.push(endDate);
  }

  query += ' ORDER BY date DESC';

  const stats = db.prepare(query).all(...params);

  return {
    config_name: configName,
    stats,
    total: {
      total_tokens: stats.reduce((sum, s) => sum + s.total_tokens, 0),
      total_cost: stats.reduce((sum, s) => sum + (s.estimated_cost || 0), 0),
      sessions: stats.reduce((sum, s) => sum + s.sessions_count, 0)
    }
  };
}

/**
 * 获取趋势数据
 * @param {object} options - 查询选项
 * @returns {array} 趋势数据
 */
function getTrend(options = {}) {
  const db = getDB();
  const { granularity = 'daily', days = 30 } = options;

  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);

  const dateGroup = granularity === 'daily' ? 'DATE(timestamp)' : 'strftime("%Y-%W", timestamp)';

  const trend = db.prepare(`
    SELECT
      ${dateGroup} as period,
      SUM(total_tokens) as total_tokens,
      SUM(estimated_cost) as estimated_cost,
      COUNT(DISTINCT session_id) as sessions_count
    FROM token_usage
    WHERE timestamp >= ?
    GROUP BY ${dateGroup}
    ORDER BY period DESC
  `).all(startDate.toISOString());

  return trend;
}

/**
 * 获取原始记录
 * @param {object} options - 查询选项
 * @returns {array} 记录列表
 */
function getRecords(options = {}) {
  const db = getDB();
  const { limit = 100, offset = 0, sessionId, workspaceId } = options;

  let query = 'SELECT * FROM token_usage WHERE 1=1';
  const params = [];

  if (sessionId) {
    query += ' AND session_id = ?';
    params.push(sessionId);
  }

  if (workspaceId) {
    query += ' AND workspace_id = ?';
    params.push(workspaceId);
  }

  query += ' ORDER BY timestamp DESC LIMIT ? OFFSET ?';
  params.push(limit, offset);

  const records = db.prepare(query).all(...params);

  return records;
}

/**
 * 按周期聚合数据
 * @param {array} data - 原始数据
 * @param {string} period - 周期类型
 * @returns {array} 聚合后的数据
 */
function aggregateByPeriod(data, period) {
  // 简化实现，实际可以根据周期进行分组
  return data;
}

module.exports = {
  recordTokenUsage,
  getSummary,
  getSummaryByConfig,
  getTrend,
  getRecords
};
```

- [ ] **Step 4: 运行测试验证通过**

Run: `cd web/server && npm test -- services/stats.test.js`

Expected: PASS - 所有测试通过

- [ ] **Step 5: 提交**

```bash
git add web/server/src/services/stats.js web/server/services/stats.test.js
git commit -m "feat: add stats service for token usage tracking"
```

---

### Task 6: 创建预算监控服务

**Files:**
- Create: `web/server/src/services/budget.js`

- [ ] **Step 1: 编写失败测试**

创建 `web/server/services/budget.test.js`：
```javascript
const BudgetService = require('../src/services/budget');
const { initDB, closeDB } = require('../src/db/sqlite');
const path = require('path');
const fs = require('fs');

describe('Budget Service', () => {
  const testDbPath = path.join(__dirname, 'test-stats.db');
  let notifications = [];

  beforeEach(() => {
    initDB(testDbPath);
    notifications = [];
    // Mock WebSocket 广播
    BudgetService.setNotificationCallback((data) => {
      notifications.push(data);
    });
  });

  afterEach(() => {
    closeDB();
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
  });

  test('should set budget settings', () => {
    const settings = {
      config_name: 'glm-pro',
      period: 'monthly',
      token_limit: 1000000,
      cost_limit: 10.0,
      alert_threshold: 0.8,
      is_enabled: true
    };

    const result = BudgetService.setBudgetSettings(settings);
    expect(result.success).toBe(true);
  });

  test('should get budget status', () => {
    BudgetService.setBudgetSettings({
      config_name: 'glm-pro',
      period: 'monthly',
      token_limit: 1000,
      is_enabled: true
    });

    const status = BudgetService.getBudgetStatus('glm-pro');
    expect(status.config_name).toBe('glm-pro');
    expect(status.limit).toBe(1000);
  });

  test('should trigger alert when threshold exceeded', () => {
    BudgetService.setBudgetSettings({
      config_name: 'glm-pro',
      period: 'monthly',
      token_limit: 1000,
      alert_threshold: 0.8,
      is_enabled: true
    });

    // 模拟使用量达到 81%
    BudgetService.checkBudget('glm-pro', 810);

    expect(notifications.length).toBeGreaterThan(0);
    expect(notifications[0].type).toBe('budget_alert');
  });
});
```

- [ ] **Step 2: 运行测试验证失败**

Run: `cd web/server && npm test -- services/budget.test.js`

Expected: FAIL - 文件不存在

- [ ] **Step 3: 实现预算服务**

创建 `web/server/src/services/budget.js`：
```javascript
const { getDB, log } = require('../db/sqlite');
const { startOfDay, startOfWeek, startOfMonth, endOfDay, endOfWeek, endOfMonth } = require('date-fns');

let notificationCallback = null;

/**
 * 设置通知回调函数
 * @param {function} callback - 通知回调
 */
function setNotificationCallback(callback) {
  notificationCallback = callback;
}

/**
 * 发送通知
 * @param {object} data - 通知数据
 */
function sendNotification(data) {
  if (notificationCallback) {
    notificationCallback(data);
  }
}

/**
 * 设置预算配置
 * @param {object} settings - 预算设置
 * @returns {object} 结果对象
 */
function setBudgetSettings(settings) {
  const db = getDB();

  // 验证必需字段
  if (!settings.config_name || !settings.period) {
    return {
      success: false,
      error: 'Missing required fields: config_name, period'
    };
  }

  // 验证周期类型
  const validPeriods = ['daily', 'weekly', 'monthly'];
  if (!validPeriods.includes(settings.period)) {
    return {
      success: false,
      error: `Invalid period. Must be one of: ${validPeriods.join(', ')}`
    };
  }

  // 验证阈值
  if (settings.alert_threshold !== undefined &&
      (settings.alert_threshold < 0 || settings.alert_threshold > 1)) {
    return {
      success: false,
      error: 'alert_threshold must be between 0 and 1'
    };
  }

  try {
    db.prepare(`
      INSERT INTO budget_settings (config_name, period, token_limit, cost_limit, alert_threshold, is_enabled)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(config_name) DO UPDATE SET
        period = excluded.period,
        token_limit = excluded.token_limit,
        cost_limit = excluded.cost_limit,
        alert_threshold = excluded.alert_threshold,
        is_enabled = excluded.is_enabled,
        updated_at = CURRENT_TIMESTAMP
    `).run(
      settings.config_name,
      settings.period,
      settings.token_limit || null,
      settings.cost_limit || null,
      settings.alert_threshold ?? 0.8,
      settings.is_enabled ?? true
    );

    log('INFO', 'Budget settings updated', { config_name: settings.config_name });

    return { success: true };
  } catch (err) {
    log('ERROR', 'Failed to set budget settings', { error: err.message });
    return {
      success: false,
      error: err.message
    };
  }
}

/**
 * 获取预算设置
 * @param {string} configName - 配置名称
 * @returns {object|null} 预算设置
 */
function getBudgetSettings(configName) {
  const db = getDB();

  const settings = db.prepare(`
    SELECT * FROM budget_settings WHERE config_name = ?
  `).get(configName);

  return settings;
}

/**
 * 获取所有预算设置
 * @returns {array} 预算设置列表
 */
function getAllBudgetSettings() {
  const db = getDB();

  const settings = db.prepare(`
    SELECT * FROM budget_settings WHERE is_enabled = 1
  `).all();

  return settings;
}

/**
 * 获取预算状态
 * @param {string} configName - 配置名称
 * @returns {object} 预算状态
 */
function getBudgetStatus(configName) {
  const db = getDB();
  const budget = getBudgetSettings(configName);

  if (!budget || !budget.is_enabled) {
    return {
      config_name: configName,
      enabled: false
    };
  }

  const currentUsage = getCurrentUsage(configName, budget.period);

  const status = {
    config_name: configName,
    enabled: true,
    period: budget.period,
    limit: budget.token_limit,
    cost_limit: budget.cost_limit,
    used: currentUsage.tokens,
    cost: currentUsage.cost,
    percentage: budget.token_limit ? (currentUsage.tokens / budget.token_limit * 100) : 0,
    threshold: budget.alert_threshold,
    status: determineStatus(budget.token_limit, currentUsage.tokens, budget.alert_threshold)
  };

  return status;
}

/**
 * 获取当前周期使用量
 * @param {string} configName - 配置名称
 * @param {string} period - 周期类型
 * @returns {object} 使用量数据
 */
function getCurrentUsage(configName, period) {
  const db = getDB();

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
    default:
      startDate = startOfDay(now);
  }

  const usage = db.prepare(`
    SELECT
      COALESCE(SUM(total_tokens), 0) as tokens,
      COALESCE(SUM(estimated_cost), 0) as cost
    FROM token_usage
    WHERE config_name = ? AND timestamp >= ?
  `).get(configName, startDate.toISOString());

  return {
    tokens: usage.tokens,
    cost: usage.cost
  };
}

/**
 * 确定状态
 * @param {number} limit - 限制
 * @param {number} used - 已使用
 * @param {number} threshold - 阈值
 * @returns {string} 状态
 */
function determineStatus(limit, used, threshold) {
  if (!limit) return 'no_limit';
  if (used >= limit) return 'exceeded';
  if (used >= limit * threshold) return 'warning';
  return 'ok';
}

/**
 * 检查预算
 * @param {string} configName - 配置名称
 * @param {number} tokens - 当前 token 数（可选）
 */
function checkBudget(configName, tokens = null) {
  const budget = getBudgetSettings(configName);

  if (!budget || !budget.is_enabled) {
    return;
  }

  let currentUsage;
  if (tokens !== null) {
    // 使用提供的 token 数
    const usage = getCurrentUsage(configName, budget.period);
    currentUsage = { tokens, cost: usage.cost };
  } else {
    currentUsage = getCurrentUsage(configName, budget.period);
  }

  // 检查是否超过阈值
  if (budget.token_limit && currentUsage.tokens >= budget.token_limit * budget.alert_threshold) {
    const percentage = (currentUsage.tokens / budget.token_limit * 100).toFixed(1);

    sendNotification({
      type: 'budget_alert',
      config_name: configName,
      usage: currentUsage.tokens,
      limit: budget.token_limit,
      percentage,
      status: currentUsage.tokens >= budget.token_limit ? 'exceeded' : 'warning'
    });

    log('WARN', 'Budget threshold exceeded', {
      config_name: configName,
      usage: currentUsage.tokens,
      limit: budget.token_limit,
      percentage
    });
  }
}

/**
 * 删除预算设置
 * @param {string} configName - 配置名称
 * @returns {object} 结果对象
 */
function deleteBudgetSettings(configName) {
  const db = getDB();

  try {
    db.prepare('DELETE FROM budget_settings WHERE config_name = ?').run(configName);
    log('INFO', 'Budget settings deleted', { config_name: configName });
    return { success: true };
  } catch (err) {
    log('ERROR', 'Failed to delete budget settings', { error: err.message });
    return {
      success: false,
      error: err.message
    };
  }
}

module.exports = {
  setNotificationCallback,
  setBudgetSettings,
  getBudgetSettings,
  getAllBudgetSettings,
  getBudgetStatus,
  checkBudget,
  deleteBudgetSettings
};
```

- [ ] **Step 4: 运行测试验证通过**

Run: `cd web/server && npm test -- services/budget.test.js`

Expected: PASS - 所有测试通过

- [ ] **Step 5: 提交**

```bash
git add web/server/src/services/budget.js web/server/services/budget.test.js
git commit -m "feat: add budget monitoring service"
```

---

## 阶段 4：API 路由

### Task 7: 创建统计 API 路由

**Files:**
- Create: `web/server/src/routes/stats.js`

- [ ] **Step 1: 编写失败测试**

创建 `web/server/tests/stats-api.test.js`：
```javascript
const request = require('supertest');
const app = require('../src/index');
const { initDB, closeDB } = require('../src/db/sqlite');
const path = require('path');
const fs = require('fs');

describe('Stats API', () => {
  const testDbPath = path.join(__dirname, 'test-stats.db');

  beforeAll(() => {
    initDB(testDbPath);
  });

  afterAll(() => {
    closeDB();
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
  });

  test('POST /api/stats/record should record token usage', async () => {
    const response = await request(app)
      .post('/api/stats/record')
      .send({
        workspace_id: 'test-workspace',
        config_name: 'glm-pro',
        model_name: 'glm-4.7',
        input_tokens: 1000,
        output_tokens: 500,
        total_tokens: 1500,
        estimated_cost: 0.015,
        event_type: 'session_end'
      });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.id).toBeDefined();
  });

  test('POST /api/stats/record should reject invalid data', async () => {
    const response = await request(app)
      .post('/api/stats/record')
      .send({
        config_name: 'glm-pro'
        // 缺少必需字段
      });

    expect(response.status).toBe(400);
    expect(response.body.error).toBeDefined();
  });

  test('GET /api/stats/summary should return summary data', async () => {
    const response = await request(app)
      .get('/api/stats/summary?period=daily&days=30');

    expect(response.status).toBe(200);
    expect(response.body.summary).toBeDefined();
    expect(response.body.total).toBeDefined();
  });
});
```

- [ ] **Step 2: 运行测试验证失败**

Run: `cd web/server && npm test -- tests/stats-api.test.js`

Expected: FAIL - 路由不存在

- [ ] **Step 3: 实现统计 API 路由**

创建 `web/server/src/routes/stats.js`：
```javascript
const express = require('express');
const StatsService = require('../services/stats');
const BudgetService = require('../services/budget');

const router = express.Router();

/**
 * POST /api/stats/record
 * 记录 token 使用数据
 */
router.post('/record', (req, res) => {
  const result = StatsService.recordTokenUsage(req.body);

  if (!result.success) {
    return res.status(400).json({
      error: result.error,
      code: 'INVALID_DATA'
    });
  }

  // 检查预算
  if (req.body.config_name) {
    BudgetService.checkBudget(req.body.config_name);
  }

  res.json(result);
});

/**
 * GET /api/stats/summary
 * 获取汇总数据
 * Query: period=daily|weekly|monthly, days=30
 */
router.get('/summary', (req, res) => {
  const { period = 'daily', days = 30 } = req.query;

  try {
    const summary = StatsService.getSummary({
      period,
      days: parseInt(days) || 30
    });

    res.json(summary);
  } catch (err) {
    res.status(500).json({
      error: 'Failed to get summary',
      code: 'SUMMARY_ERROR',
      details: err.message
    });
  }
});

/**
 * GET /api/stats/by-config
 * 按配置获取汇总
 * Query: startDate, endDate, configName
 */
router.get('/by-config', (req, res) => {
  const { startDate, endDate, configName } = req.query;

  if (!configName) {
    return res.status(400).json({
      error: 'configName is required',
      code: 'MISSING_CONFIG_NAME'
    });
  }

  try {
    const summary = StatsService.getSummaryByConfig(configName, {
      startDate,
      endDate
    });

    res.json(summary);
  } catch (err) {
    res.status(500).json({
      error: 'Failed to get config summary',
      code: 'CONFIG_SUMMARY_ERROR',
      details: err.message
    });
  }
});

/**
 * GET /api/stats/trend
 * 获取趋势数据
 * Query: granularity=daily|weekly|monthly, days=30
 */
router.get('/trend', (req, res) => {
  const { granularity = 'daily', days = 30 } = req.query;

  try {
    const trend = StatsService.getTrend({
      granularity,
      days: parseInt(days) || 30
    });

    res.json(trend);
  } catch (err) {
    res.status(500).json({
      error: 'Failed to get trend data',
      code: 'TREND_ERROR',
      details: err.message
    });
  }
});

/**
 * GET /api/stats/records
 * 获取原始记录
 * Query: limit=100, offset=0, sessionId, workspaceId
 */
router.get('/records', (req, res) => {
  const { limit, offset, sessionId, workspaceId } = req.query;

  try {
    const records = StatsService.getRecords({
      limit: parseInt(limit) || 100,
      offset: parseInt(offset) || 0,
      sessionId,
      workspaceId
    });

    res.json(records);
  } catch (err) {
    res.status(500).json({
      error: 'Failed to get records',
      code: 'RECORDS_ERROR',
      details: err.message
    });
  }
});

module.exports = router;
```

- [ ] **Step 4: 在 index.js 中注册路由**

修改 `web/server/src/index.js`，在 API 路由部分添加：
```javascript
// API 路由
app.use('/api', require('./routes/config'));
app.use('/api', require('./routes/workspace'));
app.use('/api', require('./routes/notification'));
app.use('/api', require('./routes/stats'));  // 新增
app.use('/api', require('./routes/budget')); // 新增
```

- [ ] **Step 5: 运行测试验证通过**

Run: `cd web/server && npm test -- tests/stats-api.test.js`

Expected: PASS - 所有测试通过

- [ ] **Step 6: 提交**

```bash
git add web/server/src/routes/stats.js web/server/src/index.js web/server/tests/stats-api.test.js
git commit -m "feat: add stats API routes"
```

---

### Task 8: 创建预算管理 API 路由

**Files:**
- Create: `web/server/src/routes/budget.js`

- [ ] **Step 1: 编写失败测试**

创建 `web/server/tests/budget-api.test.js`：
```javascript
const request = require('supertest');
const app = require('../src/index');
const { initDB, closeDB } = require('../src/db/sqlite');
const path = require('path');
const fs = require('fs');

describe('Budget API', () => {
  const testDbPath = path.join(__dirname, 'test-stats.db');

  beforeAll(() => {
    initDB(testDbPath);
  });

  afterAll(() => {
    closeDB();
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
  });

  test('POST /api/budget/settings should set budget', async () => {
    const response = await request(app)
      .post('/api/budget/settings')
      .send({
        config_name: 'glm-pro',
        period: 'monthly',
        token_limit: 1000000,
        cost_limit: 10.0,
        alert_threshold: 0.8,
        is_enabled: true
      });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
  });

  test('GET /api/budget/settings should return all settings', async () => {
    const response = await request(app)
      .get('/api/budget/settings');

    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
  });

  test('GET /api/budget/status should return budget status', async () => {
    const response = await request(app)
      .get('/api/budget/status?configName=glm-pro');

    expect(response.status).toBe(200);
    expect(response.body.config_name).toBe('glm-pro');
  });
});
```

- [ ] **Step 2: 运行测试验证失败**

Run: `cd web/server && npm test -- tests/budget-api.test.js`

Expected: FAIL - 路由不存在

- [ ] **Step 3: 实现预算管理 API 路由**

创建 `web/server/src/routes/budget.js`：
```javascript
const express = require('express');
const BudgetService = require('../services/budget');
const { initWebSocket, broadcast } = require('../utils/websocket');

const router = express.Router();

// 初始化 WebSocket 通知回调
BudgetService.setNotificationCallback((data) => {
  broadcast(data);
});

/**
 * GET /api/budget/settings
 * 获取所有预算设置
 */
router.get('/settings', (req, res) => {
  try {
    const settings = BudgetService.getAllBudgetSettings();
    res.json(settings);
  } catch (err) {
    res.status(500).json({
      error: 'Failed to get budget settings',
      code: 'BUDGET_SETTINGS_ERROR',
      details: err.message
    });
  }
});

/**
 * POST /api/budget/settings
 * 设置预算
 */
router.post('/settings', (req, res) => {
  const result = BudgetService.setBudgetSettings(req.body);

  if (!result.success) {
    return res.status(400).json({
      error: result.error,
      code: 'INVALID_BUDGET_SETTINGS'
    });
  }

  // 广播预算设置更新
  broadcast({
    type: 'budget_settings_updated',
    config_name: req.body.config_name
  });

  res.json(result);
});

/**
 * DELETE /api/budget/settings/:configName
 * 删除预算设置
 */
router.delete('/settings/:configName', (req, res) => {
  const { configName } = req.params;

  const result = BudgetService.deleteBudgetSettings(configName);

  if (!result.success) {
    return res.status(500).json({
      error: result.error,
      code: 'DELETE_BUDGET_ERROR'
    });
  }

  res.json(result);
});

/**
 * GET /api/budget/status
 * 获取预算状态
 * Query: configName
 */
router.get('/status', (req, res) => {
  const { configName } = req.query;

  if (!configName) {
    return res.status(400).json({
      error: 'configName is required',
      code: 'MISSING_CONFIG_NAME'
    });
  }

  try {
    const status = BudgetService.getBudgetStatus(configName);
    res.json(status);
  } catch (err) {
    res.status(500).json({
      error: 'Failed to get budget status',
      code: 'BUDGET_STATUS_ERROR',
      details: err.message
    });
  }
});

module.exports = router;
```

- [ ] **Step 4: 修改 index.js 确保数据库初始化**

修改 `web/server/src/index.js`，在文件开头添加数据库初始化：
```javascript
const express = require('express');
const path = require('path');
const cors = require('cors');
const errorHandler = require('./middleware/errorHandler');
const { initWebSocket, broadcast } = require('./utils/websocket');
const { initDB } = require('./db/sqlite');  // 新增

const app = express();
const PORT = process.env.PORT || 3000;

// 初始化数据库
initDB();  // 新增

// ... 其余代码保持不变
```

- [ ] **Step 5: 运行测试验证通过**

Run: `cd web/server && npm test -- tests/budget-api.test.js`

Expected: PASS - 所有测试通过

- [ ] **Step 6: 提交**

```bash
git add web/server/src/routes/budget.js web/server/src/index.js web/server/tests/budget-api.test.js
git commit -m "feat: add budget management API routes"
```

---

## 阶段 5：Hook 集成

### Task 9: 修改 notify-hook.ps1 添加数据上报

**Files:**
- Modify: `scripts/notify-hook.ps1`

- [ ] **Step 1: 备份原始文件**

Run: `cp scripts/notify-hook.ps1 scripts/notify-hook.ps1.backup`

- [ ] **Step 2: 添加数据上报逻辑**

修改 `scripts/notify-hook.ps1`，在现有代码后添加：
```powershell
param(
    [Parameter(Mandatory=$true)]
    [string]$Event,

    [Parameter(Mandatory=$false)]
    [string]$Workspace = (Get-Location).Path,

    [string]$Message
)

# Notification type default message mapping
$defaultMessages = @{
    'user-prompt-submit' = 'Message sent, waiting for response'
    'tool-use-start'     = 'Tool execution started'
    'tool-use-end'       = 'Tool execution completed'
    'notification'       = 'Notification received'
    'stop'               = 'Task completed'
}

# Build notification data
$notification = @{
    type = $Event
    workspace = $Workspace
    timestamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
    message = if ($Message) { $Message } elseif ($defaultMessages[$Event]) { $defaultMessages[$Event] } else { $Event }
}

# Send to GNC Server
try {
    $jsonBody = $notification | ConvertTo-Json -Compress
    Write-Host "Sending notification: $jsonBody" -ForegroundColor Cyan
    $response = Invoke-RestMethod -Uri 'http://localhost:3000/api/notifications' -Method POST -Body $jsonBody -ContentType 'application/json' -ErrorAction Stop
    Write-Host "Notification sent successfully!" -ForegroundColor Green
} catch {
    # Show error for debugging
    Write-Host "Notification failed: $_" -ForegroundColor Red
    Write-Host "Error details: $($_.Exception.Message)" -ForegroundColor Red
}

# ========== Token 使用数据上报（新增）==========
if ($Event -eq "stop") {
    try {
        # 从环境变量获取通知数据
        if ($env:CLAUDE_NOTIFICATION) {
            $notificationData = $env:CLAUDE_NOTIFICATION | ConvertFrom-Json

            # 获取当前配置名称
            $configFile = "$env:USERPROFILE\.gnc\default"
            if (Test-Path $configFile) {
                $currentConfig = Get-Content $configFile -Raw
                $currentConfig = $currentConfig.Trim()
            } else {
                $currentConfig = "default"
            }

            # 构建 token 使用数据
            $statsPayload = @{
                workspace_id = $Workspace
                config_name = $currentConfig
                model_name = if ($notificationData.model) { $notificationData.model } else { "unknown" }
                session_id = if ($notificationData.id) { $notificationData.id } else { ("session-" + (Get-Date).Ticks) }
                input_tokens = if ($notificationData.usage -and $notificationData.usage.input_tokens) { $notificationData.usage.input_tokens } else { 0 }
                output_tokens = if ($notificationData.usage -and $notificationData.usage.output_tokens) { $notificationData.usage.output_tokens } else { 0 }
                total_tokens = if ($notificationData.usage -and $notificationData.usage.total_tokens) { $notificationData.usage.total_tokens } else { 0 }
                estimated_cost = if ($notificationData.usage -and $notificationData.usage.estimated_cost) { $notificationData.usage.estimated_cost } else { $null }
                event_type = "session_end"
                timestamp = (Get-Date).ToString("o")
            }

            # 发送到统计服务
            $statsJson = $statsPayload | ConvertTo-Json -Compress
            Write-Host "Sending token usage data: $statsJson" -ForegroundColor Cyan

            $statsResponse = Invoke-RestMethod -Uri 'http://localhost:3000/api/stats/record' -Method POST -Body $statsJson -ContentType 'application/json' -ErrorAction Stop

            Write-Host "Token usage data recorded! ID: $($statsResponse.id)" -ForegroundColor Green
        }
    } catch {
        # 统计服务失败不影响通知功能
        Write-Host "Stats recording failed (non-critical): $_" -ForegroundColor Yellow
    }
}
```

- [ ] **Step 3: 提交**

```bash
git add scripts/notify-hook.ps1
git commit -m "feat: add token usage data reporting to notify-hook.ps1"
```

---

## 阶段 6：前端开发

### Task 10: 创建统计 API 客户端

**Files:**
- Create: `web/client/src/api/stats.js`

- [ ] **Step 1: 创建 API 客户端**

创建 `web/client/src/api/stats.js`：
```javascript
const API_BASE = 'http://localhost:3000/api';

/**
 * 记录 token 使用数据
 */
export async function recordTokenUsage(data) {
  const response = await fetch(`${API_BASE}/stats/record`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  return response.json();
}

/**
 * 获取汇总数据
 */
export async function getStatsSummary(options = {}) {
  const params = new URLSearchParams(options);
  const response = await fetch(`${API_BASE}/stats/summary?${params}`);
  return response.json();
}

/**
 * 按配置获取汇总
 */
export async function getConfigSummary(configName, options = {}) {
  const params = new URLSearchParams(options);
  const response = await fetch(`${API_BASE}/stats/by-config/${configName}?${params}`);
  return response.json();
}

/**
 * 获取趋势数据
 */
export async function getTrend(options = {}) {
  const params = new URLSearchParams(options);
  const response = await fetch(`${API_BASE}/stats/trend?${params}`);
  return response.json();
}

/**
 * 获取原始记录
 */
export async function getRecords(options = {}) {
  const params = new URLSearchParams(options);
  const response = await fetch(`${API_BASE}/stats/records?${params}`);
  return response.json();
}

/**
 * 获取预算设置
 */
export async function getBudgetSettings() {
  const response = await fetch(`${API_BASE}/budget/settings`);
  return response.json();
}

/**
 * 设置预算
 */
export async function setBudgetSettings(data) {
  const response = await fetch(`${API_BASE}/budget/settings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  return response.json();
}

/**
 * 删除预算设置
 */
export async function deleteBudgetSettings(configName) {
  const response = await fetch(`${API_BASE}/budget/settings/${configName}`, {
    method: 'DELETE'
  });
  return response.json();
}

/**
 * 获取预算状态
 */
export async function getBudgetStatus(configName) {
  const params = new URLSearchParams({ configName });
  const response = await fetch(`${API_BASE}/budget/status?${params}`);
  return response.json();
}
```

- [ ] **Step 2: 提交**

```bash
git add web/client/src/api/stats.js
git commit -m "feat: add stats API client"
```

---

### Task 11: 创建统计数据管理 Composable

**Files:**
- Create: `web/client/src/composables/useStats.js`

- [ ] **Step 1: 创建 useStats composable**

创建 `web/client/src/composables/useStats.js`：
```javascript
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useWebSocket } from './useWebSocket';
import {
  getStatsSummary,
  getConfigSummary,
  getTrend,
  getRecords,
  getBudgetSettings,
  getBudgetStatus
} from '@/api/stats';

export function useStats() {
  const { data: wsData, isConnected } = useWebSocket();
  const summary = ref(null);
  const trend = ref([]);
  const records = ref([]);
  const budgetSettings = ref([]);
  const budgetStatus = ref({});
  const loading = ref(false);
  const error = ref('');

  // 选中的配置
  const selectedConfig = ref('');
  const selectedPeriod = ref('daily');
  const selectedDays = ref(30);

  // 计算属性：总量统计
  const totalStats = computed(() => {
    if (!summary.value?.total) return null;
    return summary.value.total;
  });

  // 计算属性：配置列表
  const configList = computed(() => {
    if (!summary.value?.summary) return [];
    const configs = new Set();
    summary.value.summary.forEach(s => configs.add(s.config_name));
    return Array.from(configs);
  });

  // 加载汇总数据
  async function loadSummary() {
    try {
      loading.value = true;
      error.value = '';
      summary.value = await getStatsSummary({
        period: selectedPeriod.value,
        days: selectedDays.value
      });
    } catch (e) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  // 加载趋势数据
  async function loadTrend() {
    try {
      trend.value = await getTrend({
        granularity: selectedPeriod.value,
        days: selectedDays.value
      });
    } catch (e) {
      console.error('Failed to load trend:', e);
    }
  }

  // 加载记录
  async function loadRecords(options = {}) {
    try {
      records.value = await getRecords(options);
    } catch (e) {
      console.error('Failed to load records:', e);
    }
  }

  // 加载预算设置
  async function loadBudgetSettings() {
    try {
      budgetSettings.value = await getBudgetSettings();
    } catch (e) {
      console.error('Failed to load budget settings:', e);
    }
  }

  // 加载预算状态
  async function loadBudgetStatus(configName) {
    if (!configName) return;
    try {
      budgetStatus.value[configName] = await getBudgetStatus(configName);
    } catch (e) {
      console.error('Failed to load budget status:', e);
    }
  }

  // WebSocket 消息处理
  function handleWebSocketMessage(data) {
    if (data.type === 'stats:update' || data.type === 'budget_alert') {
      // 重新加载数据
      loadSummary();
      loadTrend();
      loadBudgetStatus(selectedConfig.value);
    }
  }

  // 设置配置筛选
  function setConfig(config) {
    selectedConfig.value = config;
    loadBudgetStatus(config);
  }

  // 设置时间范围
  function setPeriod(period) {
    selectedPeriod.value = period;
    loadSummary();
    loadTrend();
  }

  // 设置天数
  function setDays(days) {
    selectedDays.value = days;
    loadSummary();
    loadTrend();
  }

  // 刷新所有数据
  function refresh() {
    loadSummary();
    loadTrend();
    loadRecords();
    loadBudgetSettings();
    if (selectedConfig.value) {
      loadBudgetStatus(selectedConfig.value);
    }
  }

  // 初始化
  onMounted(() => {
    loadSummary();
    loadTrend();
    loadBudgetSettings();
  });

  return {
    // 状态
    summary,
    trend,
    records,
    budgetSettings,
    budgetStatus,
    loading,
    error,
    selectedConfig,
    selectedPeriod,
    selectedDays,

    // 计算属性
    totalStats,
    configList,

    // 方法
    loadSummary,
    loadTrend,
    loadRecords,
    loadBudgetSettings,
    loadBudgetStatus,
    setConfig,
    setPeriod,
    setDays,
    refresh,
    isConnected
  };
}
```

- [ ] **Step 2: 提交**

```bash
git add web/client/src/composables/useStats.js
git commit -m "feat: add useStats composable for stats data management"
```

---

### Task 12: 创建统计页面

**Files:**
- Create: `web/client/src/views/UsageStats.vue`

- [ ] **Step 1: 创建统计页面**

创建 `web/client/src/views/UsageStats.vue`：
```vue
<template>
  <div class="relative min-h-screen pb-20">
    <!-- 页面头部 -->
    <header class="relative z-10 mb-8">
      <div class="max-w-7xl mx-auto px-6">
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
          <!-- 标题区域 -->
          <div class="flex items-center gap-4">
            <div class="relative">
              <div class="absolute -inset-2 bg-purple-500/20 rounded-lg blur-md"></div>
              <div class="relative w-12 h-12 flex items-center justify-center bg-[#0d1525] border border-purple-500/40 rounded-lg">
                <span class="text-purple-400 text-2xl">📊</span>
              </div>
            </div>
            <div>
              <h1 class="text-3xl font-bold text-white font-mono tracking-tight">
                TOKEN_STATS
              </h1>
              <div class="flex items-center gap-2 mt-1">
                <span class="w-1.5 h-1.5 bg-purple-400 animate-pulse"></span>
                <span class="text-xs text-purple-400/60 font-mono">USAGE ANALYTICS</span>
              </div>
            </div>
          </div>

          <!-- 时间范围选择器 -->
          <div class="flex items-center gap-3">
            <select
              v-model="selectedPeriod"
              @change="handlePeriodChange"
              class="px-4 py-2 text-sm font-mono bg-[#0d1525] border border-purple-500/30 rounded text-purple-400 focus:outline-none focus:border-purple-500"
            >
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
            <select
              v-model="selectedDays"
              @change="handleDaysChange"
              class="px-4 py-2 text-sm font-mono bg-[#0d1525] border border-purple-500/30 rounded text-purple-400 focus:outline-none focus:border-purple-500"
            >
              <option value="7">7 Days</option>
              <option value="30">30 Days</option>
              <option value="90">90 Days</option>
            </select>
            <button
              @click="refresh"
              class="px-4 py-2 text-sm font-mono rounded bg-purple-500/10 text-purple-400 border border-purple-500/30 hover:bg-purple-500/20 transition-all"
            >
              Refresh
            </button>
          </div>
        </div>
      </div>
    </header>

    <!-- 主内容区 -->
    <main class="relative z-10 max-w-7xl mx-auto px-6">
      <!-- 加载状态 -->
      <div v-if="loading" class="flex flex-col items-center justify-center py-20">
        <div class="relative">
          <div class="w-16 h-16 border-4 border-purple-500/20 rounded-full animate-spin"></div>
          <div class="absolute top-0 left-0 w-16 h-16 border-4 border-purple-500 rounded-full animate-spin border-t-transparent"></div>
        </div>
        <p class="mt-6 text-purple-400/60 font-mono text-sm">LOADING STATISTICS...</p>
      </div>

      <!-- 错误状态 -->
      <div v-else-if="error" class="text-center py-12">
        <div class="text-6xl mb-4">⚠</div>
        <p class="text-red-400 font-mono">{{ error }}</p>
      </div>

      <!-- 统计内容 -->
      <div v-else class="space-y-8">
        <!-- 摘要卡片 -->
        <StatsSummaryCards
          :total-stats="totalStats"
          :budget-status="budgetStatus"
          :selected-config="selectedConfig"
          @config-change="handleConfigChange"
        />

        <!-- 图表区域 -->
        <StatsCharts
          :trend="trend"
          :summary="summary?.summary || []"
          :config-list="configList"
          :selected-config="selectedConfig"
        />

        <!-- 数据表格 -->
        <StatsTables
          :records="records"
          :summary="summary?.summary || []"
          @load-more="loadMoreRecords"
        />
      </div>
    </main>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { useStats } from '@/composables/useStats';
import StatsSummaryCards from '@/components/stats/StatsSummaryCards.vue';
import StatsCharts from '@/components/stats/StatsCharts.vue';
import StatsTables from '@/components/stats/StatsTables.vue';

const {
  summary,
  trend,
  records,
  budgetStatus,
  loading,
  error,
  selectedConfig,
  selectedPeriod,
  selectedDays,
  totalStats,
  configList,
  loadSummary,
  loadTrend,
  loadRecords,
  loadBudgetStatus,
  setConfig,
  setPeriod,
  setDays,
  refresh
} = useStats();

function handlePeriodChange() {
  setPeriod(selectedPeriod.value);
}

function handleDaysChange() {
  setDays(selectedDays.value);
}

function handleConfigChange(config) {
  setConfig(config);
}

function loadMoreRecords() {
  loadRecords({ limit: 100, offset: records.value.length });
}
</script>
```

- [ ] **Step 2: 提交**

```bash
git add web/client/src/views/UsageStats.vue
git commit -m "feat: add UsageStats view page"
```

---

### Task 13: 创建摘要卡片组件

**Files:**
- Create: `web/client/src/components/stats/StatsSummaryCards.vue`

- [ ] **Step 1: 创建摘要卡片组件**

创建 `web/client/src/components/stats/StatsSummaryCards.vue`：
```vue
<template>
  <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
    <!-- 总用量卡片 -->
    <div class="relative group">
      <div class="absolute -inset-0.5 bg-gradient-to-r from-cyan-500 to-blue-500 rounded-xl opacity-20 group-hover:opacity-40 transition-opacity"></div>
      <div class="relative bg-[#0d1525] border border-cyan-500/30 rounded-xl p-6">
        <div class="flex items-center justify-between mb-4">
          <span class="text-cyan-400 font-mono text-sm">TOTAL TOKENS</span>
          <span class="text-2xl">📈</span>
        </div>
        <div class="text-3xl font-bold text-white font-mono">
          {{ formatNumber(totalStats?.total_tokens || 0) }}
        </div>
        <div class="mt-2 text-sm text-cyan-400/60 font-mono">
          {{ totalStats?.sessions || 0 }} sessions
        </div>
      </div>
    </div>

    <!-- 费用卡片 -->
    <div class="relative group">
      <div class="absolute -inset-0.5 bg-gradient-to-r from-purple-500 to-pink-500 rounded-xl opacity-20 group-hover:opacity-40 transition-opacity"></div>
      <div class="relative bg-[#0d1525] border border-purple-500/30 rounded-xl p-6">
        <div class="flex items-center justify-between mb-4">
          <span class="text-purple-400 font-mono text-sm">ESTIMATED COST</span>
          <span class="text-2xl">💰</span>
        </div>
        <div class="text-3xl font-bold text-white font-mono">
          ${{ (totalStats?.total_cost || 0).toFixed(3) }}
        </div>
        <div class="mt-2 text-sm text-purple-400/60 font-mono">
          Based on token usage
        </div>
      </div>
    </div>

    <!-- 预算进度卡片 -->
    <div class="relative group">
      <div
        :class="[
          'absolute -inset-0.5 rounded-xl opacity-20 group-hover:opacity-40 transition-opacity',
          budgetColorClass
        ]"
        :style="{ background: budgetGradient }"
      ></div>
      <div class="relative bg-[#0d1525] border rounded-xl p-6" :class="budgetBorderClass">
        <div class="flex items-center justify-between mb-4">
          <span class="font-mono text-sm" :class="budgetTextColor">{{ budgetTitle }}</span>
          <button
            @click="$emit('open-budget-modal')"
            class="text-sm font-mono bg-white/5 hover:bg-white/10 rounded px-2 py-1 transition-colors"
          >
            ⚙️
          </button>
        </div>

        <div v-if="currentBudget" class="space-y-3">
          <div class="text-2xl font-bold text-white font-mono">
            {{ budgetPercentage }}%
          </div>
          <div class="w-full bg-gray-800 rounded-full h-2">
            <div
              class="h-2 rounded-full transition-all duration-500"
              :class="budgetBarClass"
              :style="{ width: `${Math.min(budgetPercentage, 100)}%` }"
            ></div>
          </div>
          <div class="flex justify-between text-xs font-mono" :class="budgetTextColor">
            <span>{{ formatNumber(currentBudget.used) }} / {{ formatNumber(currentBudget.limit) }}</span>
            <span>{{ formatNumber(currentBudget.limit - currentBudget.used) }} remaining</span>
          </div>
        </div>

        <div v-else class="text-center">
          <p class="text-gray-500 font-mono text-sm">No budget set</p>
          <button
            @click="$emit('set-budget')"
            class="mt-2 text-sm text-cyan-400 hover:text-cyan-300 font-mono"
          >
            Set Budget
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  totalStats: {
    type: Object,
    default: null
  },
  budgetStatus: {
    type: Object,
    default: () => ({})
  },
  selectedConfig: {
    type: String,
    default: ''
  }
});

defineEmits(['config-change', 'open-budget-modal', 'set-budget']);

const currentBudget = computed(() => {
  if (!props.selectedConfig || !props.budgetStatus[props.selectedConfig]) return null;
  const status = props.budgetStatus[props.selectedConfig];
  if (!status.enabled) return null;
  return status;
});

const budgetPercentage = computed(() => {
  if (!currentBudget.value || !currentBudget.value.limit) return 0;
  return Math.round((currentBudget.value.used / currentBudget.value.limit) * 100);
});

const budgetStatusType = computed(() => {
  if (!currentBudget.value) return 'none';
  return currentBudget.value.status || 'ok';
});

const budgetColorClass = computed(() => {
  const type = budgetStatusType.value;
  return {
    'from-green-500 to-emerald-500': type === 'ok',
    'from-yellow-500 to-orange-500': type === 'warning',
    'from-red-500 to-rose-500': type === 'exceeded'
  };
});

const budgetBorderClass = computed(() => {
  const type = budgetStatusType.value;
  return {
    'border-green-500/30': type === 'ok',
    'border-yellow-500/30': type === 'warning',
    'border-red-500/30': type === 'exceeded',
    'border-gray-700': type === 'none'
  };
});

const budgetTextColor = computed(() => {
  const type = budgetStatusType.value;
  return {
    'text-green-400': type === 'ok',
    'text-yellow-400': type === 'warning',
    'text-red-400': type === 'exceeded',
    'text-gray-400': type === 'none'
  };
});

const budgetBarClass = computed(() => {
  const type = budgetStatusType.value;
  return {
    'bg-green-500': type === 'ok',
    'bg-yellow-500': type === 'warning',
    'bg-red-500': type === 'exceeded',
    'bg-gray-600': type === 'none'
  };
});

const budgetGradient = computed(() => {
  const type = budgetStatusType.value;
  return {
    'linear-gradient(to right, #10b981, #059669)': type === 'ok',
    'linear-gradient(to right, #f59e0b, #ea580c)': type === 'warning',
    'linear-gradient(to right, #ef4444, #f43f5e)': type === 'exceeded'
  };
});

const budgetTitle = computed(() => {
  const type = budgetStatusType.value;
  return {
    'BUDGET STATUS: OK': type === 'ok',
    'BUDGET STATUS: WARNING': type === 'warning',
    'BUDGET STATUS: EXCEEDED': type === 'exceeded',
    'BUDGET STATUS': type === 'none'
  };
});

function formatNumber(num) {
  if (!num) return '0';
  if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
  if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
  return num.toString();
}
</script>
```

- [ ] **Step 2: 提交**

```bash
git add web/client/src/components/stats/StatsSummaryCards.vue
git commit -m "feat: add StatsSummaryCards component"
```

---

### Task 14: 创建图表组件

**Files:**
- Create: `web/client/src/components/stats/StatsCharts.vue`

- [ ] **Step 1: 创建图表组件**

创建 `web/client/src/components/stats/StatsCharts.vue`：
```vue
<template>
  <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
    <!-- 趋势图 -->
    <div class="col-span-1 lg:col-span-2">
      <div class="relative bg-[#0d1525] border border-[#00f0ff]/30 rounded-xl p-6">
        <div class="flex items-center justify-between mb-6">
          <h3 class="text-lg font-bold text-white font-mono">USAGE TREND</h3>
          <select
            v-model="chartType"
            @change="updateCharts"
            class="px-3 py-1 text-sm font-mono bg-[#0a0e27] border border-[#00f0ff]/30 rounded text-[#00f0ff]"
          >
            <option value="line">Line Chart</option>
            <option value="bar">Bar Chart</option>
          </select>
        </div>
        <div ref="trendChartRef" class="h-80"></div>
      </div>
    </div>

    <!-- 配置对比图 -->
    <div>
      <div class="relative bg-[#0d1525] border border-purple-500/30 rounded-xl p-6">
        <h3 class="text-lg font-bold text-white font-mono mb-6">BY CONFIG</h3>
        <div ref="configChartRef" class="h-64"></div>
      </div>
    </div>

    <!-- 会话分布图 -->
    <div>
      <div class="relative bg-[#0d1525] border border-green-500/30 rounded-xl p-6">
        <h3 class="text-lg font-bold text-white font-mono mb-6">SESSIONS</h3>
        <div ref="sessionChartRef" class="h-64"></div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, watch, onMounted, nextTick } from 'vue';
import * as echarts from 'echarts';

const props = defineProps({
  trend: {
    type: Array,
    default: () => []
  },
  summary: {
    type: Array,
    default: () => []
  },
  selectedConfig: {
    type: String,
    default: ''
  }
});

const trendChartRef = ref(null);
const configChartRef = ref(null);
const sessionChartRef = ref(null);
const chartType = ref('line');

let trendChart = null;
let configChart = null;
let sessionChart = null;

const chartTheme = {
  backgroundColor: 'transparent',
  textStyle: {
    fontFamily: 'monospace',
    color: '#9ca3af'
  },
  grid: {
    left: '3%',
    right: '4%',
    bottom: '3%',
    containLabel: true
  },
  xAxis: {
    type: 'category',
    boundaryGap: false,
    axisLine: { lineStyle: { color: '#374151' } },
    axisLabel: { color: '#9ca3af' }
  },
  yAxis: {
    type: 'value',
    axisLine: { lineStyle: { color: '#374151' } },
    axisLabel: { color: '#9ca3af' },
    splitLine: { lineStyle: { color: '#1f2937' } }
  },
  tooltip: {
    trigger: 'axis',
    backgroundColor: '#0d1525',
    borderColor: '#00f0ff',
    textStyle: { color: '#fff' }
  },
  legend: {
    textStyle: { color: '#9ca3af' }
  }
};

function initTrendChart() {
  if (!trendChartRef.value) return;

  trendChart = echarts.init(trendChartRef.value);
  updateTrendChart();
}

function updateTrendChart() {
  if (!trendChart) return;

  const option = {
    ...chartTheme,
    xAxis: {
      ...chartTheme.xAxis,
      data: props.trend.map(t => t.period).reverse()
    },
    series: [{
      name: 'Tokens',
      type: chartType.value,
      data: props.trend.map(t => t.total_tokens).reverse(),
      smooth: true,
      lineStyle: { color: '#00f0ff', width: 2 },
      areaStyle: {
        color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
          { offset: 0, color: 'rgba(0, 240, 255, 0.3)' },
          { offset: 1, color: 'rgba(0, 240, 255, 0)' }
        ])
      },
      itemStyle: { color: '#00f0ff' }
    }]
  };

  trendChart.setOption(option);
}

function initConfigChart() {
  if (!configChartRef.value) return;

  configChart = echarts.init(configChartRef.value);
  updateConfigChart();
}

function updateConfigChart() {
  if (!configChart) return;

  // 按配置汇总
  const configData = {};
  props.summary.forEach(s => {
    if (!configData[s.config_name]) {
      configData[s.config_name] = 0;
    }
    configData[s.config_name] += s.total_tokens;
  });

  const option = {
    ...chartTheme,
    xAxis: { type: 'value', ...chartTheme.xAxis },
    yAxis: {
      type: 'category',
      data: Object.keys(configData),
      axisLine: { lineStyle: { color: '#374151' } },
      axisLabel: { color: '#9ca3af' }
    },
    series: [{
      type: 'bar',
      data: Object.values(configData),
      itemStyle: {
        color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
          { offset: 0, color: '#8b5cf6' },
          { offset: 1, color: '#d946ef' }
        ])
      }
    }]
  };

  configChart.setOption(option);
}

function initSessionChart() {
  if (!sessionChartRef.value) return;

  sessionChart = echarts.init(sessionChartRef.value);
  updateSessionChart();
}

function updateSessionChart() {
  if (!sessionChart) return;

  // 按日期汇总会话数
  const sessionData = {};
  props.summary.forEach(s => {
    if (!sessionData[s.date]) {
      sessionData[s.date] = 0;
    }
    sessionData[s.date] += s.sessions_count;
  });

  const sortedDates = Object.keys(sessionData).sort();

  const option = {
    ...chartTheme,
    xAxis: {
      ...chartTheme.xAxis,
      data: sortedDates
    },
    series: [{
      type: 'bar',
      data: sortedDates.map(d => sessionData[d]),
      itemStyle: { color: '#22c55e' }
    }]
  };

  sessionChart.setOption(option);
}

function updateCharts() {
  nextTick(() => {
    initTrendChart();
    updateTrendChart();
    initConfigChart();
    updateConfigChart();
    initSessionChart();
    updateSessionChart();
  });
}

watch(() => [props.trend, props.summary, props.selectedConfig], () => {
  updateCharts();
}, { deep: true });

onMounted(() => {
  updateCharts();
  window.addEventListener('resize', () => {
    trendChart?.resize();
    configChart?.resize();
    sessionChart?.resize();
  });
});
</script>
```

- [ ] **Step 2: 提交**

```bash
git add web/client/src/components/stats/StatsCharts.vue
git commit -m "feat: add StatsCharts component with ECharts"
```

---

### Task 15: 创建表格组件

**Files:**
- Create: `web/client/src/components/stats/StatsTables.vue`

- [ ] **Step 1: 创建表格组件**

创建 `web/client/src/components/stats/StatsTables.vue`：
```vue
<template>
  <div class="space-y-6">
    <!-- 每日统计表 -->
    <div class="relative bg-[#0d1525] border border-[#00f0ff]/30 rounded-xl overflow-hidden">
      <div class="p-4 border-b border-[#00f0ff]/20">
        <h3 class="text-lg font-bold text-white font-mono">DAILY STATS</h3>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full">
          <thead class="bg-[#0a0e27]">
            <tr>
              <th class="px-6 py-3 text-left text-xs font-mono text-[#00f0ff] uppercase tracking-wider">Date</th>
              <th class="px-6 py-3 text-left text-xs font-mono text-[#00f0ff] uppercase tracking-wider">Config</th>
              <th class="px-6 py-3 text-right text-xs font-mono text-[#00f0ff] uppercase tracking-wider">Tokens</th>
              <th class="px-6 py-3 text-right text-xs font-mono text-[#00f0ff] uppercase tracking-wider">Cost</th>
              <th class="px-6 py-3 text-right text-xs font-mono text-[#00f0ff] uppercase tracking-wider">Sessions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-[#00f0ff]/10">
            <tr
              v-for="stat in summary.slice(0, 10)"
              :key="`${stat.date}-${stat.config_name}`"
              class="hover:bg-[#00f0ff]/5 transition-colors"
            >
              <td class="px-6 py-4 text-sm font-mono text-gray-300">{{ stat.date }}</td>
              <td class="px-6 py-4 text-sm font-mono text-gray-300">{{ stat.config_name }}</td>
              <td class="px-6 py-4 text-sm font-mono text-right text-[#00f0ff]">
                {{ formatNumber(stat.total_tokens) }}
              </td>
              <td class="px-6 py-4 text-sm font-mono text-right text-purple-400">
                ${{ (stat.estimated_cost || 0).toFixed(4) }}
              </td>
              <td class="px-6 py-4 text-sm font-mono text-right text-green-400">
                {{ stat.sessions_count }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  summary: {
    type: Array,
    default: () => []
  }
});

function formatNumber(num) {
  if (!num) return '0';
  if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
  if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
  return num.toString();
}
</script>
```

- [ ] **Step 2: 提交**

```bash
git add web/client/src/components/stats/StatsTables.vue
git commit -m "feat: add StatsTables component"
```

---

### Task 16: 添加路由和导航

**Files:**
- Modify: `web/client/src/App.vue`, `web/client/src/router/index.js`

- [ ] **Step 1: 修改 App.vue 添加导航链接**

修改 `web/client/src/App.vue`，在导航链接部分添加：
```vue
<!-- 在 nav 链接区域添加 -->
<RouterLink
  to="/stats"
  class="relative px-4 py-2 text-sm font-mono text-gray-400 hover:text-[#00f0ff] transition-all duration-300 group"
>
  <span class="relative z-10">STATS</span>
  <div class="absolute bottom-0 left-0 right-0 h-[1px] bg-[#00f0ff] transform scale-x-0 group-hover:scale-x-100 transition-transform duration-300"></div>
</RouterLink>
```

- [ ] **Step 2: 添加路由**

查找 `web/client/src/router/index.js`，添加统计路由：
```javascript
// 添加到路由配置中
{
  path: '/stats',
  name: 'stats',
  component: () => import('@/views/UsageStats.vue')
}
```

- [ ] **Step 3: 提交**

```bash
git add web/client/src/App.vue web/client/src/router/index.js
git commit -m "feat: add stats route and navigation link"
```

---

### Task 17: 修改 ConfigList 添加摘要卡片

**Files:**
- Modify: `web/client/src/components/ConfigList.vue`

- [ ] **Step 1: 在 ConfigList 头部添加用量摘要**

修改 `web/client/src/components/ConfigList.vue`，在 `<!-- 主内容区 -->` 之前添加：
```vue
<!-- 用量摘要区域 -->
<div class="mb-8">
  <div class="relative bg-[#0d1525] border border-[#00f0ff]/30 rounded-xl p-6">
    <div class="flex items-center justify-between mb-4">
      <div class="flex items-center gap-3">
        <span class="text-2xl">📊</span>
        <h3 class="text-lg font-bold text-white font-mono">QUICK STATS</h3>
      </div>
      <RouterLink
        to="/stats"
        class="text-sm font-mono text-[#00f0ff] hover:text-[#00f0ff]/80 transition-colors"
      >
        View Details →
      </RouterLink>
    </div>

    <!-- 加载状态 -->
    <div v-if="statsLoading" class="text-center py-4">
      <div class="w-8 h-8 border-2 border-[#00f0ff]/20 rounded-full animate-spin inline-block"></div>
    </div>

    <!-- 配置用量卡片 -->
    <div v-else class="grid grid-cols-2 md:grid-cols-4 gap-4">
      <div
        v-for="stat in quickStats"
        :key="stat.config_name"
        class="bg-[#0a0e27] border border-[#00f0ff]/20 rounded-lg p-4 hover:border-[#00f0ff]/40 transition-colors"
      >
        <div class="flex items-center gap-2 mb-2">
          <div
            :class="[
              'w-2 h-2 rounded-full',
              stat.config_name === defaultConfig?.name ? 'bg-[#00f0ff] animate-pulse' : 'bg-gray-600'
            ]"
          ></div>
          <span class="text-xs font-mono text-gray-400">{{ stat.config_name }}</span>
        </div>
        <div class="text-xl font-bold text-white font-mono">
          {{ formatTokens(stat.total_tokens) }}
        </div>
        <div class="text-xs font-mono text-gray-500 mt-1">
          ${{ (stat.total_cost || 0).toFixed(3) }}
        </div>
      </div>
    </div>
  </div>
</div>
```

- [ ] **Step 2: 添加脚本逻辑**

在 `script setup` 部分添加：
```javascript
import { ref, computed, onMounted } from 'vue';
import { getStatsSummary } from '@/api/stats';

// 统计相关
const quickStats = ref([]);
const statsLoading = ref(false);

async function loadQuickStats() {
  try {
    statsLoading.value = true;
    const data = await getStatsSummary({ period: 'daily', days: 7 });

    // 按配置汇总
    const configStats = {};
    data.summary.forEach(s => {
      if (!configStats[s.config_name]) {
        configStats[s.config_name] = {
          config_name: s.config_name,
          total_tokens: 0,
          total_cost: 0
        };
      }
      configStats[s.config_name].total_tokens += s.total_tokens;
      configStats[s.config_name].total_cost += s.estimated_cost || 0;
    });

    quickStats.value = Object.values(configStats);
  } catch (e) {
    console.error('Failed to load quick stats:', e);
  } finally {
    statsLoading.value = false;
  }
}

function formatTokens(tokens) {
  if (!tokens) return '0';
  if (tokens >= 1000000) return (tokens / 1000000).toFixed(1) + 'M';
  if (tokens >= 1000) return (tokens / 1000).toFixed(1) + 'K';
  return tokens.toString();
}

// 在 onMounted 中添加
onMounted(() => {
  loadConfigs();
  loadQuickStats();  // 新增
});
```

- [ ] **Step 3: 提交**

```bash
git add web/client/src/components/ConfigList.vue
git commit -m "feat: add quick stats summary to ConfigList"
```

---

## 阶段 7：集成测试

### Task 18: 创建集成测试

**Files:**
- Create: `web/server/tests/integration.test.js`

- [ ] **Step 1: 创建集成测试**

创建 `web/server/tests/integration.test.js`：
```javascript
const request = require('supertest');
const app = require('../src/index');
const { initDB, closeDB } = require('../src/db/sqlite');
const path = require('path');
const fs = require('fs');

describe('Integration Tests', () => {
  const testDbPath = path.join(__dirname, 'test-stats.db');

  beforeAll(() => {
    initDB(testDbPath);
  });

  afterAll(() => {
    closeDB();
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
  });

  test('full flow: record token → query summary → check budget', async () => {
    // 1. 记录 token 使用
    const recordResponse = await request(app)
      .post('/api/stats/record')
      .send({
        workspace_id: 'test-workspace',
        config_name: 'glm-pro',
        model_name: 'glm-4.7',
        input_tokens: 1000,
        output_tokens: 500,
        total_tokens: 1500,
        estimated_cost: 0.015,
        event_type: 'session_end'
      });

    expect(recordResponse.status).toBe(200);
    expect(recordResponse.body.success).toBe(true);

    // 2. 设置预算
    const budgetResponse = await request(app)
      .post('/api/budget/settings')
      .send({
        config_name: 'glm-pro',
        period: 'daily',
        token_limit: 10000,
        alert_threshold: 0.8,
        is_enabled: true
      });

    expect(budgetResponse.status).toBe(200);

    // 3. 查询汇总
    const summaryResponse = await request(app)
      .get('/api/stats/summary?period=daily&days=7');

    expect(summaryResponse.status).toBe(200);
    expect(summaryResponse.body.summary).toBeDefined();

    // 4. 查询预算状态
    const statusResponse = await request(app)
      .get('/api/budget/status?configName=glm-pro');

    expect(statusResponse.status).toBe(200);
    expect(statusResponse.body.config_name).toBe('glm-pro');
    expect(statusResponse.body.used).toBeGreaterThanOrEqual(1500);
  });
});
```

- [ ] **Step 2: 运行集成测试**

Run: `cd web/server && npm test -- tests/integration.test.js`

Expected: PASS - 集成测试通过

- [ ] **Step 3: 提交**

```bash
git add web/server/tests/integration.test.js
git commit -m "test: add integration tests for stats and budget features"
```

---

## 阶段 8：最终验证

### Task 19: 手动验证

**Files:**
- N/A (验证任务)

- [ ] **Step 1: 启动后端服务**

Run: `cd web/server && npm start`

Expected: 服务启动成功，数据库初始化完成

- [ ] **Step 2: 启动前端开发服务器**

Run: `cd web/client && npm run dev`

Expected: 开发服务器启动成功，访问 http://localhost:5173

- [ ] **Step 3: 验证统计页面**

1. 访问 http://localhost:5173/stats
2. 确认页面正常加载
3. 确认图表正常显示

- [ ] **Step 4: 验证 Hook 数据收集**

1. 配置 Claude Code hooks 触发 stop 事件
2. 检查统计数据是否正确记录

- [ ] **Step 5: 验证预算功能**

1. 设置预算
2. 触发预算警告
3. 确认通知正常触发

- [ ] **Step 6: 运行所有测试**

Run: `cd web/server && npm test`

Expected: 所有测试通过

---

## 总结

实现完成后，GNC 将具备以下功能：

1. ✅ 自动收集 token 使用数据
2. ✅ SQLite 持久化存储
3. ✅ 多维度统计分析（时间、配置、工作区）
4. ✅ 实时数据展示
5. ✅ 预算监控和超限提醒
6. ✅ Web 管理后台可视化
7. ✅ 配置列表摘要卡片

---

## 注意事项

1. **数据库位置**: `~/.gnc/data/stats.db`
2. **日志位置**: `~/.gnc/logs/stats-errors.log` 和 `~/.gnc/logs/stats-audit.log`
3. **WebSocket 广播**: 预算警告会通过 WebSocket 推送到前端
4. **降级策略**: 统计服务不可用时，Hook 会静默失败不影响用户
5. **ECharts 图表**: 使用 CDN 加载，确保网络连接正常