# GNC SQLite 存储实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**目标：** 将 GNC 配置管理系统的 CONFIG 和 WORKSPACES 模块从 JSON 文件存储迁移到 SQLite 数据库，简化数据管理并提高查询效率。

**架构：** 采用统一数据库方案，创建 GNCDB 类管理数据库连接，ConfigDB 和 WorkspaceDB 服务类提供 CRUD 操作，ConfigBuilder 负责动态合并基础模板与数据库配置。

**技术栈：** SQLite (better-sqlite3), Node.js ES modules, node:test 测试框架

---

## 范围检查

✅ **单一计划** - 虽然包含 CONFIG 和 WORKSPACES 两个模块，但它们共享数据库基础设施（GNCDB、Schema），且功能密切相关（外键关联），适合在一个实现计划中完成。

---

## 文件结构

### 新建文件

| 文件路径 | 职责 |
|---------|------|
| `cli/src/services/gnc-db.mjs` | 统一数据库管理类，处理连接、性能优化、恢复机制 |
| `cli/src/services/config-db.mjs` | 配置数据库服务，提供 configs 表 CRUD 操作 |
| `cli/src/services/workspace-db.mjs` | 工作区数据库服务，提供 workspaces 表 CRUD 操作 |
| `cli/src/services/config-builder.mjs` | 配置构建器，动态合并模板和数据库配置 |
| `cli/src/templates/base-config.mjs` | 基础配置模板，包含固定的 Claude Code 设置 |
| `cli/src/scripts/migrate-configs.mjs` | 迁移脚本，将现有 JSON 配置导入数据库 |
| `web/server/src/db/gnc-schema.sql` | 数据库 Schema 定义 |
| `cli/src/tests/config-db.test.mjs` | ConfigDB 单元测试 |
| `cli/src/tests/workspace-db.test.mjs` | WorkspaceDB 单元测试 |
| `cli/src/tests/config-builder.test.mjs` | ConfigBuilder 单元测试 |

### 修改文件

| 文件路径 | 修改内容 |
|---------|---------|
| `cli/src/services/config-store.mjs` | 更新以使用新的数据库服务，保持现有接口 |
| `cli/src/platform/index.mjs` | 添加 `getNodePath()` 方法 |

---

## 任务分解

### Task 1: 创建数据库 Schema 文件

**Files:**
- Create: `web/server/src/db/gnc-schema.sql`

- [ ] **Step 1: 创建 Schema 文件**

```sql
-- web/server/src/db/gnc-schema.sql
-- GNC 统一数据库 Schema

-- 配置表
CREATE TABLE IF NOT EXISTS configs (
  id TEXT NOT NULL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  website TEXT,
  auth_token TEXT NOT NULL,
  base_url TEXT NOT NULL,
  haiku_model TEXT,
  opus_model TEXT,
  sonnet_model TEXT,
  reasoning_model TEXT,
  default_model TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now')),
  updated_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_configs_name ON configs(name);
CREATE INDEX IF NOT EXISTS idx_configs_provider ON configs(id);
CREATE INDEX IF NOT EXISTS idx_configs_updated ON configs(updated_at DESC);

-- 默认配置表
CREATE TABLE IF NOT EXISTS default_config (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  config_name TEXT NOT NULL UNIQUE,
  updated_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now')),
  FOREIGN KEY (config_name) REFERENCES configs(name) ON DELETE SET NULL
);

CREATE TRIGGER IF NOT EXISTS prevent_multiple_defaults
BEFORE INSERT ON default_config
WHEN (SELECT COUNT(*) FROM default_config) >= 1
BEGIN
  SELECT RAISE(ABORT, 'Only one default config allowed');
END;

-- 工作区表
CREATE TABLE IF NOT EXISTS workspaces (
  id TEXT NOT NULL PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT NOT NULL UNIQUE,
  shell TEXT NOT NULL DEFAULT 'powershell',
  description TEXT,
  config_name TEXT,
  is_active INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now')),
  updated_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now')),
  FOREIGN KEY (config_name) REFERENCES configs(name) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_workspaces_path ON workspaces(path);
CREATE INDEX IF NOT EXISTS idx_workspaces_active ON workspaces(is_active);
```

- [ ] **Step 2: 创建必要的目录结构**

Run: `mkdir -p web/server/src/db`

- [ ] **Step 3: 验证文件创建**

Run: `cat web/server/src/db/gnc-schema.sql`
Expected: 显示完整的 SQL schema 内容

- [ ] **Step 4: 提交**

```bash
git add web/server/src/db/gnc-schema.sql
git commit -m "feat: add GNC database schema"
```

---

### Task 2: 扩展 platform 模块

**Files:**
- Modify: `cli/src/platform/index.mjs`

- [ ] **Step 1: 读取现有 platform 模块**

Run: `cat cli/src/platform/index.mjs`
Expected: 了解现有导出函数结构

- [ ] **Step 2: 添加 getNodePath 方法**

在 platform 函数返回对象中添加：

```javascript
// cli/src/platform/index.mjs
export function platform() {
  const os = require('os');
  const { execSync } = require('child_process');

  // ... 现有代码 ...

  return {
    // ... 现有返回值 ...
    getNodePath: () => {
      try {
        if (os.platform() === 'win32') {
          return execSync('where node', { encoding: 'utf-8' }).trim();
        } else {
          return execSync('which node', { encoding: 'utf-8' }).trim();
        }
      } catch {
        return 'node'; // fallback
      }
    }
  };
}
```

- [ ] **Step 3: 测试方法（手动验证）**

Run: `node -e "import('./cli/src/platform/index.mjs').then(m => console.log(m.platform().getNodePath()))"`
Expected: 输出 node 可执行文件的完整路径

- [ ] **Step 4: 提交**

```bash
git add cli/src/platform/index.mjs
git commit -m "feat: add getNodePath method to platform module"
```

---

### Task 3: 创建基础配置模板

**Files:**
- Create: `cli/src/templates/base-config.mjs`

- [ ] **Step 1: 创建模板文件**

```javascript
// cli/src/templates/base-config.mjs
export const BASE_CONFIG_TEMPLATE = {
  "$schema": "https://json.schemastore.org/claude-code-settings.json",
  "alwaysThinkingEnabled": true,
  "autoMemoryEnabled": true,
  "enabledPlugins": {
    "claude-hud@claude-hud": true,
    "code-simplifier@claude-plugins-official": true,
    "context7@claude-plugins-official": true,
    "frontend-design@claude-plugins-official": true,
    "glm-plan-usage@zai-coding-plugins": true,
    "jdtls-lsp@claude-plugins-official": true,
    "php-lsp@claude-plugins-official": true,
    "playwright@claude-plugins-official": true,
    "superpowers@superpowers-marketplace": true,
    "typescript-lsp@claude-plugins-official": true,
    "ui-ux-pro-max@ui-ux-pro-max-skill": true
  },
  "env": {
    "CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC": "1",
    "DISABLE_ERROR_REPORTING": "1",
    "DISABLE_TELEMETRY": "1",
    "MCP_TIMEOUT": "60000"
  },
  "hooks": {
    "Notification": [{
      "hooks": [{
        "type": "command",
        "command": "{{GNC_HOOK_NOTIFY}}"
      }]
    }],
    "Stop": [{
      "hooks": [{
        "type": "command",
        "command": "{{GNC_HOOK_NOTIFY}}"
      }]
    }]
  },
  "includeCoAuthoredBy": false,
  "outputStyle": "engineer-professional",
  "permissions": {
    "allow": [
      "Bash", "BashOutput", "Edit", "Glob", "Grep", "KillShell",
      "NotebookEdit", "Read", "SlashCommand", "Task", "TodoWrite",
      "WebFetch", "WebSearch", "Write", "mcp__ide", "mcp__exa",
      "mcp__context7", "mcp__mcp-deepwiki", "mcp__Playwright",
      "mcp__spec-workflow", "mcp__open-websearch", "mcp__serena",
      "mcp__mastergo-magic-mcp", "mcp__chrome-devtools", "mcp__pencil"
    ],
    "deny": [
      "Bash(rm:*)", "Bash(wget:*)", "Bash(ssh:*)", "Bash(scp:*)",
      "Read(./.env)", "Read(./secrets/**)"
    ]
  },
  "statusLine": {
    "command": "{{GNC_HUD_COMMAND}}",
    "padding": 0,
    "type": "command"
  }
};
```

- [ ] **Step 2: 创建必要的目录**

Run: `mkdir -p cli/src/templates`

- [ ] **Step 3: 验证模板语法**

Run: `node -e "import('./cli/src/templates/base-config.mjs').then(m => console.log('Valid JSON:', JSON.stringify(m.BASE_CONFIG_TEMPLATE, null, 2).substring(0, 100)))"`
Expected: 输出前 100 字符，确认模板可导入

- [ ] **Step 4: 提交**

```bash
git add cli/src/templates/base-config.mjs
git commit -m "feat: add base configuration template"
```

---

### Task 4: 创建 GNCDB 统一数据库类

**Files:**
- Create: `cli/src/services/gnc-db.mjs`
- Test: `cli/src/tests/gnc-db.test.mjs`

- [ ] **Step 1: 编写失败的测试**

```javascript
// cli/src/tests/gnc-db.test.mjs
import { describe, it, beforeEach, afterEach } from 'node:test';
import { strict as assert } from 'node:assert';
import { GNCDB } from '../services/gnc-db.mjs';
import { unlinkSync, existsSync } from 'fs';

describe('GNCDB', () => {
  let db;
  const testDbPath = 'test-gnc.db';

  beforeEach(() => {
    // 清理旧测试数据库
    if (existsSync(testDbPath)) {
      unlinkSync(testDbPath);
    }
  });

  afterEach(() => {
    if (db) {
      db.close();
    }
    // 清理测试数据库
    if (existsSync(testDbPath)) {
      unlinkSync(testDbPath);
    }
  });

  it('应该创建数据库并初始化表', () => {
    db = new GNCDB(testDbPath);

    // 验证表是否创建
    const tables = db.db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
    const tableNames = tables.map(t => t.name);

    assert.ok(tableNames.includes('configs'), 'configs 表应该存在');
    assert.ok(tableNames.includes('workspaces'), 'workspaces 表应该存在');
    assert.ok(tableNames.includes('default_config'), 'default_config 表应该存在');
  });

  it('应该配置性能优化参数', () => {
    db = new GNCDB(testDbPath);

    const journalMode = db.db.pragma('journal_mode', { simple: true });
    const synchronous = db.db.pragma('synchronous', { simple: true });

    assert.equal(journalMode, 'wal', '应该使用 WAL 模式');
    assert.equal(synchronous, 1, 'synchronous 应该是 NORMAL (1)');
  });

  it('应该正确关闭数据库连接', () => {
    db = new GNCDB(testDbPath);
    db.close();

    // 尝试查询应该失败
    assert.throws(() => {
      db.db.prepare('SELECT 1').get();
    });
  });
});
```

- [ ] **Step 2: 运行测试验证失败**

Run: `cd cli && node --test src/tests/gnc-db.test.mjs`
Expected: FAIL - "GNCDB not defined"

- [ ] **Step 3: 实现 GNCDB 类**

```javascript
// cli/src/services/gnc-db.mjs
import Database from 'better-sqlite3';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { existsSync, mkdirSync, readFileSync } from 'fs';
import { platform } from '../platform/index.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export class GNCDB {
  constructor(dbPath = null) {
    if (dbPath) {
      this.db = new Database(dbPath);
    } else {
      const configDir = platform().getConfigDir();
      const dbDir = join(configDir, 'data');

      if (!existsSync(dbDir)) {
        mkdirSync(dbDir, { recursive: true });
      }

      this.db = new Database(join(dbDir, 'gnc.db'));
    }

    this.configurePerformance();
    this.setupRecovery();
    this.initializeTables();
  }

  configurePerformance() {
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('synchronous = NORMAL');
    this.db.pragma('cache_size = -64000');
    this.db.pragma('temp_store = MEMORY');
    this.db.pragma('mmap_size = 30000000000');
    this.db.pragma('page_size = 4096');
  }

  setupRecovery() {
    try {
      this.db.pragma('wal_checkpoint(TRUNCATE)');
    } catch (error) {
      console.warn('[GNCDB] WAL checkpoint failed:', error.message);
      try {
        this.db.exec('VACUUM');
        console.log('[GNCDB] Database recovered successfully');
      } catch (recoveryError) {
        console.error('[GNCDB] Database recovery failed:', recoveryError.message);
        throw new Error('Failed to recover database');
      }
    }
    this.startCheckpointInterval();
  }

  startCheckpointInterval() {
    const CHECKPOINT_INTERVAL = 5 * 60 * 1000;

    this._checkpointTimer = setInterval(() => {
      try {
        this.db.pragma('wal_checkpoint(PASSIVE)');
      } catch (error) {
        console.warn('[GNCDB] Periodic checkpoint failed:', error.message);
      }
    }, CHECKPOINT_INTERVAL);
  }

  initializeTables() {
    const schemaPath = join(__dirname, '../../../web/server/src/db/gnc-schema.sql');
    try {
      const schema = readFileSync(schemaPath, 'utf-8');
      this.db.exec(schema);
    } catch (error) {
      console.error('[GNCDB] Schema load failed:', error.message);
      throw error;
    }
  }

  close() {
    if (this._checkpointTimer) {
      clearInterval(this._checkpointTimer);
    }
    if (this.db) {
      this.db.close();
    }
  }
}
```

- [ ] **Step 4: 运行测试验证通过**

Run: `cd cli && node --test src/tests/gnc-db.test.mjs`
Expected: PASS - 所有测试通过

- [ ] **Step 5: 提交**

```bash
git add cli/src/services/gnc-db.mjs cli/src/tests/gnc-db.test.mjs
git commit -m "feat: add GNCDB unified database class with tests"
```

---

### Task 5: 创建 ConfigDB 服务类

**Files:**
- Create: `cli/src/services/config-db.mjs`
- Test: `cli/src/tests/config-db.test.mjs`

- [ ] **Step 1: 编写失败的测试**

```javascript
// cli/src/tests/config-db.test.mjs
import { describe, it, beforeEach, afterEach } from 'node:test';
import { strict as assert } from 'node:assert';
import { GNCDB } from '../services/gnc-db.mjs';
import { ConfigDB } from '../services/config-db.mjs';

describe('ConfigDB', () => {
  let gncDB;
  let configDB;

  beforeEach(() => {
    gncDB = new GNCDB(':memory:');
    configDB = new ConfigDB(gncDB.db);
  });

  afterEach(() => {
    gncDB.close();
  });

  it('应该创建新配置', () => {
    const config = {
      id: 'test-provider',
      name: 'test-config',
      display_name: 'Test Config',
      website: 'https://example.com',
      auth_token: 'test-token',
      base_url: 'https://api.example.com',
      default_model: 'test-model'
    };

    const result = configDB.create(config);
    assert.ok(result.changes > 0);

    const retrieved = configDB.getByName('test-config');
    assert.equal(retrieved.name, 'test-config');
    assert.equal(retrieved.display_name, 'Test Config');
  });

  it('应该获取所有配置', () => {
    configDB.create({
      name: 'config1',
      display_name: 'Config 1',
      auth_token: 'token1',
      base_url: 'url1',
      default_model: 'model1'
    });

    configDB.create({
      name: 'config2',
      display_name: 'Config 2',
      auth_token: 'token2',
      base_url: 'url2',
      default_model: 'model2'
    });

    const configs = configDB.getAll();
    assert.equal(configs.length, 2);
  });

  it('应该更新配置', () => {
    configDB.create({
      name: 'test',
      display_name: 'Old Name',
      auth_token: 'token',
      base_url: 'url',
      default_model: 'model'
    });

    configDB.update('test', {
      display_name: 'New Name',
      auth_token: 'new-token',
      base_url: 'new-url',
      default_model: 'new-model'
    });

    const updated = configDB.getByName('test');
    assert.equal(updated.display_name, 'New Name');
    assert.equal(updated.auth_token, 'new-token');
  });

  it('应该删除配置', () => {
    configDB.create({
      name: 'test',
      display_name: 'Test',
      auth_token: 'token',
      base_url: 'url',
      default_model: 'model'
    });

    let exists = configDB.getByName('test');
    assert.ok(exists);

    configDB.delete('test');
    exists = configDB.getByName('test');
    assert.ok(!exists);
  });

  it('应该设置和获取默认配置', () => {
    configDB.create({
      name: 'test',
      display_name: 'Test',
      auth_token: 'token',
      base_url: 'url',
      default_model: 'model'
    });

    configDB.setDefault('test');
    const def = configDB.getDefault();
    assert.equal(def.name, 'test');
  });

  it('应该阻止配置名称重复', () => {
    configDB.create({
      name: 'test',
      display_name: 'Test',
      auth_token: 'token',
      base_url: 'url',
      default_model: 'model'
    });

    assert.throws(() => {
      configDB.create({
        name: 'test',
        display_name: 'Test 2',
        auth_token: 'token2',
        base_url: 'url2',
        default_model: 'model2'
      });
    });
  });
});
```

- [ ] **Step 2: 运行测试验证失败**

Run: `cd cli && node --test src/tests/config-db.test.mjs`
Expected: FAIL - "ConfigDB not defined"

- [ ] **Step 3: 实现 ConfigDB 类**

```javascript
// cli/src/services/config-db.mjs
import { randomUUID } from 'crypto';

export class ConfigDB {
  constructor(db) {
    this.db = db;
  }

  getAll() {
    const stmt = this.db.prepare(`
      SELECT id, name, display_name, website, default_model, created_at, updated_at
      FROM configs
      ORDER BY updated_at DESC
    `);
    return stmt.all();
  }

  getByName(name) {
    const stmt = this.db.prepare('SELECT * FROM configs WHERE name = ?');
    return stmt.get(name);
  }

  create(config) {
    const stmt = this.db.prepare(`
      INSERT INTO configs (
        id, name, display_name, website, auth_token, base_url,
        haiku_model, opus_model, sonnet_model, reasoning_model, default_model
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    return stmt.run(
      config.id || randomUUID(),
      config.name,
      config.display_name,
      config.website || null,
      config.auth_token,
      config.base_url,
      config.haiku_model || null,
      config.opus_model || null,
      config.sonnet_model || null,
      config.reasoning_model || null,
      config.default_model
    );
  }

  update(name, config) {
    const stmt = this.db.prepare(`
      UPDATE configs SET
        display_name = ?,
        website = ?,
        auth_token = ?,
        base_url = ?,
        haiku_model = ?,
        opus_model = ?,
        sonnet_model = ?,
        reasoning_model = ?,
        default_model = ?,
        updated_at = strftime('%s', 'now')
      WHERE name = ?
    `);
    return stmt.run(
      config.display_name,
      config.website || null,
      config.auth_token,
      config.base_url,
      config.haiku_model || null,
      config.opus_model || null,
      config.sonnet_model || null,
      config.reasoning_model || null,
      config.default_model,
      name
    );
  }

  delete(name) {
    const stmt = this.db.prepare('DELETE FROM configs WHERE name = ?');
    return stmt.run(name);
  }

  setDefault(name) {
    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO default_config (id, config_name, updated_at)
      VALUES (1, ?, strftime('%s', 'now'))
    `);
    return stmt.run(name);
  }

  getDefault() {
    const stmt = this.db.prepare(`
      SELECT c.* FROM configs c
      INNER JOIN default_config d ON c.name = d.config_name
    `);
    return stmt.get();
  }
}
```

- [ ] **Step 4: 运行测试验证通过**

Run: `cd cli && node --test src/tests/config-db.test.mjs`
Expected: PASS - 所有测试通过

- [ ] **Step 5: 提交**

```bash
git add cli/src/services/config-db.mjs cli/src/tests/config-db.test.mjs
git commit -m "feat: add ConfigDB service with full CRUD operations"
```

---

### Task 6: 创建 WorkspaceDB 服务类

**Files:**
- Create: `cli/src/services/workspace-db.mjs`
- Test: `cli/src/tests/workspace-db.test.mjs`

- [ ] **Step 1: 编写失败的测试**

```javascript
// cli/src/tests/workspace-db.test.mjs
import { describe, it, beforeEach, afterEach } from 'node:test';
import { strict as assert } from 'node:assert';
import { GNCDB } from '../services/gnc-db.mjs';
import { WorkspaceDB } from '../services/workspace-db.mjs';

describe('WorkspaceDB', () => {
  let gncDB;
  let workspaceDB;

  beforeEach(() => {
    gncDB = new GNCDB(':memory:');
    workspaceDB = new WorkspaceDB(gncDB.db);
  });

  afterEach(() => {
    gncDB.close();
  });

  it('应该创建新工作区', () => {
    const workspace = {
      name: 'test-workspace',
      path: 'D:/test',
      shell: 'powershell',
      description: 'Test workspace'
    };

    const result = workspaceDB.create(workspace);
    assert.ok(result.changes > 0);

    const retrieved = workspaceDB.getByPath('D:/test');
    assert.equal(retrieved.name, 'test-workspace');
  });

  it('应该获取所有工作区', () => {
    workspaceDB.create({ name: 'ws1', path: 'D:/ws1' });
    workspaceDB.create({ name: 'ws2', path: 'D:/ws2' });

    const workspaces = workspaceDB.getAll();
    assert.equal(workspaces.length, 2);
  });

  it('应该根据ID获取工作区', () => {
    const created = workspaceDB.create({
      name: 'test',
      path: 'D:/test',
      shell: 'bash'
    });

    const retrieved = workspaceDB.getById(created.lastInsertRowid);
    assert.equal(retrieved.name, 'test');
  });

  it('应该更新工作区', () => {
    workspaceDB.create({
      id: 'test-id',
      name: 'Old Name',
      path: 'D:/test',
      shell: 'powershell'
    });

    workspaceDB.update('test-id', {
      name: 'New Name',
      shell: 'bash'
    });

    const updated = workspaceDB.getById('test-id');
    assert.equal(updated.name, 'New Name');
    assert.equal(updated.shell, 'bash');
  });

  it('应该删除工作区', () => {
    workspaceDB.create({
      id: 'test-id',
      name: 'test',
      path: 'D:/test'
    });

    let exists = workspaceDB.getById('test-id');
    assert.ok(exists);

    workspaceDB.delete('test-id');
    exists = workspaceDB.getById('test-id');
    assert.ok(!exists);
  });

  it('应该设置和获取激活工作区', () => {
    workspaceDB.create({
      id: 'test-id',
      name: 'test',
      path: 'D:/test',
      is_active: 0
    });

    workspaceDB.setActive('test-id', true);
    const active = workspaceDB.getActive();
    assert.equal(active.length, 1);
    assert.equal(active[0].id, 'test-id');
  });

  it('应该阻止路径重复', () => {
    workspaceDB.create({
      id: 'id1',
      name: 'ws1',
      path: 'D:/test'
    });

    assert.throws(() => {
      workspaceDB.create({
        id: 'id2',
        name: 'ws2',
        path: 'D:/test'
      });
    });
  });
});
```

- [ ] **Step 2: 运行测试验证失败**

Run: `cd cli && node --test src/tests/workspace-db.test.mjs`
Expected: FAIL - "WorkspaceDB not defined"

- [ ] **Step 3: 实现 WorkspaceDB 类**

```javascript
// cli/src/services/workspace-db.mjs
import { randomUUID } from 'crypto';

export class WorkspaceDB {
  constructor(db) {
    this.db = db;
  }

  getAll() {
    const stmt = this.db.prepare('SELECT * FROM workspaces ORDER BY updated_at DESC');
    return stmt.all();
  }

  getByPath(path) {
    const stmt = this.db.prepare('SELECT * FROM workspaces WHERE path = ?');
    return stmt.get(path);
  }

  getById(id) {
    const stmt = this.db.prepare('SELECT * FROM workspaces WHERE id = ?');
    return stmt.get(id);
  }

  create(workspace) {
    const stmt = this.db.prepare(`
      INSERT INTO workspaces (id, name, path, shell, description, config_name, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    return stmt.run(
      workspace.id || randomUUID(),
      workspace.name,
      workspace.path,
      workspace.shell || 'powershell',
      workspace.description || null,
      workspace.config_name || null,
      workspace.is_active || 0
    );
  }

  update(id, workspace) {
    const stmt = this.db.prepare(`
      UPDATE workspaces SET
        name = ?,
        shell = ?,
        description = ?,
        config_name = ?,
        updated_at = strftime('%s', 'now')
      WHERE id = ?
    `);
    return stmt.run(
      workspace.name,
      workspace.shell || 'powershell',
      workspace.description || null,
      workspace.config_name || null,
      id
    );
  }

  delete(id) {
    const stmt = this.db.prepare('DELETE FROM workspaces WHERE id = ?');
    return stmt.run(id);
  }

  setActive(id, isActive) {
    const stmt = this.db.prepare('UPDATE workspaces SET is_active = ? WHERE id = ?');
    return stmt.run(isActive ? 1 : 0, id);
  }

  getActive() {
    const stmt = this.db.prepare('SELECT * FROM workspaces WHERE is_active = 1');
    return stmt.all();
  }
}
```

- [ ] **Step 4: 运行测试验证通过**

Run: `cd cli && node --test src/tests/workspace-db.test.mjs`
Expected: PASS - 所有测试通过

- [ ] **Step 5: 提交**

```bash
git add cli/src/services/workspace-db.mjs cli/src/tests/workspace-db.test.mjs
git commit -m "feat: add WorkspaceDB service with full CRUD operations"
```

---

### Task 7: 创建 ConfigBuilder 配置构建器

**Files:**
- Create: `cli/src/services/config-builder.mjs`
- Test: `cli/src/tests/config-builder.test.mjs`

- [ ] **Step 1: 编写失败的测试**

```javascript
// cli/src/tests/config-builder.test.mjs
import { describe, it } from 'node:test';
import { strict as assert } from 'node:assert';
import { ConfigBuilder } from '../services/config-builder.mjs';

describe('ConfigBuilder', () => {
  it('应该正确合并配置', () => {
    const dbConfig = {
      auth_token: 'test-token',
      base_url: 'https://api.test.com',
      haiku_model: 'haiku-1',
      opus_model: 'opus-1',
      sonnet_model: 'sonnet-1',
      reasoning_model: 'reasoning-1',
      default_model: 'test-model'
    };

    const config = ConfigBuilder.buildConfig(dbConfig);

    assert.equal(config.env.ANTHROPIC_AUTH_TOKEN, 'test-token');
    assert.equal(config.env.ANTHROPIC_BASE_URL, 'https://api.test.com');
    assert.equal(config.env.ANTHROPIC_DEFAULT_HAIKU_MODEL, 'haiku-1');
    assert.equal(config.env.ANTHROPIC_DEFAULT_OPUS_MODEL, 'opus-1');
    assert.equal(config.env.ANTHROPIC_DEFAULT_SONNET_MODEL, 'sonnet-1');
    assert.equal(config.env.ANTHROPIC_REASONING_MODEL, 'reasoning-1');
    assert.equal(config.env.ANTHROPIC_MODEL, 'test-model');
    assert.equal(config.model, 'test-model');
  });

  it('应该处理可选模型字段为空', () => {
    const dbConfig = {
      auth_token: 'token',
      base_url: 'url',
      default_model: 'model'
    };

    const config = ConfigBuilder.buildConfig(dbConfig);

    assert.equal(config.env.ANTHROPIC_DEFAULT_HAIKU_MODEL, '');
    assert.equal(config.env.ANTHROPIC_DEFAULT_OPUS_MODEL, '');
    assert.equal(config.env.ANTHROPIC_DEFAULT_SONNET_MODEL, '');
    assert.equal(config.env.ANTHROPIC_REASONING_MODEL, '');
  });

  it('应该验证配置完整性', () => {
    const valid = {
      auth_token: 'token',
      base_url: 'url',
      default_model: 'model'
    };

    const validResult = ConfigBuilder.validateConfig(valid);
    assert.equal(validResult.valid, true);
    assert.equal(validResult.errors.length, 0);

    const invalid = { auth_token: 'token' };
    const invalidResult = ConfigBuilder.validateConfig(invalid);
    assert.equal(invalidResult.valid, false);
    assert.ok(invalidResult.errors.length > 0);
    assert.ok(invalidResult.errors.includes('base_url is required'));
  });

  it('应该替换动态路径占位符', () => {
    const dbConfig = {
      auth_token: 'token',
      base_url: 'url',
      default_model: 'model'
    };

    const config = ConfigBuilder.buildConfig(dbConfig);

    assert.ok(config.hooks.Notification[0].hooks[0].command.includes('powershell'));
    assert.ok(config.hooks.Notification[0].hooks[0].command.includes('{{cwd}}'));
    assert.ok(config.hooks.Stop[0].hooks[0].command.includes('powershell'));
    assert.ok(config.statusLine.command.length > 0);
  });

  it('应该获取环境变量映射', () => {
    const dbConfig = {
      auth_token: 'token123',
      base_url: 'https://api.example.com',
      haiku_model: 'h-1',
      opus_model: 'o-1',
      sonnet_model: 's-1',
      reasoning_model: 'r-1',
      default_model: 'default'
    };

    const env = ConfigBuilder.getEnvVars(dbConfig);

    assert.equal(env.ANTHROPIC_AUTH_TOKEN, 'token123');
    assert.equal(env.ANTHROPIC_BASE_URL, 'https://api.example.com');
    assert.equal(env.ANTHROPIC_DEFAULT_HAIKU_MODEL, 'h-1');
    assert.equal(env.ANTHROPIC_DEFAULT_OPUS_MODEL, 'o-1');
    assert.equal(env.ANTHROPIC_DEFAULT_SONNET_MODEL, 's-1');
    assert.equal(env.ANTHROPIC_REASONING_MODEL, 'r-1');
    assert.equal(env.ANTHROPIC_MODEL, 'default');
  });
});
```

- [ ] **Step 2: 运行测试验证失败**

Run: `cd cli && node --test src/tests/config-builder.test.mjs`
Expected: FAIL - "ConfigBuilder not defined"

- [ ] **Step 3: 实现 ConfigBuilder 类**

```javascript
// cli/src/services/config-builder.mjs
import { BASE_CONFIG_TEMPLATE } from '../templates/base-config.mjs';
import { platform } from '../platform/index.mjs';

export class ConfigBuilder {
  static buildHooksPaths() {
    const configDir = platform().getConfigDir();
    const nodePath = platform().getNodePath();

    return {
      '{{GNC_HOOK_NOTIFY}}': `powershell -ExecutionPolicy Bypass -File "${configDir}/scripts/notify-hook.ps1" -Workspace {{cwd}}`,
      '{{GNC_HUD_COMMAND}}': `"${nodePath}" "${configDir}/plugins/cache/claude-hud/claude-hud/0.0.7/dist/index.js"`
    };
  }

  static replacePlaceholders(config, replacements) {
    const configStr = JSON.stringify(config);
    let replaced = configStr;

    for (const [placeholder, value] of Object.entries(replacements)) {
      replaced = replaced.replaceAll(placeholder, value);
    }

    return JSON.parse(replaced);
  }

  static buildConfig(dbConfig) {
    const config = JSON.parse(JSON.stringify(BASE_CONFIG_TEMPLATE));

    // 合并环境变量
    config.env = {
      ...config.env,
      'ANTHROPIC_AUTH_TOKEN': dbConfig.auth_token,
      'ANTHROPIC_BASE_URL': dbConfig.base_url,
      'ANTHROPIC_DEFAULT_HAIKU_MODEL': dbConfig.haiku_model || '',
      'ANTHROPIC_DEFAULT_OPUS_MODEL': dbConfig.opus_model || '',
      'ANTHROPIC_DEFAULT_SONNET_MODEL': dbConfig.sonnet_model || '',
      'ANTHROPIC_REASONING_MODEL': dbConfig.reasoning_model || '',
      'ANTHROPIC_MODEL': dbConfig.default_model
    };

    // 设置模型
    config.model = dbConfig.default_model;

    // 替换动态路径占位符
    const hooksPaths = this.buildHooksPaths();
    config = this.replacePlaceholders(config, hooksPaths);

    return config;
  }

  static getEnvVars(dbConfig) {
    return {
      'ANTHROPIC_AUTH_TOKEN': dbConfig.auth_token,
      'ANTHROPIC_BASE_URL': dbConfig.base_url,
      'ANTHROPIC_DEFAULT_HAIKU_MODEL': dbConfig.haiku_model || '',
      'ANTHROPIC_DEFAULT_OPUS_MODEL': dbConfig.opus_model || '',
      'ANTHROPIC_DEFAULT_SONNET_MODEL': dbConfig.sonnet_model || '',
      'ANTHROPIC_REASONING_MODEL': dbConfig.reasoning_model || '',
      'ANTHROPIC_MODEL': dbConfig.default_model
    };
  }

  static validateConfig(dbConfig) {
    const errors = [];

    if (!dbConfig.auth_token) {
      errors.push('auth_token is required');
    }
    if (!dbConfig.base_url) {
      errors.push('base_url is required');
    }
    if (!dbConfig.default_model) {
      errors.push('default_model is required');
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }
}
```

- [ ] **Step 4: 运行测试验证通过**

Run: `cd cli && node --test src/tests/config-builder.test.mjs`
Expected: PASS - 所有测试通过

- [ ] **Step 5: 提交**

```bash
git add cli/src/services/config-builder.mjs cli/src/tests/config-builder.test.mjs
git commit -m "feat: add ConfigBuilder for dynamic config merging"
```

---

### Task 8: 更新 ConfigStore 以使用新的数据库服务

**Files:**
- Modify: `cli/src/services/config-store.mjs`
- Test: `cli/src/tests/config-store.test.mjs`

- [ ] **Step 1: 读取现有 ConfigStore**

Run: `cat cli/src/services/config-store.mjs`
Expected: 了解当前实现

- [ ] **Step 2: 编写测试验证向后兼容**

```javascript
// cli/src/tests/config-store.test.mjs
import { describe, it, beforeEach, afterEach } from 'node:test';
import { strict as assert } from 'node:assert';
import { unlinkSync, existsSync } from 'fs';
import { ConfigStore } from '../services/config-store.mjs';

describe('ConfigStore (Updated)', () => {
  let store;
  const testDbPath = 'test-config-store.db';

  beforeEach(() => {
    if (existsSync(testDbPath)) {
      unlinkSync(testDbPath);
    }
  });

  afterEach(() => {
    if (store) {
      store.close();
    }
    if (existsSync(testDbPath)) {
      unlinkSync(testDbPath);
    }
  });

  it('应该保持 getAll 接口兼容', async () => {
    store = new ConfigStore(testDbPath);

    // 先创建测试配置
    store.configDB.create({
      name: 'test-config',
      display_name: 'Test',
      auth_token: 'token',
      base_url: 'url',
      default_model: 'model'
    });

    const configs = await store.getAll();
    assert.ok(Array.isArray(configs));
    assert.equal(configs[0].name, 'test-config');
    assert.equal(configs[0].model, 'model');
  });

  it('应该保持 get 接口兼容并返回完整配置', async () => {
    store = new ConfigStore(testDbPath);

    store.configDB.create({
      name: 'test',
      display_name: 'Test',
      auth_token: 'test-token',
      base_url: 'https://api.test.com',
      default_model: 'test-model'
    });

    const config = await store.get('test');

    assert.equal(config.model, 'test-model');
    assert.equal(config.env.ANTHROPIC_AUTH_TOKEN, 'test-token');
    assert.equal(config.env.ANTHROPIC_BASE_URL, 'https://api.test.com');
    assert.ok(config.hooks);
    assert.ok(config.permissions);
  });

  it('应该保持 exists 接口兼容', async () => {
    store = new ConfigStore(testDbPath);

    store.configDB.create({
      name: 'test',
      display_name: 'Test',
      auth_token: 'token',
      base_url: 'url',
      default_model: 'model'
    });

    assert.ok(await store.exists('test'));
    assert.ok(!await store.exists('nonexistent'));
  });

  it('应该保持 getDefault 接口兼容', async () => {
    store = new ConfigStore(testDbPath);

    store.configDB.create({
      name: 'test',
      display_name: 'Test',
      auth_token: 'token',
      base_url: 'url',
      default_model: 'model'
    });

    await store.setDefault('test');
    const def = await store.getDefault();
    assert.equal(def, 'test');
  });

  it('应该保持 setDefault 接口兼容', async () => {
    store = new ConfigStore(testDbPath);

    store.configDB.create({
      name: 'config1',
      display_name: 'Config 1',
      auth_token: 'token1',
      base_url: 'url1',
      default_model: 'model1'
    });

    await store.setDefault('config1');
    const def = await store.getDefault();
    assert.equal(def, 'config1');
  });

  it('应该保持 writeTempConfig 接口兼容', async () => {
    store = new ConfigStore(testDbPath);

    const testConfig = { test: 'config' };
    const tmpPath = await store.writeTempConfig(testConfig);

    assert.ok(tmpPath);
    assert.ok(tmpPath.includes('gnc-settings-'));
  });

  it('getDefault 应该返回第一个可用配置作为 fallback', async () => {
    store = new ConfigStore(testDbPath);

    // 不设置默认配置
    store.configDB.create({
      name: 'first-config',
      display_name: 'First',
      auth_token: 'token',
      base_url: 'url',
      default_model: 'model'
    });

    const def = await store.getDefault();
    assert.equal(def, 'first-config');
  });
});
```

- [ ] **Step 3: 运行测试验证失败**

Run: `cd cli && node --test src/tests/config-store.test.mjs`
Expected: FAIL - ConfigStore 需要更新

- [ ] **Step 4: 更新 ConfigStore 实现**

```javascript
// cli/src/services/config-store.mjs
import { writeFile } from 'fs/promises';
import { join } from 'path';
import { GNCDB } from './gnc-db.mjs';
import { ConfigDB } from './config-db.mjs';
import { ConfigBuilder } from './config-builder.mjs';
import { platform } from '../platform/index.mjs';

export class ConfigStore {
  constructor(dbPath = null) {
    this.gncDB = new GNCDB(dbPath);
    this.configDB = new ConfigDB(this.gncDB.db);
    this.configsDir = join(platform().getConfigDir(), 'configs');
    this.defaultFile = join(platform().getConfigDir(), 'default');
  }

  async getAll() {
    const dbConfigs = this.configDB.getAll();
    return dbConfigs.map(cfg => ({
      name: cfg.name,
      model: cfg.default_model
    }));
  }

  async get(name) {
    const dbConfig = this.configDB.getByName(name);
    if (!dbConfig) {
      throw new Error(`配置不存在: ${name}`);
    }
    return ConfigBuilder.buildConfig(dbConfig);
  }

  async exists(name) {
    const config = this.configDB.getByName(name);
    return !!config;
  }

  async getDefault() {
    const config = this.configDB.getDefault();
    if (config) {
      return config.name;
    }
    // 如果没有设置默认配置，返回第一个可用配置
    const all = this.configDB.getAll();
    return all.length > 0 ? all[0].name : null;
  }

  async setDefault(name) {
    this.configDB.setDefault(name);
  }

  async writeTempConfig(config) {
    const { tmpdir } = await import('os');
    const tmpFile = join(tmpdir(), `gnc-settings-${process.pid}.json`);
    await writeFile(tmpFile, JSON.stringify(config, null, 2), 'utf-8');
    return tmpFile;
  }

  close() {
    this.gncDB.close();
  }
}
```

- [ ] **Step 5: 运行测试验证通过**

Run: `cd cli && node --test src/tests/config-store.test.mjs`
Expected: PASS - 所有测试通过

- [ ] **Step 6: 提交**

```bash
git add cli/src/services/config-store.mjs cli/src/tests/config-store.test.mjs
git commit -m "refactor: update ConfigStore to use SQLite backend"
```

---

### Task 9: 创建配置迁移脚本

**Files:**
- Create: `cli/src/scripts/migrate-configs.mjs`

- [ ] **Step 1: 创建迁移脚本**

```javascript
// cli/src/scripts/migrate-configs.mjs
import { readFile, readdir } from 'fs/promises';
import { join } from 'path';
import { GNCDB } from '../services/gnc-db.mjs';
import { ConfigDB } from '../services/config-db.mjs';
import { platform } from '../platform/index.mjs';

// 辅助函数：从配置提取提供商ID
function extractProviderId(json) {
  const baseUrl = json.env?.ANTHROPIC_BASE_URL || '';
  if (baseUrl.includes('bigmodel.cn')) return 'glm';
  if (baseUrl.includes('openai.com')) return 'openai';
  if (baseUrl.includes('aliyuncs.com')) return 'bailian';
  if (baseUrl.includes('stepfun.com')) return 'stepfun';
  return 'custom';
}

// 辅助函数：生成显示名称
function generateDisplayName(json) {
  const model = json.model || json.env?.ANTHROPIC_MODEL || '';
  const provider = extractProviderId(json);
  const names = {
    'glm': '智谱 GLM',
    'openai': 'OpenAI',
    'bailian': '阿里百炼',
    'stepfun': 'StepFun'
  };
  return `${names[provider] || 'Custom'} ${model}`.trim();
}

// 辅助函数：提取官网
function extractWebsite(json) {
  const baseUrl = json.env?.ANTHROPIC_BASE_URL || '';
  try {
    const url = new URL(baseUrl);
    return `${url.protocol}//${url.host}`;
  } catch {
    return null;
  }
}

async function migrateConfigs() {
  const gncDB = new GNCDB();
  const configDB = new ConfigDB(gncDB.db);

  const configsDir = join(platform().getConfigDir(), 'configs');
  const files = await readdir(configsDir);

  console.log(`🔍 扫描配置目录: ${configsDir}`);

  let successCount = 0;
  let skipCount = 0;
  let errorCount = 0;

  for (const file of files) {
    if (!file.endsWith('.json')) continue;

    // 跳过非配置文件
    if (file === 'notifications.json') {
      console.log(`⏭️  跳过: ${file}`);
      skipCount++;
      continue;
    }

    try {
      const content = await readFile(join(configsDir, file), 'utf-8');
      const json = JSON.parse(content);

      const configName = file.replace('.json', '');

      // 检查是否已存在
      const existing = configDB.getByName(configName);
      if (existing) {
        console.log(`⚠️  已存在，跳过: ${configName}`);
        skipCount++;
        continue;
      }

      const config = {
        id: extractProviderId(json),
        name: configName,
        display_name: generateDisplayName(json),
        website: extractWebsite(json),
        auth_token: json.env?.ANTHROPIC_AUTH_TOKEN || '',
        base_url: json.env?.ANTHROPIC_BASE_URL || '',
        haiku_model: json.env?.ANTHROPIC_DEFAULT_HAIKU_MODEL || null,
        opus_model: json.env?.ANTHROPIC_DEFAULT_OPUS_MODEL || null,
        sonnet_model: json.env?.ANTHROPIC_DEFAULT_SONNET_MODEL || null,
        reasoning_model: json.env?.ANTHROPIC_REASONING_MODEL || null,
        default_model: json.model || json.env?.ANTHROPIC_MODEL || 'glm-4.7'
      };

      configDB.create(config);
      console.log(`✅ 已迁移: ${configName} (${config.display_name})`);
      successCount++;

    } catch (err) {
      console.error(`❌ 迁移失败: ${file}`, err.message);
      errorCount++;
    }
  }

  gncDB.close();

  console.log('\n📊 迁移统计:');
  console.log(`   成功: ${successCount}`);
  console.log(`   跳过: ${skipCount}`);
  console.log(`   失败: ${errorCount}`);
  console.log('\n✨ 迁移完成！');
}

migrateConfigs().catch(console.error);
```

- [ ] **Step 2: 创建必要的目录**

Run: `mkdir -p cli/src/scripts`

- [ ] **Step 3: 测试迁移脚本（仅验证语法）**

Run: `node -c cli/src/scripts/migrate-configs.mjs`
Expected: 无语法错误

- [ ] **Step 4: 添加使用说明注释**

在文件开头添加：

```javascript
#!/usr/bin/env node
/**
 * GNC 配置迁移脚本
 *
 * 用法: node cli/src/scripts/migrate-configs.mjs
 *
 * 此脚本将 ~/.gnc/configs/ 目录下的 JSON 配置文件
 * 迁移到 SQLite 数据库中。
 *
 * 注意：
 * - 脚本会跳过已存在的配置
 * - notifications.json 会被跳过
 * - 建议在运行前备份配置目录
 */
```

- [ ] **Step 5: 提交**

```bash
git add cli/src/scripts/migrate-configs.mjs
git commit -m "feat: add config migration script from JSON to SQLite"
```

---

### Task 10: 验证集成测试

**Files:**
- Test: `cli/src/tests/integration.test.mjs`

- [ ] **Step 1: 创建集成测试**

```javascript
// cli/src/tests/integration.test.mjs
import { describe, it, beforeEach, afterEach } from 'node:test';
import { strict as assert } from 'node:assert';
import { unlinkSync, existsSync } from 'fs';
import { GNCDB } from '../services/gnc-db.mjs';
import { ConfigDB } from '../services/config-db.mjs';
import { WorkspaceDB } from '../services/workspace-db.mjs';
import { ConfigBuilder } from '../services/config-builder.mjs';
import { ConfigStore } from '../services/config-store.mjs';

describe('GNC SQLite Storage Integration', () => {
  let gncDB;
  let configDB;
  let workspaceDB;
  let store;
  const testDbPath = 'test-integration.db';

  beforeEach(() => {
    if (existsSync(testDbPath)) {
      unlinkSync(testDbPath);
    }
    gncDB = new GNCDB(testDbPath);
    configDB = new ConfigDB(gncDB.db);
    workspaceDB = new WorkspaceDB(gncDB.db);
    store = new ConfigStore(testDbPath);
  });

  afterEach(() => {
    if (gncDB) {
      gncDB.close();
    }
    if (store) {
      store.close();
    }
    if (existsSync(testDbPath)) {
      unlinkSync(testDbPath);
    }
  });

  it('应该完整演示配置创建、查询和构建流程', async () => {
    // 1. 创建配置
    configDB.create({
      id: 'test-provider',
      name: 'test-config',
      display_name: 'Test Configuration',
      website: 'https://example.com',
      auth_token: 'test-token-123',
      base_url: 'https://api.example.com',
      haiku_model: 'haiku-1',
      opus_model: 'opus-1',
      sonnet_model: 'sonnet-1',
      reasoning_model: 'reasoning-1',
      default_model: 'default-1'
    });

    // 2. 设置为默认
    configDB.setDefault('test-config');

    // 3. 通过 ConfigStore 查询
    const defaultConfig = await store.getDefault();
    assert.equal(defaultConfig, 'test-config');

    // 4. 获取完整配置
    const fullConfig = await store.get('test-config');

    assert.equal(fullConfig.model, 'default-1');
    assert.equal(fullConfig.env.ANTHROPIC_AUTH_TOKEN, 'test-token-123');
    assert.equal(fullConfig.env.ANTHROPIC_BASE_URL, 'https://api.example.com');
    assert.ok(fullConfig.hooks);
    assert.ok(fullConfig.permissions);
  });

  it('应该演示工作区与配置的关联', async () => {
    // 1. 创建配置
    configDB.create({
      name: 'workspace-config',
      display_name: 'Workspace Config',
      auth_token: 'token',
      base_url: 'url',
      default_model: 'model'
    });

    // 2. 创建关联的工作区
    workspaceDB.create({
      id: 'test-workspace-id',
      name: 'My Project',
      path: 'D:/my-project',
      shell: 'powershell',
      description: 'Test project',
      config_name: 'workspace-config',
      is_active: 1
    });

    // 3. 验证关联
    const workspace = workspaceDB.getById('test-workspace-id');
    assert.equal(workspace.config_name, 'workspace-config');

    // 4. 删除配置应将工作区的外键设为 NULL
    configDB.delete('workspace-config');

    const updatedWorkspace = workspaceDB.getById('test-workspace-id');
    assert.equal(updatedWorkspace.config_name, null);
  });

  it('应该验证多个配置的默认切换', async () => {
    // 创建多个配置
    configDB.create({
      name: 'config1',
      display_name: 'Config 1',
      auth_token: 'token1',
      base_url: 'url1',
      default_model: 'model1'
    });

    configDB.create({
      name: 'config2',
      display_name: 'Config 2',
      auth_token: 'token2',
      base_url: 'url2',
      default_model: 'model2'
    });

    // 设置 config1 为默认
    await store.setDefault('config1');
    let def = await store.getDefault();
    assert.equal(def, 'config1');

    // 切换到 config2
    await store.setDefault('config2');
    def = await store.getDefault();
    assert.equal(def, 'config2');
  });

  it('应该验证 ConfigBuilder 的配置验证', async () => {
    const validConfig = {
      auth_token: 'token',
      base_url: 'https://api.example.com',
      default_model: 'model'
    };

    const result = ConfigBuilder.validateConfig(validConfig);
    assert.equal(result.valid, true);
    assert.equal(result.errors.length, 0);

    // 缺少必填字段
    const invalidConfig = {
      auth_token: 'token'
    };

    const invalidResult = ConfigBuilder.validateConfig(invalidConfig);
    assert.equal(invalidResult.valid, false);
    assert.ok(invalidResult.errors.length > 0);
  });
});
```

- [ ] **Step 2: 运行集成测试**

Run: `cd cli && node --test src/tests/integration.test.mjs`
Expected: PASS - 所有集成测试通过

- [ ] **Step 3: 提交**

```bash
git add cli/src/tests/integration.test.mjs
git commit -m "test: add integration tests for SQLite storage"
```

---

### Task 11: 更新 package.json 脚本

**Files:**
- Modify: `cli/package.json`

- [ ] **Step 1: 添加迁移脚本命令**

在 `scripts` 部分添加：

```json
{
  "scripts": {
    "migrate": "node src/scripts/migrate-configs.mjs",
    "test:integration": "node --test src/tests/integration.test.mjs"
  }
}
```

- [ ] **Step 2: 验证脚本语法**

Run: `node -e "import('./cli/package.json').then(p => console.log('Valid JSON'))"`
Expected: 输出 "Valid JSON"

- [ ] **Step 3: 提交**

```bash
git add cli/package.json
git commit -m "chore: add migration and integration test scripts"
```

---

### Task 12: 创建使用文档

**Files:**
- Create: `docs/gnc-sqlite-migration.md`

- [ ] **Step 1: 创建迁移指南**

```markdown
# GNC SQLite 存储迁移指南

## 概述

GNC 已将配置和工作区管理从 JSON 文件迁移到 SQLite 数据库。本指南帮助您完成迁移。

## 迁移前准备

1. **备份现有配置**
   ```bash
   cp -r ~/.gnc/configs ~/.gnc/configs.backup
   cp -r ~/.gnc/workspaces ~/.gnc/workspaces.backup
   ```

2. **确认依赖已安装**
   ```bash
   cd cli
   pnpm install
   ```

## 执行迁移

### 自动迁移配置

```bash
npm run migrate
```

或直接运行：

```bash
node cli/src/scripts/migrate-configs.mjs
```

### 迁移内容

迁移脚本会：
- ✅ 扫描 `~/.gnc/configs/` 目录
- ✅ 提取 API 配置信息
- ✅ 导入到 SQLite 数据库
- ⏭️ 跳过 `notifications.json`
- ⏭️ 跳过已存在的配置

### 迁移后验证

1. **检查配置数量**
   ```bash
   gnc config list
   ```

2. **验证配置内容**
   ```bash
   gnc config use <your-config>
   ```

3. **启动 Claude Code 验证**
   ```bash
   # 在您的工作区运行
   gnc start
   ```

## 数据库位置

- **Windows**: `C:\Users\<用户>\.gnc\data\gnc.db`
- **Linux/macOS**: `~/.gnc/data/gnc.db`

## 回滚

如需回滚到 JSON 文件：

```bash
# 恢复备份
cp -r ~/.gnc/configs.backup/* ~/.gnc/configs/
cp -r ~/.gnc/workspaces.backup/* ~/.gnc/workspaces/

# 删除数据库
rm ~/.gnc/data/gnc.db
```

## 故障排除

### 问题：迁移失败

**解决方案**：检查 JSON 文件格式是否正确

```bash
# 验证 JSON 格式
cat ~/.gnc/configs/your-config.json | jq .
```

### 问题：配置未找到

**解决方案**：检查数据库中的配置

```bash
# 使用 SQLite 命令行工具
sqlite3 ~/.gnc/data/gnc.db "SELECT name FROM configs;"
```

## 技术支持

如遇到问题，请提交 issue 到项目仓库。
```

- [ ] **Step 2: 创建 docs 目录**

Run: `mkdir -p docs`

- [ ] **Step 3: 提交**

```bash
git add docs/gnc-sqlite-migration.md
git commit -m "docs: add SQLite storage migration guide"
```

---

## 完成检查清单

在标记计划为完成之前，确认：

- [ ] 所有测试通过 (`cd cli && node --test src/tests/**/*.test.mjs`)
- [ ] 代码提交到 git
- [ ] 迁移脚本可执行
- [ ] 文档完整
- [ ] 向后兼容性验证通过

---

## 实施注意事项

1. **TDD 原则**：每个任务都先写测试，再实现功能
2. **频繁提交**：每个任务完成后立即提交
3. **代码质量**：保持文件职责单一，避免重复代码
4. **向后兼容**：确保 ConfigStore 接口不变，现有代码无需修改

---

## 预期时间

- 总任务数：12
- 预计时间：4-6 小时
- 难度：中等

---

**下一步：** 审查本计划，确认无遗漏后开始实施。
