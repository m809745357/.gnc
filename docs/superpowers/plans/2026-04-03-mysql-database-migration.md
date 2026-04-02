# MySQL 数据库迁移实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将 GNC Web 服务器的数据库从 SQLite (sql.js) 迁移到 MySQL，解决数据一致性和并发问题

**Architecture:** 使用 mysql2 创建统一的数据库访问层，配合连接池管理，提供简洁的 API 供服务层使用

**Tech Stack:** Node.js, Express, mysql2, Jest

---

## 文件结构概览

```
web/server/src/
├── db/
│   ├── mysql.js              # 新：统一 MySQL DB 层
│   ├── pool.js               # 新：连接池配置
│   ├── schema/
│   │   ├── 001_create_base_tables.sql      # 新：基础表（configs, workspaces）
│   │   ├── 002_create_proxy_tables.sql     # 新：代理相关表
│   │   ├── 003_create_stats_tables.sql     # 新：统计相关表
│   │   ├── 004_create_dialogue_tables.sql   # 新：对话统计表
│   │   └── 005_create_indexes.sql          # 新：索引
│   ├── migrate/
│   │   ├── sqlite-reader.js     # 新：读取 SQLite 数据
│   │   └── migrate-to-mysql.js  # 新：迁移脚本
│   ├── gnc-schema.sql          # 旧：迁移后删除
│   └── proxy-schema.sql        # 旧：迁移后删除
├── config/
│   └── database.js             # 新：数据库配置
├── services/
│   ├── dialogueDB.js           # 修改：更新导入和 API 调用
│   ├── stats.js                # 修改：更新 SQL 语法
│   └── budget.js               # 修改：更新 SQL 语法
├── routes/
│   ├── config.js               # 修改：更新导入
│   ├── workspace.js            # 修改：更新导入
│   ├── stats.js                # 修改：更新导入
│   ├── budget.js               # 修改：更新导入
│   └── dialogueStats.js        # 修改：更新导入
├── index.js                     # 修改：更新数据库初始化
└── tests/
    └── mysql.test.js            # 新：MySQL DB 层测试
```

---

## Task 1: 安装依赖和配置

**Files:**
- Modify: `web/server/package.json`
- Create: `web/server/src/config/database.js`
- Create: `web/server/.env.example`

- [ ] **Step 1: 添加 mysql2 依赖**

```bash
cd web/server
npm install mysql2
```

Expected: `package.json` 的 dependencies 中添加 `"mysql2": "^3.x.x"`

- [ ] **Step 2: 创建数据库配置文件**

创建 `web/server/src/config/database.js`:

```javascript
module.exports = {
  host: process.env.MYSQL_HOST || 'localhost',
  port: parseInt(process.env.MYSQL_PORT) || 3306,
  user: process.env.MYSQL_USER || 'gnc_user',
  password: process.env.MYSQL_PASSWORD || '',
  database: process.env.MYSQL_DATABASE || 'gnc_database',

  // 连接池配置
  pool: {
    connectionLimit: 10,
    queueLimit: 0,
    waitForConnections: true,
    enableKeepAlive: true,
    keepAliveInitialDelay: 0
  }
};
```

- [ ] **Step 3: 创建环境变量示例文件**

创建 `web/server/.env.example`:

```env
# MySQL 数据库配置
MYSQL_HOST=localhost
MYSQL_PORT=3306
MYSQL_USER=gnc_user
MYSQL_PASSWORD=your_password
MYSQL_DATABASE=gnc_database
```

- [ ] **Step 4: 提交**

```bash
cd D:/GenericNodeConsole
git add web/server/package.json web/server/src/config/database.js web/server/.env.example
git commit -m "feat: add mysql2 dependency and database configuration"
```

---

## Task 2: 创建 MySQL Schema 文件

**Files:**
- Create: `web/server/src/db/schema/001_create_base_tables.sql`
- Create: `web/server/src/db/schema/002_create_proxy_tables.sql`
- Create: `web/server/src/db/schema/003_create_stats_tables.sql`
- Create: `web/server/src/db/schema/004_create_dialogue_tables.sql`
- Create: `web/server/src/db/schema/005_create_indexes.sql`

- [ ] **Step 1: 创建基础表 Schema**

创建 `web/server/src/db/schema/001_create_base_tables.sql`:

```sql
-- GNC 基础表 Schema (MySQL)

-- 配置表
CREATE TABLE IF NOT EXISTS configs (
  id VARCHAR(36) NOT NULL PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  display_name VARCHAR(200) NOT NULL,
  website VARCHAR(500),
  auth_token TEXT NOT NULL,
  base_url VARCHAR(500) NOT NULL,
  haiku_model VARCHAR(100),
  opus_model VARCHAR(100),
  sonnet_model VARCHAR(100),
  reasoning_model VARCHAR(100),
  default_model VARCHAR(100) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 默认配置表
CREATE TABLE IF NOT EXISTS default_config (
  id INT PRIMARY KEY CHECK (id = 1),
  config_name VARCHAR(100) NOT NULL UNIQUE,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (config_name) REFERENCES configs(name) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 工作区表
CREATE TABLE IF NOT EXISTS workspaces (
  id VARCHAR(36) NOT NULL PRIMARY KEY,
  name VARCHAR(200) NOT NULL,
  path VARCHAR(500) NOT NULL UNIQUE,
  shell VARCHAR(50) NOT NULL DEFAULT 'powershell',
  description TEXT,
  config_name VARCHAR(100),
  is_active TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (config_name) REFERENCES configs(name) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

- [ ] **Step 2: 创建代理相关表 Schema**

创建 `web/server/src/db/schema/002_create_proxy_tables.sql`:

```sql
-- 代理服务器相关表 Schema (MySQL)

-- 请求缓存表
CREATE TABLE IF NOT EXISTS proxy_cache (
  id INT PRIMARY KEY AUTO_INCREMENT,
  cache_key VARCHAR(255) UNIQUE NOT NULL,
  method VARCHAR(10) NOT NULL,
  url VARCHAR(2000) NOT NULL,
  response_body TEXT NOT NULL,
  headers TEXT NOT NULL,
  status_code INT NOT NULL,
  content_type VARCHAR(100),
  created_at TIMESTAMP NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  hit_count INT DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 限流状态表
CREATE TABLE IF NOT EXISTS proxy_rate_limit (
  id INT PRIMARY KEY AUTO_INCREMENT,
  client_key VARCHAR(255) NOT NULL,
  window_start TIMESTAMP NOT NULL,
  request_count INT NOT NULL,
  UNIQUE KEY unique_client_window (client_key, window_start)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 队列任务表（持久化）
CREATE TABLE IF NOT EXISTS proxy_queue_tasks (
  id INT PRIMARY KEY AUTO_INCREMENT,
  task_type VARCHAR(50) NOT NULL,
  payload TEXT NOT NULL,
  status VARCHAR(20) DEFAULT 'pending',
  created_at TIMESTAMP NOT NULL,
  started_at TIMESTAMP NULL,
  completed_at TIMESTAMP NULL,
  error_message TEXT,
  retry_count INT DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 请求日志表
CREATE TABLE IF NOT EXISTS proxy_logs (
  id INT PRIMARY KEY AUTO_INCREMENT,
  timestamp TIMESTAMP NOT NULL,
  session_id VARCHAR(100),
  method VARCHAR(10) NOT NULL,
  url VARCHAR(2000) NOT NULL,
  status_code INT,
  response_time_ms INT,
  cached TINYINT(1) DEFAULT 0,
  retry_count INT DEFAULT 0,
  error TEXT,
  request_size INT,
  response_size INT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

- [ ] **Step 3: 创建统计相关表 Schema**

创建 `web/server/src/db/schema/003_create_stats_tables.sql`:

```sql
-- Token 统计相关表 Schema (MySQL)

-- Token 使用记录表
CREATE TABLE IF NOT EXISTS token_usage (
  id INT PRIMARY KEY AUTO_INCREMENT,
  timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  workspace_id VARCHAR(100) NOT NULL,
  config_name VARCHAR(100) NOT NULL,
  model_name VARCHAR(100) NOT NULL,
  session_id VARCHAR(100),
  input_tokens INT DEFAULT 0,
  output_tokens INT DEFAULT 0,
  total_tokens INT DEFAULT 0,
  estimated_cost DECIMAL(10, 6),
  event_type VARCHAR(50) NOT NULL,
  INDEX idx_timestamp (timestamp),
  INDEX idx_workspace (workspace_id),
  INDEX idx_config (config_name),
  INDEX idx_session (session_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 每日汇总表
CREATE TABLE IF NOT EXISTS daily_stats (
  id INT PRIMARY KEY AUTO_INCREMENT,
  date DATE NOT NULL,
  config_name VARCHAR(100) NOT NULL,
  input_tokens INT DEFAULT 0,
  output_tokens INT DEFAULT 0,
  total_tokens INT DEFAULT 0,
  estimated_cost DECIMAL(10, 6) DEFAULT 0,
  sessions_count INT DEFAULT 0,
  UNIQUE KEY unique_date_config (date, config_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 预算设置表
CREATE TABLE IF NOT EXISTS budget_settings (
  id INT PRIMARY KEY AUTO_INCREMENT,
  config_name VARCHAR(100) NOT NULL UNIQUE,
  period VARCHAR(20) NOT NULL,
  token_limit INT,
  cost_limit DECIMAL(10, 6),
  alert_threshold DECIMAL(3, 2) DEFAULT 0.80,
  is_enabled TINYINT(1) DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

- [ ] **Step 4: 创建对话统计表 Schema**

创建 `web/server/src/db/schema/004_create_dialogue_tables.sql`:

```sql
-- 对话统计相关表 Schema (MySQL)

-- 对话记录表
CREATE TABLE IF NOT EXISTS dialogues (
  id INT PRIMARY KEY AUTO_INCREMENT,
  content TEXT NOT NULL,
  timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  workspace VARCHAR(200),
  workspace_id VARCHAR(100),
  session_id VARCHAR(100),
  config_name VARCHAR(100),
  INDEX idx_timestamp (timestamp),
  INDEX idx_session (session_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 词语频率表
CREATE TABLE IF NOT EXISTS word_frequency (
  id INT PRIMARY KEY AUTO_INCREMENT,
  word VARCHAR(200) NOT NULL UNIQUE,
  frequency INT DEFAULT 1,
  last_seen TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 关键词表
CREATE TABLE IF NOT EXISTS keywords (
  id INT PRIMARY KEY AUTO_INCREMENT,
  keyword VARCHAR(200) NOT NULL,
  weight DECIMAL(5, 4),
  dialogue_id INT,
  timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (dialogue_id) REFERENCES dialogues(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 指令统计表
CREATE TABLE IF NOT EXISTS commands (
  id INT PRIMARY KEY AUTO_INCREMENT,
  command VARCHAR(100) NOT NULL UNIQUE,
  args TEXT,
  frequency INT DEFAULT 1,
  last_used TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

- [ ] **Step 5: 创建索引 Schema**

创建 `web/server/src/db/schema/005_create_indexes.sql`:

```sql
-- 额外索引 (MySQL)

-- configs 表索引
CREATE INDEX idx_configs_name ON configs(name);
CREATE INDEX idx_configs_updated ON configs(updated_at DESC);

-- workspaces 表索引
CREATE INDEX idx_workspaces_path ON workspaces(path);
CREATE INDEX idx_workspaces_active ON workspaces(is_active);

-- proxy_cache 表索引
CREATE INDEX idx_proxy_cache_key ON proxy_cache(cache_key);
CREATE INDEX idx_proxy_cache_expires ON proxy_cache(expires_at);

-- proxy_rate_limit 表索引
CREATE INDEX idx_proxy_rate_limit_key ON proxy_rate_limit(client_key);

-- proxy_queue_tasks 表索引
CREATE INDEX idx_proxy_queue_status ON proxy_queue_tasks(status);
CREATE INDEX idx_proxy_queue_created ON proxy_queue_tasks(created_at);

-- proxy_logs 表索引
CREATE INDEX idx_proxy_logs_timestamp ON proxy_logs(timestamp);
CREATE INDEX idx_proxy_logs_session ON proxy_logs(session_id);
CREATE INDEX idx_proxy_logs_status_code ON proxy_logs(status_code);
CREATE INDEX idx_proxy_logs_cached ON proxy_logs(cached);
CREATE INDEX idx_proxy_logs_error ON proxy_logs(error(255));
```

- [ ] **Step 6: 提交**

```bash
cd D:/GenericNodeConsole
git add web/server/src/db/schema/
git commit -m "feat: add MySQL schema files"
```

---

## Task 3: 创建连接池和统一 DB 层

**Files:**
- Create: `web/server/src/db/pool.js`
- Create: `web/server/src/db/mysql.js`
- Test: `web/server/src/tests/mysql.test.js`

- [ ] **Step 1: 编写连接池测试**

创建 `web/server/src/tests/mysql.test.js`:

```javascript
const mysql = require('../../db/pool');

describe('MySQL Connection Pool', () => {
  beforeAll(() => {
    // 设置测试环境变量
    process.env.MYSQL_HOST = process.env.MYSQL_HOST || 'localhost';
    process.env.MYSQL_USER = process.env.MYSQL_USER || 'root';
    process.env.MYSQL_PASSWORD = process.env.MYSQL_PASSWORD || '';
    process.env.MYSQL_DATABASE = process.env.MYSQL_DATABASE || 'gnc_test';
  });

  test('should create pool successfully', () => {
    const pool = mysql.getPool();
    expect(pool).toBeDefined();
  });

  test('should execute simple query', async () => {
    const pool = mysql.getPool();
    const [rows] = await pool.promise().query('SELECT 1 as val');
    expect(rows[0].val).toBe(1);
  });

  afterAll(async () => {
    await mysql.closePool();
  });
});
```

- [ ] **Step 2: 运行测试验证失败**

```bash
cd web/server
npm test -- tests/mysql.test.js
```

Expected: FAIL - "Cannot find module '../../db/pool'"

- [ ] **Step 3: 创建连接池模块**

创建 `web/server/src/db/pool.js`:

```javascript
const mysql = require('mysql2/promise');
const dbConfig = require('../config/database');

let pool = null;

/**
 * 获取连接池实例
 * @returns {Pool} MySQL 连接池
 */
function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      host: dbConfig.host,
      port: dbConfig.port,
      user: dbConfig.user,
      password: dbConfig.password,
      database: dbConfig.database,
      waitForConnections: dbConfig.pool.waitForConnections,
      connectionLimit: dbConfig.pool.connectionLimit,
      queueLimit: dbConfig.pool.queueLimit,
      enableKeepAlive: dbConfig.pool.enableKeepAlive,
      keepAliveInitialDelay: dbConfig.pool.keepAliveInitialDelay
    });
  }
  return pool;
}

/**
 * 关闭连接池
 */
async function closePool() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

/**
 * 获取连接池状态
 * @returns {object} 连接池状态
 */
function getPoolStatus() {
  if (!pool) {
    return { connected: false };
  }
  return {
    connected: true,
    ...pool.pool._allConnections.length
  };
}

module.exports = {
  getPool,
  closePool,
  getPoolStatus
};
```

- [ ] **Step 4: 运行测试验证通过**

```bash
cd web/server
npm test -- tests/mysql.test.js
```

Expected: PASS

- [ ] **Step 5: 编写 DB 层测试**

添加到 `web/server/src/tests/mysql.test.js`:

```javascript
const db = require('../../db/mysql');

describe('MySQL DB Layer', () => {
  // ... 之前的测试 ...

  describe('query()', () => {
    test('should return multiple rows', async () => {
      const results = await db.query('SELECT 1 as val UNION SELECT 2 as val');
      expect(results.length).toBe(2);
      expect(results[0].val).toBe(1);
    });
  });

  describe('queryOne()', () => {
    test('should return single row', async () => {
      const row = await db.queryOne('SELECT 1 as val');
      expect(row.val).toBe(1);
    });

    test('should return null for no results', async () => {
      const row = await db.queryOne('SELECT 1 as val WHERE 1 = 0');
      expect(row).toBeNull();
    });
  });

  describe('insert()', () => {
    test('should insert and return ID', async () => {
      // 假设有一个测试表
      const id = await db.insert('test_table', { name: 'test' });
      expect(id).toBeGreaterThan(0);
    });
  });
});
```

- [ ] **Step 6: 运行测试验证失败**

```bash
cd web/server
npm test -- tests/mysql.test.js
```

Expected: FAIL - "Cannot find module '../../db/mysql'"

- [ ] **Step 7: 创建统一 DB 层**

创建 `web/server/src/db/mysql.js`:

```javascript
const { getPool } = require('./pool');

/**
 * 执行查询并返回多行
 * @param {string} sql - SQL 语句
 * @param {array} params - 参数数组
 * @returns {array} 查询结果
 */
async function query(sql, params = []) {
  const pool = getPool();
  const [rows] = await pool.promise().query(sql, params);
  return rows;
}

/**
 * 执行查询并返回单行
 * @param {string} sql - SQL 语句
 * @param {array} params - 参数数组
 * @returns {object|null} 单行结果或 null
 */
async function queryOne(sql, params = []) {
  const rows = await query(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

/**
 * 插入数据并返回插入 ID
 * @param {string} table - 表名
 * @param {object} data - 数据对象
 * @returns {number} 插入 ID
 */
async function insert(table, data) {
  const keys = Object.keys(data);
  const values = Object.values(data);
  const placeholders = keys.map(() => '?').join(', ');

  const sql = `INSERT INTO ${table} (${keys.join(', ')}) VALUES (${placeholders})`;
  const pool = getPool();
  const [result] = await pool.promise().query(sql, values);
  return result.insertId;
}

/**
 * 更新数据
 * @param {string} table - 表名
 * @param {object} data - 要更新的数据
 * @param {object} where - WHERE 条件
 * @returns {number} 影响行数
 */
async function update(table, data, where) {
  const setClause = Object.keys(data).map(key => `${key} = ?`).join(', ');
  const whereClause = Object.keys(where).map(key => `${key} = ?`).join(' AND ');
  const values = [...Object.values(data), ...Object.values(where)];

  const sql = `UPDATE ${table} SET ${setClause} WHERE ${whereClause}`;
  const pool = getPool();
  const [result] = await pool.promise().query(sql, values);
  return result.affectedRows;
}

/**
 * 删除数据
 * @param {string} table - 表名
 * @param {object} where - WHERE 条件
 * @returns {number} 影响行数
 */
async function deleteFrom(table, where) {
  const whereClause = Object.keys(where).map(key => `${key} = ?`).join(' AND ');
  const values = Object.values(where);

  const sql = `DELETE FROM ${table} WHERE ${whereClause}`;
  const pool = getPool();
  const [result] = await pool.promise().query(sql, values);
  return result.affectedRows;
}

/**
 * 执行任意 SQL
 * @param {string} sql - SQL 语句
 * @param {array} params - 参数数组
 * @returns {object} 执行结果
 */
async function execute(sql, params = []) {
  const pool = getPool();
  const [result] = await pool.promise().query(sql, params);
  return result;
}

/**
 * 事务执行
 * @param {function} callback - 事务回调函数
 * @returns {any} 回调函数返回值
 */
async function transaction(callback) {
  const pool = getPool();
  const conn = await pool.promise().getConnection();

  try {
    await conn.beginTransaction();
    const result = await callback(conn);
    await conn.commit();
    return result;
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}

/**
 * 获取数据库信息
 * @returns {object} 数据库信息
 */
async function getInfo() {
  const pool = getPool();
  const [rows] = await pool.promise().query('SELECT VERSION() as version');
  return {
    version: rows[0].version,
    pool: {
      totalConnections: pool.pool._allConnections.length,
      freeConnections: pool.pool._freeConnections.length,
      queueLength: pool.pool._connectionQueue.length
    }
  };
}

module.exports = {
  query,
  queryOne,
  insert,
  update,
  delete: deleteFrom,
  execute,
  transaction,
  getInfo
};
```

- [ ] **Step 8: 运行测试验证通过**

```bash
cd web/server
npm test -- tests/mysql.test.js
```

Expected: PASS

- [ ] **Step 9: 提交**

```bash
cd D:/GenericNodeConsole
git add web/server/src/db/pool.js web/server/src/db/mysql.js web/server/src/tests/mysql.test.js
git commit -m "feat: add MySQL connection pool and unified DB layer"
```

---

## Task 4: 创建数据迁移脚本

**Files:**
- Create: `web/server/src/db/migrate/sqlite-reader.js`
- Create: `web/server/src/db/migrate/migrate-to-mysql.js`

- [ ] **Step 1: 创建 SQLite 读取器**

创建 `web/server/src/db/migrate/sqlite-reader.js`:

```javascript
const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

/**
 * 读取 SQLite 数据库
 * @param {string} dbPath - 数据库路径
 * @returns {object} 数据对象
 */
async function readSQLite(dbPath) {
  if (!fs.existsSync(dbPath)) {
    throw new Error(`Database file not found: ${dbPath}`);
  }

  const SQL = await initSqlJs();
  const buffer = fs.readFileSync(dbPath);
  const db = new SQL.Database(buffer);

  const data = {};

  // 读取所有表
  const tables = [
    'configs', 'default_config', 'workspaces',
    'proxy_cache', 'proxy_rate_limit', 'proxy_queue_tasks', 'proxy_logs',
    'token_usage', 'daily_stats', 'budget_settings',
    'dialogues', 'word_frequency', 'keywords', 'commands'
  ];

  for (const table of tables) {
    try {
      const stmt = db.exec(`SELECT * FROM ${table}`);
      if (stmt.length > 0) {
        const columns = stmt[0].columns;
        const values = stmt[0].values;
        data[table] = values.map(row => {
          const obj = {};
          columns.forEach((col, i) => {
            obj[col] = row[i];
          });
          return obj;
        });
      } else {
        data[table] = [];
      }
    } catch (e) {
      // 表可能不存在
      data[table] = [];
    }
  }

  db.close();

  return data;
}

module.exports = { readSQLite };
```

- [ ] **Step 2: 创建迁移脚本**

创建 `web/server/src/db/migrate/migrate-to-mysql.js`:

```javascript
const { readSQLite } = require('./sqlite-reader');
const db = require('../mysql');
const fs = require('fs');
const path = require('path');

/**
 * 迁移 SQLite 数据到 MySQL
 * @param {string} sqlitePath - SQLite 数据库路径
 * @returns {object} 迁移结果
 */
async function migrateToMySQL(sqlitePath) {
  console.log(`Reading SQLite database: ${sqlitePath}`);
  const sqliteData = await readSQLite(sqlitePath);

  const results = {
    success: true,
    migrated: {},
    failed: [],
    errors: []
  };

  try {
    // 迁移 configs 表
    if (sqliteData.configs && sqliteData.configs.length > 0) {
      console.log(`Migrating ${sqliteData.configs.length} configs...`);
      for (const row of sqliteData.configs) {
        try {
          await db.insert('configs', {
            id: row.id,
            name: row.name,
            display_name: row.display_name,
            website: row.website,
            auth_token: row.auth_token,
            base_url: row.base_url,
            haiku_model: row.haiku_model,
            opus_model: row.opus_model,
            sonnet_model: row.sonnet_model,
            reasoning_model: row.reasoning_model,
            default_model: row.default_model
          });
        } catch (e) {
          results.failed.push({ table: 'configs', id: row.id, error: e.message });
        }
      }
      results.migrated.configs = sqliteData.configs.length - results.failed.filter(f => f.table === 'configs').length;
    }

    // 迁移 default_config 表
    if (sqliteData.default_config && sqliteData.default_config.length > 0) {
      console.log(`Migrating default_config...`);
      const row = sqliteData.default_config[0];
      try {
        await db.execute(
          'INSERT INTO default_config (id, config_name) VALUES (1, ?) ON DUPLICATE KEY UPDATE config_name = ?',
          [row.config_name, row.config_name]
        );
        results.migrated.default_config = 1;
      } catch (e) {
        results.errors.push({ table: 'default_config', error: e.message });
      }
    }

    // 迁移 workspaces 表
    if (sqliteData.workspaces && sqliteData.workspaces.length > 0) {
      console.log(`Migrating ${sqliteData.workspaces.length} workspaces...`);
      for (const row of sqliteData.workspaces) {
        try {
          await db.insert('workspaces', {
            id: row.id,
            name: row.name,
            path: row.path,
            shell: row.shell,
            description: row.description,
            config_name: row.config_name,
            is_active: row.is_active
          });
        } catch (e) {
          results.failed.push({ table: 'workspaces', id: row.id, error: e.message });
        }
      }
      results.migrated.workspaces = sqliteData.workspaces.length - results.failed.filter(f => f.table === 'workspaces').length;
    }

    // 迁移 token_usage 表
    if (sqliteData.token_usage && sqliteData.token_usage.length > 0) {
      console.log(`Migrating ${sqliteData.token_usage.length} token_usage records...`);
      const batchSize = 100;
      for (let i = 0; i < sqliteData.token_usage.length; i += batchSize) {
        const batch = sqliteData.token_usage.slice(i, i + batchSize);
        for (const row of batch) {
          try {
            await db.insert('token_usage', {
              workspace_id: row.workspace_id,
              config_name: row.config_name,
              model_name: row.model_name,
              session_id: row.session_id,
              input_tokens: row.input_tokens || 0,
              output_tokens: row.output_tokens || 0,
              total_tokens: row.total_tokens || 0,
              estimated_cost: row.estimated_cost || 0,
              event_type: row.event_type
            });
          } catch (e) {
            results.failed.push({ table: 'token_usage', id: row.id, error: e.message });
          }
        }
      }
      results.migrated.token_usage = sqliteData.token_usage.length - results.failed.filter(f => f.table === 'token_usage').length;
    }

    // 迁移 daily_stats 表
    if (sqliteData.daily_stats && sqliteData.daily_stats.length > 0) {
      console.log(`Migrating ${sqliteData.daily_stats.length} daily_stats records...`);
      for (const row of sqliteData.daily_stats) {
        try {
          await db.insert('daily_stats', {
            date: row.date,
            config_name: row.config_name,
            input_tokens: row.input_tokens || 0,
            output_tokens: row.output_tokens || 0,
            total_tokens: row.total_tokens || 0,
            estimated_cost: row.estimated_cost || 0,
            sessions_count: row.sessions_count || 0
          });
        } catch (e) {
          results.failed.push({ table: 'daily_stats', id: row.id, error: e.message });
        }
      }
      results.migrated.daily_stats = sqliteData.daily_stats.length - results.failed.filter(f => f.table === 'daily_stats').length;
    }

    // 迁移 budget_settings 表
    if (sqliteData.budget_settings && sqliteData.budget_settings.length > 0) {
      console.log(`Migrating ${sqliteData.budget_settings.length} budget_settings...`);
      for (const row of sqliteData.budget_settings) {
        try {
          await db.insert('budget_settings', {
            config_name: row.config_name,
            period: row.period,
            token_limit: row.token_limit,
            cost_limit: row.cost_limit,
            alert_threshold: row.alert_threshold || 0.8,
            is_enabled: row.is_enabled
          });
        } catch (e) {
          results.failed.push({ table: 'budget_settings', id: row.id, error: e.message });
        }
      }
      results.migrated.budget_settings = sqliteData.budget_settings.length - results.failed.filter(f => f.table === 'budget_settings').length;
    }

    // 迁移 dialogues 表
    if (sqliteData.dialogues && sqliteData.dialogues.length > 0) {
      console.log(`Migrating ${sqliteData.dialogues.length} dialogues...`);
      const batchSize = 100;
      for (let i = 0; i < sqliteData.dialogues.length; i += batchSize) {
        const batch = sqliteData.dialogues.slice(i, i + batchSize);
        for (const row of batch) {
          try {
            await db.insert('dialogues', {
              content: row.content,
              workspace: row.workspace,
              workspace_id: row.workspace_id,
              session_id: row.session_id,
              config_name: row.config_name
            });
          } catch (e) {
            results.failed.push({ table: 'dialogues', id: row.id, error: e.message });
          }
        }
      }
      results.migrated.dialogues = sqliteData.dialogues.length - results.failed.filter(f => f.table === 'dialogues').length;
    }

    // 迁移 word_frequency 表
    if (sqliteData.word_frequency && sqliteData.word_frequency.length > 0) {
      console.log(`Migrating ${sqliteData.word_frequency.length} word_frequency records...`);
      for (const row of sqliteData.word_frequency) {
        try {
          await db.insert('word_frequency', {
            word: row.word,
            frequency: row.frequency
          });
        } catch (e) {
          // 忽略重复词错误
          if (!e.message.includes('Duplicate')) {
            results.failed.push({ table: 'word_frequency', word: row.word, error: e.message });
          }
        }
      }
      results.migrated.word_frequency = sqliteData.word_frequency.length - results.failed.filter(f => f.table === 'word_frequency').length;
    }

    // 迁移 commands 表
    if (sqliteData.commands && sqliteData.commands.length > 0) {
      console.log(`Migrating ${sqliteData.commands.length} commands...`);
      for (const row of sqliteData.commands) {
        try {
          await db.insert('commands', {
            command: row.command,
            args: row.args,
            frequency: row.frequency
          });
        } catch (e) {
          // 忽略重复命令错误
          if (!e.message.includes('Duplicate')) {
            results.failed.push({ table: 'commands', command: row.command, error: e.message });
          }
        }
      }
      results.migrated.commands = sqliteData.commands.length - results.failed.filter(f => f.table === 'commands').length;
    }

  } catch (error) {
    results.success = false;
    results.errors.push({ fatal: error.message });
  }

  return results;
}

/**
 * 验证迁移结果
 * @param {string} sqlitePath - SQLite 数据库路径
 * @returns {object} 验证结果
 */
async function verifyMigration(sqlitePath) {
  const sqliteData = await readSQLite(sqlitePath);
  const results = {};

  for (const table of Object.keys(sqliteData)) {
    const mysqlCount = await db.queryOne(`SELECT COUNT(*) as count FROM ${table}`);
    const sqliteCount = sqliteData[table].length;
    results[table] = {
      sqlite: sqliteCount,
      mysql: mysqlCount.count,
      match: sqliteCount === mysqlCount.count
    };
  }

  return results;
}

// CLI 入口
if (require.main === module) {
  const args = process.argv.slice(2);
  const sqlitePath = args[0] || path.join(require('os').homedir(), '.gnc', 'data', 'gnc.db');

  migrateToMySQL(sqlitePath)
    .then(async (result) => {
      console.log('\n=== Migration Complete ===');
      console.log('Migrated:', result.migrated);
      if (result.failed.length > 0) {
        console.log('Failed:', result.failed.length);
        result.failed.forEach(f => console.log(`  - ${f.table}: ${f.error}`));
      }
      if (result.errors.length > 0) {
        console.log('Errors:', result.errors);
      }

      console.log('\n=== Verifying Migration ===');
      const verification = await verifyMigration(sqlitePath);
      console.log('Verification:', verification);

      process.exit(result.success ? 0 : 1);
    })
    .catch(error => {
      console.error('Migration failed:', error);
      process.exit(1);
    });
}

module.exports = { migrateToMySQL, verifyMigration };
```

- [ ] **Step 3: 提交**

```bash
cd D:/GenericNodeConsole
git add web/server/src/db/migrate/
git commit -m "feat: add SQLite to MySQL migration script"
```

---

## Task 5: 更新服务层 (dialogueDB)

**Files:**
- Modify: `web/server/src/services/dialogueDB.js`

- [ ] **Step 1: 更新导入语句**

修改 `web/server/src/services/dialogueDB.js` 顶部:

```javascript
// 旧代码:
// const { query, run, getDB } = require('../db/sqlite');

// 新代码:
const db = require('../db/mysql');
```

- [ ] **Step 2: 更新所有 query 调用**

全文替换 `query(` → `db.query(`

- [ ] **Step 3: 更新所有 run 调用为对应的 DB 方法**

修改 `insertDialogue` 函数:

```javascript
// 旧代码:
await run(sql, params);
const result = await query('SELECT last_insert_rowid() as id');
return { lastInsertRowid: result[0]?.id };

// 新代码:
const [result] = await db.execute(sql, params);
return { lastInsertRowid: result.insertId };
```

修改 `updateWordFrequency` 函数中的 `run` 调用:

```javascript
// 旧代码:
const result = await run('UPDATE word_frequency SET frequency = frequency + 1, last_seen = CURRENT_TIMESTAMP WHERE word = ?', [word]);
totalChanges += result.changes;

// 新代码:
const result = await db.update('word_frequency', { frequency: db.raw('frequency + 1') }, { word });
totalChanges += result;

// 对于更新使用 raw SQL:
await db.execute('UPDATE word_frequency SET frequency = frequency + 1, last_seen = CURRENT_TIMESTAMP WHERE word = ?', [word]);
```

实际上，对于这种需要表达式的更新，使用 execute 更合适。全文替换更新逻辑:

```javascript
// 对于简单的更新
await db.execute('UPDATE word_frequency SET frequency = frequency + 1, last_seen = CURRENT_TIMESTAMP WHERE word = ?', [word]);

// 对于 INSERT
await db.execute('INSERT INTO word_frequency (word, frequency) VALUES (?, 1) ON DUPLICATE KEY UPDATE frequency = frequency + 1', [word]);
```

修改 `updateCommandStats` 函数类似:

```javascript
// 旧代码:
return await run('UPDATE commands SET frequency = frequency + 1, last_used = CURRENT_TIMESTAMP WHERE command = ?', [command]);
// 或
return await run('INSERT INTO commands (command, args) VALUES (?, ?)', [command, args]);

// 新代码:
await db.execute('INSERT INTO commands (command, args, frequency) VALUES (?, ?, 1) ON DUPLICATE KEY UPDATE frequency = frequency + 1, last_used = CURRENT_TIMESTAMP', [command, args]);
```

修改 `deleteOldDialogues` 函数:

```javascript
// 旧代码:
return await run(sql, [days]);

// 新代码:
const [result] = await db.execute(sql, [days]);
return { changes: result.affectedRows };
```

- [ ] **Step 4: 运行测试验证**

```bash
cd web/server
npm test -- tests/dialogueDB.test.js
```

Expected: PASS (如果测试存在)

- [ ] **Step 5: 提交**

```bash
cd D:/GenericNodeConsole
git add web/server/src/services/dialogueDB.js
git commit -m "refactor: update dialogueDB service to use MySQL"
```

---

## Task 6: 更新服务层 (stats)

**Files:**
- Modify: `web/server/src/services/stats.js`

- [ ] **Step 1: 更新导入语句**

修改 `web/server/src/services/stats.js` 顶部:

```javascript
// 旧代码:
// const { query, run, log } = require('../db/sqlite');

// 新代码:
const db = require('../db/mysql');

// log 函数保留，从 mysql.js 导出或单独实现
function log(level, message, data = {}) {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] [${level}] ${message}`, data);
}
```

- [ ] **Step 2: 更新 recordTokenUsage 函数**

```javascript
// 旧代码:
const result = await run(`INSERT INTO token_usage (...) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, [...]);

// 新代码:
const id = await db.insert('token_usage', {
  workspace_id: data.workspace_id,
  config_name: data.config_name,
  model_name: data.model_name,
  session_id: data.session_id || null,
  input_tokens: data.input_tokens || 0,
  output_tokens: data.output_tokens || 0,
  total_tokens: data.total_tokens || 0,
  estimated_cost: data.estimated_cost || null,
  event_type: data.event_type
});

log('INFO', 'Token usage recorded', { id, config_name: data.config_name });
return { success: true, id };
```

- [ ] **Step 3: 更新 updateDailyStats 函数**

```javascript
async function updateDailyStats(configName, totalTokens, estimatedCost, sessionCount) {
  const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD

  // 使用 ON DUPLICATE KEY UPDATE
  await db.execute(`
    INSERT INTO daily_stats (date, config_name, total_tokens, estimated_cost, sessions_count)
    VALUES (?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE
      total_tokens = total_tokens + VALUES(total_tokens),
      estimated_cost = estimated_cost + VALUES(estimated_cost),
      sessions_count = sessions_count + VALUES(sessions_count)
  `, [today, configName, totalTokens, estimatedCost || 0, sessionCount]);
}
```

- [ ] **Step 4: 更新 getSummary 函数**

修改 DATE 函数:

```javascript
// 旧代码:
DATE(timestamp)

// 新代码:
DATE(timestamp) -- MySQL 中语法相同，保持不变
```

- [ ] **Step 5: 提交**

```bash
cd D:/GenericNodeConsole
git add web/server/src/services/stats.js
git commit -m "refactor: update stats service to use MySQL"
```

---

## Task 7: 更新服务层 (budget)

**Files:**
- Modify: `web/server/src/services/budget.js`

- [ ] **Step 1: 更新导入语句**

修改 `web/server/src/services/budget.js` 顶部:

```javascript
// 旧代码:
// const { query, run, log } = require('../db/sqlite');

// 新代码:
const db = require('../db/mysql');

function log(level, message, data = {}) {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] [${level}] ${message}`, data);
}
```

- [ ] **Step 2: 更新 setBudget 函数**

```javascript
// 检查是否已存在 - 改用 queryOne
const existing = await db.queryOne(
  'SELECT * FROM budget_settings WHERE config_name = ?',
  [data.config_name]
);

if (existing) {
  // 更新
  const updateData = {};
  if (data.period !== undefined) updateData.period = data.period;
  if (data.token_limit !== undefined) updateData.token_limit = data.token_limit;
  if (data.cost_limit !== undefined) updateData.cost_limit = data.cost_limit;
  if (data.alert_threshold !== undefined) updateData.alert_threshold = data.alert_threshold;
  if (data.is_enabled !== undefined) updateData.is_enabled = data.is_enabled ? 1 : 0;
  updateData.updated_at = db.raw('CURRENT_TIMESTAMP');

  await db.update('budget_settings', updateData, { config_name: data.config_name });
  return { success: true, action: 'updated' };
} else {
  // 新建
  const id = await db.insert('budget_settings', {
    config_name: data.config_name,
    period: data.period,
    token_limit: data.token_limit || null,
    cost_limit: data.cost_limit || null,
    alert_threshold: data.alert_threshold || 0.8,
    is_enabled: data.is_enabled !== undefined ? (data.is_enabled ? 1 : 0) : 1
  });
  return { success: true, action: 'created', id };
}
```

实际上，对于更新时间戳，MySQL 有 ON UPDATE CURRENT_TIMESTAMP，所以不需要手动设置。简化代码:

```javascript
if (existing) {
  await db.update('budget_settings', updateData, { config_name: data.config_name });
  return { success: true, action: 'updated' };
}
```

- [ ] **Step 3: 更新 getBudget 函数**

```javascript
// 旧代码:
const budgets = await query('SELECT * FROM budget_settings WHERE config_name = ?', [configName]);
if (budgets.length === 0) return null;
const budget = budgets[0];

// 新代码:
const budget = await db.queryOne('SELECT * FROM budget_settings WHERE config_name = ?', [configName]);
if (!budget) return null;
```

- [ ] **Step 4: 更新 deleteBudget 函数**

```javascript
// 旧代码:
await run('DELETE FROM budget_settings WHERE config_name = ?', [configName]);

// 新代码:
await db.delete('budget_settings', { config_name });
```

- [ ] **Step 5: 提交**

```bash
cd D:/GenericNodeConsole
git add web/server/src/services/budget.js
git commit -m "refactor: update budget service to use MySQL"
```

---

## Task 8: 更新路由层 (config, workspace, stats, budget, dialogueStats)

**Files:**
- Modify: `web/server/src/routes/config.js`
- Modify: `web/server/src/routes/workspace.js`
- Modify: `web/server/src/routes/stats.js`
- Modify: `web/server/src/routes/budget.js`
- Modify: `web/server/src/routes/dialogueStats.js`

- [ ] **Step 1: 更新 config.js 导入**

修改 `web/server/src/routes/config.js` 顶部:

```javascript
// 旧代码:
// const { query, queryAll, run } = require('../db/sqlite');

// 新代码:
const db = require('../db/mysql');
```

全文替换:
- `query(` → `db.query(`
- `queryAll(` → `db.query(`
- `run(` → `db.execute(`

特别注意 `lastInsertRowid` 的替换:

```javascript
// 旧代码:
const result = await run(...);
// 使用 result.lastInsertRowid

// 新代码:
const [result] = await db.execute(...);
// 使用 result.insertId
```

- [ ] **Step 2: 更新 workspace.js 导入**

同样的修改:
```javascript
const db = require('../db/mysql');
```

全文替换同上。

- [ ] **Step 3: 更新 stats.js 导入**

```javascript
// 旧代码:
// const { query, run } = require('../db/sqlite');

// 新代码:
const db = require('../db/mysql');
```

全文替换同上。

- [ ] **Step 4: 更新 budget.js 导入**

同样的修改。

- [ ] **Step 5: 更新 dialogueStats.js 导入**

同样的修改。

- [ ] **Step 6: 运行集成测试**

```bash
cd web/server
npm test
```

Expected: 所有测试通过

- [ ] **Step 7: 提交**

```bash
cd D:/GenericNodeConsole
git add web/server/src/routes/
git commit -m "refactor: update all routes to use MySQL"
```

---

## Task 9: 更新入口文件和初始化

**Files:**
- Modify: `web/server/src/index.js`
- Create: `web/server/scripts/init-mysql.js`

- [ ] **Step 1: 更新 index.js 导入和初始化**

修改 `web/server/src/index.js`:

```javascript
// 旧代码:
// const { initDB } = require('./db/sqlite');

// 新代码:
const { initDB } = require('./db/mysql');

// 在启动服务器前:
if (process.env.NODE_ENV !== 'test') {
  // 初始化数据库
  await initDB();

  const server = app.listen(PORT, '127.0.0.1', () => {
    console.log(`GNC Web 管理后台已启动: http://localhost:${PORT}`);
  });

  // 初始化 WebSocket
  initWebSocket(server);
}
```

注意：需要将 initDB 改为 async 函数调用。

- [ ] **Step 2: 创建 MySQL 初始化脚本**

创建 `web/server/src/db/mysql.js` 中的 initDB 函数:

```javascript
/**
 * 初始化数据库（创建表）
 */
async function initDB() {
  const pool = getPool();
  const fs = require('fs');
  const path = require('path');

  const schemaDir = path.join(__dirname, 'schema');
  const schemaFiles = fs.readdirSync(schemaDir).sort();

  for (const file of schemaFiles) {
    const filePath = path.join(schemaDir, file);
    const sql = fs.readFileSync(filePath, 'utf8');

    // 分割多个语句（简单实现，假设语句以分号分隔）
    const statements = sql.split(';').filter(s => s.trim());

    for (const statement of statements) {
      try {
        await pool.promise().query(statement);
      } catch (e) {
        // 忽略 "already exists" 错误
        if (!e.message.includes('already exists')) {
          console.error(`Error executing statement from ${file}:`, e.message);
        }
      }
    }
    console.log(`Executed ${file}`);
  }

  console.log('MySQL database initialized');
}
```

将 initDB 添加到 module.exports:

```javascript
module.exports = {
  // ... 其他导出
  initDB,
  closePool
};
```

- [ ] **Step 3: 提交**

```bash
cd D:/GenericNodeConsole
git add web/server/src/index.js web/server/src/db/mysql.js
git commit -m "feat: add MySQL database initialization"
```

---

## Task 10: 执行数据迁移

**Files:**
- (无新文件，运行迁移脚本)

- [ ] **Step 1: 确保 MySQL 服务器可访问**

```bash
# 使用你的 MySQL 客户端测试连接
mysql -h your-host -u your-user -p
```

Expected: 成功连接

- [ ] **Step 2: 创建数据库**

```sql
CREATE DATABASE IF NOT EXISTS gnc_database CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'gnc_user'@'%' IDENTIFIED BY 'your_password';
GRANT ALL PRIVILEGES ON gnc_database.* TO 'gnc_user'@'%';
FLUSH PRIVILEGES;
```

- [ ] **Step 3: 配置环境变量**

创建或编辑 `web/server/.env`:

```env
MYSQL_HOST=your-mysql-server.com
MYSQL_PORT=3306
MYSQL_USER=gnc_user
MYSQL_PASSWORD=your_password
MYSQL_DATABASE=gnc_database
```

- [ ] **Step 4: 启动 Web 服务（初始化表）**

```bash
cd web/server
npm start
```

Expected: 看到 "MySQL database initialized" 消息，表创建成功

停止服务 (Ctrl+C)

- [ ] **Step 5: 执行迁移脚本**

```bash
cd web/server
node src/db/migrate/migrate-to-mysql.js ~/.gnc/data/gnc.db
```

Expected: 迁移成功，看到记录计数

- [ ] **Step 6: 验证迁移结果**

检查迁移输出的验证报告，确保数据一致。

- [ ] **Step 7: 重启 Web 服务**

```bash
cd web/server
npm start
```

- [ ] **Step 8: 测试 API 端点**

```bash
# 测试配置列表
curl http://localhost:3001/api/configs

# 测试工作区列表
curl http://localhost:3001/api/workspaces

# 测试统计
curl http://localhost:3001/api/stats/summary
```

Expected: 返回正确数据

- [ ] **Step 9: 提交 .env.example（不提交实际 .env）**

```bash
cd D:/GenericNodeConsole
echo "web/server/.env" >> .gitignore
git add .gitignore
git commit -m "chore: add .env to gitignore"
```

---

## Task 11: 清理和文档更新

**Files:**
- Delete: `web/server/src/db/sqlite.js` (保留备份)
- Delete: `web/server/src/db/gnc-schema.sql`
- Delete: `web/server/src/db/proxy-schema.sql`
- Modify: `web/server/package.json`

- [ ] **Step 1: 重命名旧文件为备份**

```bash
cd web/server/src/db
mv sqlite.js sqlite.js.bak
mv gnc-schema.sql gnc-schema.sql.bak
mv proxy-schema.sql proxy-schema.sql.bak
```

- [ ] **Step 2: 从 package.json 移除 sql.js**

```bash
cd web/server
npm uninstall sql.js
```

- [ ] **Step 3: 更新 README**

在项目 README 中添加数据库配置说明:

```markdown
## 数据库配置

项目使用 MySQL 数据库存储数据。

### 环境变量

复制 `.env.example` 到 `.env` 并配置：

```env
MYSQL_HOST=localhost
MYSQL_PORT=3306
MYSQL_USER=gnc_user
MYSQL_PASSWORD=your_password
MYSQL_DATABASE=gnc_database
```

### 初始化

首次启动时会自动创建表结构。如需从 SQLite 迁移数据：

```bash
node src/db/migrate/migrate-to-mysql.js ~/.gnc/data/gnc.db
```
```

- [ ] **Step 4: 运行完整测试套件**

```bash
cd web/server
npm test
```

Expected: 所有测试通过

- [ ] **Step 5: 提交清理变更**

```bash
cd D:/GenericNodeConsole
git add web/server/src/db/sqlite.js.bak web/server/src/db/gnc-schema.sql.bak web/server/src/db/proxy-schema.sql.bak
git add web/server/package.json web/server/README.md
git commit -m "chore: remove SQLite dependencies and update documentation"
```

---

## Task 12: 最终验证和回滚计划

- [ ] **Step 1: 完整回归测试**

测试所有功能:
- [ ] 配置管理 (创建、读取、更新、删除)
- [ ] 工作区管理 (创建、读取、更新、删除)
- [ ] Token 统计 (记录、查询)
- [ ] 预算管理 (设置、检查)
- [ ] 对话统计 (记录、查询)

- [ ] **Step 2: 性能对比**

对比迁移前后的响应时间，确保性能没有下降。

- [ ] **Step 3: 备份 SQLite 数据**

```bash
cp ~/.gnc/data/gnc.db ~/.gnc/data/gnc.db.backup
```

- [ ] **Step 4: 记录回滚步骤**

如果需要回滚:

```bash
# 1. 恢复代码
git checkout <commit-before-migration>

# 2. 恢复依赖
cd web/server
npm uninstall mysql2
npm install sql.js

# 3. 恢复数据（如果需要）
cp ~/.gnc/data/gnc.db.backup ~/.gnc/data/gnc.db

# 4. 重启服务
npm start
```

- [ ] **Step 5: 最终提交**

```bash
cd D:/GenericNodeConsole
git add .
git commit -m "feat: complete MySQL database migration"
```

---

## 完成检查清单

- [ ] 所有测试通过
- [ ] 数据迁移完成并验证
- [ ] API 端点正常工作
- [ ] 文档已更新
- [ ] 备份已创建
- [ ] 回滚计划已记录

---

## 参考资料

- MySQL 语法文档: https://dev.mysql.com/doc/
- mysql2 文档: https://github.com/sidorares/node-mysql2
- SQLite 到 MySQL 迁移指南: 项目内 docs/superpowers/specs/2026-04-03-mysql-database-migration-design.md
