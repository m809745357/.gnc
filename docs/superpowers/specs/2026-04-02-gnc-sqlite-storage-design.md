# GNC SQLite 存储设计文档

## 概述

将 GNC 配置管理系统的 CONFIG 和 WORKSPACES 模块从 JSON 文件存储迁移到 SQLite 数据库，采用统一数据库方案，简化数据管理并提高查询效率。

## 设计目标

- **统一管理**：使用单一数据库文件管理所有模块数据
- **简化配置**：数据库仅存储服务提供商信息，基础配置模板硬编码
- **动态构建**：运行时动态合并模板与数据库配置
- **向后兼容**：保持现有 API 接口不变，平滑迁移
- **性能优化**：复用现有 ProxyDB 的性能配置和 WAL 模式

## 数据库表结构

### configs 表

存储服务提供商配置信息，仅包含 API 相关的环境变量字段。

```sql
CREATE TABLE IF NOT EXISTS configs (
  id TEXT NOT NULL PRIMARY KEY,        -- 服务提供商ID (如 "glm", "openai")
  name TEXT NOT NULL UNIQUE,           -- 配置唯一标识 (如 "glm-pro")
  display_name TEXT NOT NULL,          -- 显示名称 (如 "智谱 GLM-4 Pro")
  website TEXT,                        -- 官网链接
  auth_token TEXT NOT NULL,            -- ANTHROPIC_AUTH_TOKEN
  base_url TEXT NOT NULL,              -- ANTHROPIC_BASE_URL
  haiku_model TEXT,                    -- ANTHROPIC_DEFAULT_HAIKU_MODEL
  opus_model TEXT,                     -- ANTHROPIC_DEFAULT_OPUS_MODEL
  sonnet_model TEXT,                   -- ANTHROPIC_DEFAULT_SONNET_MODEL
  reasoning_model TEXT,                -- ANTHROPIC_REASONING_MODEL
  default_model TEXT NOT NULL,         -- ANTHROPIC_MODEL
  created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now')),
  updated_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_configs_name ON configs(name);
CREATE INDEX IF NOT EXISTS idx_configs_provider ON configs(id);
CREATE INDEX IF NOT EXISTS idx_configs_updated ON configs(updated_at DESC);
```

### workspaces 表

存储工作区配置信息。

```sql
CREATE TABLE IF NOT EXISTS workspaces (
  id TEXT NOT NULL PRIMARY KEY,        -- UUID
  name TEXT NOT NULL,                  -- 工作区名称
  path TEXT NOT NULL UNIQUE,           -- 工作区路径
  shell TEXT NOT NULL DEFAULT 'powershell',  -- Shell 类型
  description TEXT,                    -- 描述
  config_name TEXT,                    -- 关联的配置名称
  is_active INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now')),
  updated_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now')),
  FOREIGN KEY (config_name) REFERENCES configs(name) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_workspaces_path ON workspaces(path);
CREATE INDEX IF NOT EXISTS idx_workspaces_active ON workspaces(is_active);
```

### default_config 表

存储当前默认配置，单行表设计。

```sql
CREATE TABLE IF NOT EXISTS default_config (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  config_name TEXT NOT NULL UNIQUE,
  updated_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now')),
  FOREIGN KEY (config_name) REFERENCES configs(name) ON DELETE SET NULL
);

-- 确保只有一行记录
CREATE TRIGGER IF NOT EXISTS prevent_multiple_defaults
BEFORE INSERT ON default_config
WHEN (SELECT COUNT(*) FROM default_config) >= 1
BEGIN
  SELECT RAISE(ABORT, 'Only one default config allowed');
END;
```

## 基础配置模板

### 模板结构

基础配置包含固定的 Claude Code 设置，使用占位符标记动态内容：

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

### 动态路径占位符

| 占位符 | 说明 | 示例值 |
|--------|------|--------|
| `{{GNC_HOOK_NOTIFY}}` | 通知钩子路径 | `powershell -ExecutionPolicy Bypass -File "{configDir}/scripts/notify-hook.ps1" -Workspace {{cwd}}` |
| `{{GNC_HUD_COMMAND}}` | HUD 命令路径 | `"{nodePath}" "{configDir}/plugins/cache/claude-hud/claude-hud/0.0.7/dist/index.js"` |

## 服务层设计

### GNCDB 类

统一数据库管理类，复用现有 ProxyDB 的性能优化配置。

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
  constructor() {
    const configDir = platform().getConfigDir();
    const dbPath = join(configDir, 'data', 'gnc.db');

    const dataDir = join(configDir, 'data');
    if (!existsSync(dataDir)) {
      mkdirSync(dataDir, { recursive: true });
    }

    this.db = new Database(dbPath);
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
      this.db.exec('VACUUM');
    }
    this.startCheckpointInterval();
  }

  startCheckpointInterval() {
    const CHECKPOINT_INTERVAL = 5 * 60 * 1000;
    setInterval(() => {
      try {
        this.db.pragma('wal_checkpoint(PASSIVE)');
      } catch (error) {
        console.warn('[GNCDB] Checkpoint failed:', error.message);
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
    }
  }

  close() {
    if (this.db) {
      this.db.close();
    }
  }
}
```

### ConfigDB 类

配置数据库服务，提供 CRUD 操作。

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
      config.website,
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
        display_name = ?, website = ?, auth_token = ?, base_url = ?,
        haiku_model = ?, opus_model = ?, sonnet_model = ?,
        reasoning_model = ?, default_model = ?, updated_at = strftime('%s', 'now')
      WHERE name = ?
    `);
    return stmt.run(
      config.display_name,
      config.website,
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

### WorkspaceDB 类

工作区数据库服务。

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
        name = ?, shell = ?, description = ?, config_name = ?,
        updated_at = strftime('%s', 'now')
      WHERE id = ?
    `);
    return stmt.run(
      workspace.name,
      workspace.shell,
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

### ConfigBuilder 类

配置构建器，负责合并模板和数据库配置，生成完整的 Claude Code 配置。

```javascript
// cli/src/services/config-builder.mjs
import { BASE_CONFIG_TEMPLATE } from '../templates/base-config.mjs';
import { platform } from '../platform/index.mjs';

export class ConfigBuilder {
  static buildHooksPaths() {
    const configDir = platform().getConfigDir();

    return {
      '{{GNC_HOOK_NOTIFY}}': `powershell -ExecutionPolicy Bypass -File "${configDir}/scripts/notify-hook.ps1" -Workspace {{cwd}}`,
      '{{GNC_HUD_COMMAND}}': `"${platform().getNodePath()}" "${configDir}/plugins/cache/claude-hud/claude-hud/0.0.7/dist/index.js"`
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

    config.model = dbConfig.default_model;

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

## 向后兼容

### ConfigStore 更新

保持现有 ConfigStore 接口不变，内部切换到数据库存储。

```javascript
// cli/src/services/config-store.mjs (更新后)
import { writeFile } from 'fs/promises';
import { join } from 'path';
import { ConfigDB } from './config-db.mjs';
import { ConfigBuilder } from './config-builder.mjs';

export class ConfigStore {
  constructor() {
    this.gncDB = new GNCDB();
    this.configDB = new ConfigDB(this.gncDB.db);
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

## 数据迁移

### 迁移脚本

提供手动迁移工具，将现有 JSON 配置导入数据库。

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

  for (const file of files) {
    if (!file.endsWith('.json') || file === 'notifications.json') continue;

    try {
      const content = await readFile(join(configsDir, file), 'utf-8');
      const json = JSON.parse(content);

      const config = {
        id: extractProviderId(json),
        name: file.replace('.json', ''),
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
      console.log(`✅ 已迁移: ${config.name}`);
    } catch (err) {
      console.error(`❌ 迁移失败: ${file}`, err.message);
    }
  }

  gncDB.close();
  console.log('迁移完成！');
}

migrateConfigs();
```

## 测试方案

### 单元测试

```javascript
// cli/src/tests/config-db.test.mjs
describe('ConfigDB', () => {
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
  });

  it('应该获取所有配置', () => {
    const configs = configDB.getAll();
    assert.ok(Array.isArray(configs));
  });

  it('应该设置默认配置', () => {
    configDB.create({
      name: 'test',
      auth_token: 'token',
      base_url: 'url',
      default_model: 'model'
    });

    configDB.setDefault('test');
    const def = configDB.getDefault();
    assert.equal(def.name, 'test');
  });
});
```

### ConfigBuilder 测试

```javascript
// cli/src/tests/config-builder.test.mjs
describe('ConfigBuilder', () => {
  it('应该正确合并配置', () => {
    const dbConfig = {
      auth_token: 'test-token',
      base_url: 'https://api.test.com',
      default_model: 'test-model'
    };

    const config = ConfigBuilder.buildConfig(dbConfig);
    assert.equal(config.env.ANTHROPIC_AUTH_TOKEN, 'test-token');
    assert.equal(config.model, 'test-model');
  });

  it('应该验证配置完整性', () => {
    const invalid = { auth_token: 'token' };
    const result = ConfigBuilder.validateConfig(invalid);
    assert.equal(result.valid, false);
    assert.ok(result.errors.includes('base_url is required'));
  });

  it('应该替换动态路径占位符', () => {
    const dbConfig = {
      auth_token: 'token',
      base_url: 'url',
      default_model: 'model'
    };

    const config = ConfigBuilder.buildConfig(dbConfig);
    assert.ok(config.hooks.Notification[0].hooks[0].command.includes('powershell'));
  });
});
```

### WorkspaceDB 测试

```javascript
// cli/src/tests/workspace-db.test.mjs
describe('WorkspaceDB', () => {
  it('应该创建新工作区', () => {
    const workspace = {
      name: 'test-workspace',
      path: 'D:/test',
      shell: 'powershell'
    };

    const result = workspaceDB.create(workspace);
    assert.ok(result.changes > 0);
  });

  it('应该根据路径获取工作区', () => {
    const workspace = workspaceDB.getByPath('D:/test');
    assert.ok(workspace);
    assert.equal(workspace.name, 'test-workspace');
  });

  it('应该设置工作区激活状态', () => {
    workspaceDB.setActive('test-id', true);
    const active = workspaceDB.getActive();
    assert.ok(Array.isArray(active));
  });

  it('应该删除工作区', () => {
    const result = workspaceDB.delete('test-id');
    assert.ok(result.changes > 0);
  });
});
```

## 文件结构

```
cli/src/
├── services/
│   ├── gnc-db.mjs              # 统一数据库类
│   ├── config-db.mjs           # 配置数据库服务
│   ├── workspace-db.mjs        # 工作区数据库服务
│   ├── config-store.mjs        # 配置存储（更新）
│   └── config-builder.mjs      # 配置构建器
│
├── templates/
│   └── base-config.mjs         # 基础配置模板
│
├── scripts/
│   └── migrate-configs.mjs     # 迁移脚本
│
├── commands/
│   ├── config.mjs              # 配置命令（更新）
│   └── workspace.mjs           # 工作区命令（新增）
│
├── platform/
│   └── index.mjs               # 添加 getNodePath 方法
│
└── tests/
    ├── config-db.test.mjs
    ├── workspace-db.test.mjs
    └── config-builder.test.mjs

web/server/src/db/
└── gnc-schema.sql              # 数据库 Schema
```

## 约束与假设

- **小规模数据**：配置数量 < 1000，无需分页
- **本地运行**：仅监听 localhost，无并发冲突风险
- **手动迁移**：现有 JSON 配置由用户手动迁移
- **向后兼容**：现有 API 接口保持不变
- **单用户场景**：无多用户并发需求

## 技术栈

| 组件 | 技术 | 说明 |
|------|------|------|
| 数据库 | SQLite (better-sqlite3) | 已有依赖，版本 9.2.2 |
| 数据库模式 | WAL | 写前日志，提高并发性能 |
| 配置模板 | JavaScript 对象 | 硬编码基础配置 |
| 动态合并 | ConfigBuilder 类 | 运行时合并配置 |
| 测试框架 | node:test | Node.js 内置测试框架 |

## 安全考虑

- **仅监听 localhost**：禁止外部 IP 访问
- **输入验证**：配置名称合法性校验
- **SQL 注入防护**：使用 prepared statements
- **敏感数据**：API Token 存储在本地数据库，不传输到外部
