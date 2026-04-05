# Extension Management System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为 GNC 增加扩展管理功能，支持对 Claude Code 的扩展（commands、agents、skills、mcp）进行统一管理

**Architecture:**
- 扩展内容存储在 MySQL 数据库，安装到项目时写入文件系统
- 服务层统一管理 CRUD、模板、安装功能
- CLI 和 Web 都通过 API 与服务层交互
- MCP 扩展使用 JSON 合并策略

**Tech Stack:**
- Backend: Node.js, Express, MySQL, fs-extra
- Frontend: Vue 3, Pinia, Vue Router, CodeMirror
- CLI: chalk, @clack/prompts, existing command pattern

---

## Phase 1: Database Schema

### Task 1: Create extensions table

**Files:**
- Create: `web/server/src/db/schema/006_extensions.sql`

- [ ] **Step 1: Write the schema file**

```sql
-- Extensions management table
CREATE TABLE IF NOT EXISTS extensions (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL COMMENT '扩展名称',
  type ENUM('command', 'agent', 'skill', 'mcp') NOT NULL COMMENT '扩展类型',
  description TEXT COMMENT '扩展描述',
  content TEXT NOT NULL COMMENT '扩展内容',
  tags JSON COMMENT '标签列表',
  category VARCHAR(50) COMMENT '分类',
  version VARCHAR(20) COMMENT '版本号',
  author VARCHAR(100) COMMENT '作者',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_type (type),
  INDEX idx_name (name),
  UNIQUE KEY uk_name_type (name, type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='Claude 扩展管理表';
```

- [ ] **Step 2: Verify file was created**

Run: `ls -la web/server/src/db/schema/006_extensions.sql`
Expected: File exists

- [ ] **Step 3: Commit**

```bash
git add web/server/src/db/schema/006_extensions.sql
git commit -m "feat: add extensions table schema"
```

---

### Task 2: Create extension templates table

**Files:**
- Create: `web/server/src/db/schema/007_extension_templates.sql`

- [ ] **Step 1: Write the schema file**

```sql
-- Extension templates table
CREATE TABLE IF NOT EXISTS extension_templates (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL COMMENT '模板名称',
  type ENUM('command', 'agent', 'skill', 'mcp') NOT NULL COMMENT '模板类型',
  description TEXT COMMENT '模板描述',
  content TEXT NOT NULL COMMENT '模板内容，支持 {{variable}} 插值',
  parameters JSON COMMENT '参数定义',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_type (type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='扩展模板表';
```

- [ ] **Step 2: Verify file was created**

Run: `ls -la web/server/src/db/schema/007_extension_templates.sql`
Expected: File exists

- [ ] **Step 3: Commit**

```bash
git add web/server/src/db/schema/007_extension_templates.sql
git commit -m "feat: add extension_templates table schema"
```

---

## Phase 2: Extension Service

### Task 3: Create extension service file

**Files:**
- Create: `web/server/src/services/extensions.js`

- [ ] **Step 1: Write the service file skeleton**

```javascript
const db = require('../db/mysql');
const fs = require('fs-extra');
const path = require('path');

function log(level, message, data = {}) {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] [${level}] ${message}`, data);
}

/**
 * 规范化扩展对象
 */
function normalizeExtension(ext) {
  if (!ext) return null;
  return {
    id: ext.id,
    name: ext.name,
    type: ext.type,
    description: ext.description,
    content: ext.content,
    tags: ext.tags ? JSON.parse(ext.tags) : [],
    category: ext.category,
    version: ext.version,
    author: ext.author,
    createdAt: ext.created_at,
    updatedAt: ext.updated_at
  };
}

module.exports = {
  normalizeExtension
};
```

- [ ] **Step 2: Verify file compiles**

Run: `node -c web/server/src/services/extensions.js`
Expected: No syntax errors

- [ ] **Step 3: Commit**

```bash
git add web/server/src/services/extensions.js
git commit -m "feat: add extension service skeleton"
```

---

### Task 4: Implement getExtensions function

**Reference:** Check `web/server/src/services/prompt.js:33-74` for the pattern

**Files:**
- Modify: `web/server/src/services/extensions.js`

- [ ] **Step 1: Write the failing test**

Create: `web/server/tests/extensions.test.js`

```javascript
const ExtensionService = require('../src/services/extensions');

describe('ExtensionService.getExtensions', () => {
  test('should return empty array when no extensions exist', async () => {
    const result = await ExtensionService.getExtensions();
    expect(result.items).toEqual([]);
    expect(result.total).toBe(0);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd web/server && npm test -- extensions.test.js`
Expected: FAIL with "ExtensionService.getExtensions is not a function"

- [ ] **Step 3: Write minimal implementation**

Add to `web/server/src/services/extensions.js`:

```javascript
/**
 * 获取扩展列表
 * @param {object} options - 查询选项
 * @param {string} options.type - 按类型筛选
 * @param {string} options.tag - 按标签筛选
 * @param {string} options.search - 搜索关键词
 * @param {number} options.page - 页码
 * @param {number} options.pageSize - 每页大小
 * @returns {Promise<object>} 扩展列表
 */
async function getExtensions(options = {}) {
  const { type, tag, search, page = 1, pageSize = 20 } = options;

  let where = [];
  let params = [];

  if (type) {
    where.push('type = ?');
    params.push(type);
  }
  if (tag) {
    where.push('JSON_CONTAINS(tags, ?)');
    params.push(JSON.stringify(tag));
  }
  if (search) {
    where.push('(name LIKE ? OR description LIKE ?)');
    const term = `%${search}%`;
    params.push(term, term);
  }

  const whereClause = where.length > 0 ? 'WHERE ' + where.join(' AND ') : '';

  const total = await db.query(
    `SELECT COUNT(*) as count FROM extensions ${whereClause}`,
    params
  );

  const items = await db.query(
    `SELECT * FROM extensions ${whereClause} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
    [...params, parseInt(pageSize), (parseInt(page) - 1) * parseInt(pageSize)]
  );

  return {
    items: items.map(normalizeExtension),
    total: Number(total[0].count),
    page: parseInt(page),
    pageSize: parseInt(pageSize)
  };
}

module.exports = {
  normalizeExtension,
  getExtensions
};
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd web/server && npm test -- extensions.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add web/server/tests/extensions.test.js web/server/src/services/extensions.js
git commit -m "feat: implement getExtensions function"
```

---

### Task 5: Implement getExtension function

**Files:**
- Modify: `web/server/src/services/extensions.js`
- Modify: `web/server/tests/extensions.test.js` (Service layer tests)

- [ ] **Step 1: Write the failing test**

Add to `web/server/tests/extensions.test.js`:

```javascript
test('should return null for non-existent extension', async () => {
  const result = await ExtensionService.getExtension(99999);
  expect(result).toBeNull();
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd web/server && npm test -- extensions.test.js`
Expected: FAIL with "ExtensionService.getExtension is not a function"

- [ ] **Step 3: Write minimal implementation**

Add to `web/server/src/services/extensions.js`:

```javascript
/**
 * 获取单个扩展
 * @param {number} id - 扩展 ID
 * @returns {Promise<object|null>} 扩展对象或 null
 */
async function getExtension(id) {
  const rows = await db.query('SELECT * FROM extensions WHERE id = ?', [id]);
  return normalizeExtension(rows[0]);
}

module.exports = {
  normalizeExtension,
  getExtensions,
  getExtension
};
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd web/server && npm test -- extensions.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add web/server/tests/extensions.test.js web/server/src/services/extensions.js
git commit -m "feat: implement getExtension function"
```

---

### Task 6: Implement createExtension function

**Files:**
- Modify: `web/server/src/services/extensions.js`
- Modify: `web/server/tests/extensions.test.js` (Service layer tests)

- [ ] **Step 1: Write the failing test**

Add to `web/server/tests/extensions.test.js`:

```javascript
test('should create a new extension', async () => {
  const data = {
    name: 'test-commit',
    type: 'command',
    description: 'Test commit command',
    content: '# Test Commit\n\nPlease create a commit.',
    tags: ['git', 'test'],
    category: 'development'
  };

  const result = await ExtensionService.createExtension(data);
  expect(result.success).toBe(true);
  expect(result.data.id).toBeDefined();
  expect(result.data.name).toBe('test-commit');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd web/server && npm test -- extensions.test.js`
Expected: FAIL with "ExtensionService.createExtension is not a function"

- [ ] **Step 3: Write minimal implementation**

Add to `web/server/src/services/extensions.js`:

```javascript
/**
 * 创建扩展
 * @param {object} data - 扩展数据
 * @returns {Promise<object>} 创建结果
 */
async function createExtension(data) {
  const { name, type, description, content, tags, category, version, author } = data;

  if (!name || !type || !content) {
    return {
      success: false,
      error: 'Missing required fields: name, type, content'
    };
  }

  const validTypes = ['command', 'agent', 'skill', 'mcp'];
  if (!validTypes.includes(type)) {
    return {
      success: false,
      error: `Invalid type. Must be one of: ${validTypes.join(', ')}`
    };
  }

  try {
    const insertData = {
      name,
      type,
      description: description || null,
      content,
      tags: tags ? JSON.stringify(tags) : null,
      category: category || null,
      version: version || null,
      author: author || null
    };

    const id = await db.insert('extensions', insertData);
    const extension = await getExtension(id);

    return {
      success: true,
      data: extension
    };
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return {
        success: false,
        error: `Extension "${name}" of type "${type}" already exists`
      };
    }
    throw error;
  }
}

module.exports = {
  normalizeExtension,
  getExtensions,
  getExtension,
  createExtension
};
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd web/server && npm test -- extensions.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add web/server/tests/extensions.test.js web/server/src/services/extensions.js
git commit -m "feat: implement createExtension function"
```

---

### Task 7: Implement updateExtension function

**Files:**
- Modify: `web/server/src/services/extensions.js`
- Modify: `web/server/tests/extensions.test.js` (Service layer tests)

- [ ] **Step 1: Write the failing test**

Add to `web/server/tests/extensions.test.js`:

```javascript
test('should update an existing extension', async () => {
  // First create an extension
  const created = await ExtensionService.createExtension({
    name: 'test-update',
    type: 'command',
    description: 'Original description',
    content: '# Original Content'
  });

  // Then update it
  const result = await ExtensionService.updateExtension(created.data.id, {
    description: 'Updated description'
  });

  expect(result.success).toBe(true);
  expect(result.data.description).toBe('Updated description');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd web/server && npm test -- extensions.test.js`
Expected: FAIL with "ExtensionService.updateExtension is not a function"

- [ ] **Step 3: Write minimal implementation**

Add to `web/server/src/services/extensions.js`:

```javascript
/**
 * 更新扩展
 * @param {number} id - 扩展 ID
 * @param {object} data - 更新数据
 * @returns {Promise<object>} 更新结果
 */
async function updateExtension(id, data) {
  const existing = await getExtension(id);
  if (!existing) {
    return {
      success: false,
      error: 'Extension not found'
    };
  }

  const updates = {};
  const allowedFields = ['description', 'content', 'tags', 'category', 'version', 'author'];

  for (const field of allowedFields) {
    if (data[field] !== undefined) {
      updates[field] = field === 'tags' && data[field] ? JSON.stringify(data[field]) : data[field];
    }
  }

  if (Object.keys(updates).length === 0) {
    return {
      success: false,
      error: 'No valid fields to update'
    };
  }

  await db.update('extensions', updates, { id });

  const extension = await getExtension(id);
  return {
    success: true,
    data: extension
  };
}

module.exports = {
  normalizeExtension,
  getExtensions,
  getExtension,
  createExtension,
  updateExtension
};
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd web/server && npm test -- extensions.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add web/server/tests/extensions.test.js web/server/src/services/extensions.js
git commit -m "feat: implement updateExtension function"
```

---

### Task 8: Implement deleteExtension function

**Files:**
- Modify: `web/server/src/services/extensions.js`
- Modify: `web/server/tests/extensions.test.js` (Service layer tests)

- [ ] **Step 1: Write the failing test**

Add to `web/server/tests/extensions.test.js`:

```javascript
test('should delete an extension', async () => {
  // First create an extension
  const created = await ExtensionService.createExtension({
    name: 'test-delete',
    type: 'command',
    content: '# Delete Me'
  });

  // Then delete it
  const result = await ExtensionService.deleteExtension(created.data.id);
  expect(result.success).toBe(true);

  // Verify it's gone
  const found = await ExtensionService.getExtension(created.data.id);
  expect(found).toBeNull();
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd web/server && npm test -- extensions.test.js`
Expected: FAIL with "ExtensionService.deleteExtension is not a function"

- [ ] **Step 3: Write minimal implementation**

Add to `web/server/src/services/extensions.js`:

```javascript
/**
 * 删除扩展
 * @param {number} id - 扩展 ID
 * @returns {Promise<object>} 删除结果
 */
async function deleteExtension(id) {
  const existing = await getExtension(id);
  if (!existing) {
    return {
      success: false,
      error: 'Extension not found'
    };
  }

  await db.query('DELETE FROM extensions WHERE id = ?', [id]);

  return {
    success: true
  };
}

module.exports = {
  normalizeExtension,
  getExtensions,
  getExtension,
  createExtension,
  updateExtension,
  deleteExtension
};
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd web/server && npm test -- extensions.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add web/server/tests/extensions.test.js web/server/src/services/extensions.js
git commit -m "feat: implement deleteExtension function"
```

---

## Phase 3: Template Service

### Task 9: Implement getTemplates function

**Files:**
- Modify: `web/server/src/services/extensions.js`
- Modify: `web/server/tests/extensions.test.js` (Service layer tests)

- [ ] **Step 1: Write the failing test**

Add to `web/server/tests/extensions.test.js`:

```javascript
describe('ExtensionService.getTemplates', () => {
  test('should return empty array when no templates exist', async () => {
    const result = await ExtensionService.getTemplates();
    expect(result.items).toEqual([]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd web/server && npm test -- extensions.test.js`
Expected: FAIL with "ExtensionService.getTemplates is not a function"

- [ ] **Step 3: Write minimal implementation**

Add to `web/server/src/services/extensions.js`:

```javascript
/**
 * 规范化模板对象
 */
function normalizeTemplate(tmpl) {
  if (!tmpl) return null;
  return {
    id: tmpl.id,
    name: tmpl.name,
    type: tmpl.type,
    description: tmpl.description,
    content: tmpl.content,
    parameters: tmpl.parameters ? JSON.parse(tmpl.parameters) : {},
    createdAt: tmpl.created_at
  };
}

/**
 * 获取模板列表
 * @param {object} options - 查询选项
 * @param {string} options.type - 按类型筛选
 * @returns {Promise<object>} 模板列表
 */
async function getTemplates(options = {}) {
  const { type } = options;

  let where = [];
  let params = [];

  if (type) {
    where.push('type = ?');
    params.push(type);
  }

  const whereClause = where.length > 0 ? 'WHERE ' + where.join(' AND ') : '';

  const items = await db.query(
    `SELECT * FROM extension_templates ${whereClause} ORDER BY created_at DESC`,
    params
  );

  return {
    items: items.map(normalizeTemplate)
  };
}

module.exports = {
  // ... existing exports
  getTemplates
};
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd web/server && npm test -- extensions.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add web/server/tests/extensions.test.js web/server/src/services/extensions.js
git commit -m "feat: implement getTemplates function"
```

---

### Task 10: Implement createFromTemplate function

**Reference:** Check `web/server/src/services/prompt.js:10-15` for renderTemplate pattern

**Files:**
- Modify: `web/server/src/services/extensions.js`
- Modify: `web/server/tests/extensions.test.js` (Service layer tests)

- [ ] **Step 1: Write the failing test**

Add to `web/server/tests/extensions.test.js`:

```javascript
describe('ExtensionService.createFromTemplate', () => {
  test('should create extension from template', async () => {
    // First create a template
    await db.query(
      `INSERT INTO extension_templates (name, type, description, content, parameters) VALUES (?, ?, ?, ?, ?)`,
      ['basic-command', 'command', 'Basic command template', '# {{name}}\n\n{{description}}', JSON.stringify({ name: { type: 'string' }, description: { type: 'string' } })]
    );

    // Then create from template
    const result = await ExtensionService.createFromTemplate(1, {
      name: 'my-command',
      parameters: { name: 'My Command', description: 'My custom command' }
    });

    expect(result.success).toBe(true);
    expect(result.data.content).toContain('My Command');
    expect(result.data.content).toContain('My custom command');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd web/server && npm test -- extensions.test.js`
Expected: FAIL with "ExtensionService.createFromTemplate is not a function"

- [ ] **Step 3: Write minimal implementation**

Add to `web/server/src/services/extensions.js`:

```javascript
/**
 * 渲染模板内容，替换变量
 */
function renderTemplate(content, variables = {}) {
  return content.replace(/\{\{(\w+)\}\}/g, (match, varName) => {
    return variables[varName] !== undefined ? variables[varName] : match;
  });
}

/**
 * 基于模板创建扩展
 * @param {number} templateId - 模板 ID
 * @param {object} options - 选项
 * @param {string} options.name - 扩展名称
 * @param {object} options.parameters - 模板参数
 * @returns {Promise<object>} 创建结果
 */
async function createFromTemplate(templateId, options) {
  const { name, parameters = {} } = options;

  if (!name) {
    return {
      success: false,
      error: 'Missing required field: name'
    };
  }

  const templates = await db.query('SELECT * FROM extension_templates WHERE id = ?', [templateId]);
  const template = normalizeTemplate(templates[0]);

  if (!template) {
    return {
      success: false,
      error: 'Template not found'
    };
  }

  const content = renderTemplate(template.content, parameters);

  return await createExtension({
    name,
    type: template.type,
    content,
    description: `Created from template: ${template.name}`
  });
}

module.exports = {
  // ... existing exports
  createFromTemplate
};
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd web/server && npm test -- extensions.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add web/server/tests/extensions.test.js web/server/src/services/extensions.js
git commit -m "feat: implement createFromTemplate function"
```

---

## Phase 4: Installation Service

### Task 11: Implement getExtensionTargetPath helper

**Files:**
- Modify: `web/server/src/services/extensions.js`

- [ ] **Step 1: Add helper function**

Add to `web/server/src/services/extensions.js`:

```javascript
/**
 * 获取扩展在项目中的目标路径
 * @param {string} workspacePath - 工作区路径
 * @param {object} extension - 扩展对象
 * @returns {object} 目标路径信息
 */
function getExtensionTargetPath(workspacePath, extension) {
  const claudeDir = path.join(workspacePath, '.claude');

  switch (extension.type) {
    case 'command':
      return {
        dir: claudeDir,
        file: path.join(claudeDir, 'commands', `${extension.name}.md`),
        type: 'file'
      };
    case 'skill':
      return {
        dir: claudeDir,
        file: path.join(claudeDir, 'skills', `${extension.name}.md`),
        type: 'file'
      };
    case 'agent':
      return {
        dir: path.join(claudeDir, 'agents', extension.name),
        file: path.join(claudeDir, 'agents', extension.name, 'skill.md'),
        type: 'directory'
      };
    case 'mcp':
      return {
        dir: claudeDir,
        file: path.join(claudeDir, 'mcp.json'),
        type: 'mcp'
      };
    default:
      throw new Error(`Unknown extension type: ${extension.type}`);
  }
}

module.exports = {
  // ... existing exports
  getExtensionTargetPath
};
```

- [ ] **Step 2: Commit**

```bash
git add web/server/src/services/extensions.js
git commit -m "feat: add getExtensionTargetPath helper"
```

---

### Task 12: Implement installToWorkspace function

**Files:**
- Modify: `web/server/src/services/extensions.js`
- Modify: `web/server/tests/extensions.test.js` (Service layer tests)

- [ ] **Step 1: Write the failing test**

Add to `web/server/tests/extensions.test.js`:

```javascript
describe('ExtensionService.installToWorkspace', () => {
  const testWorkspace = path.join(__dirname, 'test-workspace');

  afterEach(async () => {
    // Cleanup test workspace
    if (await fs.pathExists(testWorkspace)) {
      await fs.remove(testWorkspace);
    }
  });

  test('should install command extension to workspace', async () => {
    // Create test workspace
    await fs.ensureDir(path.join(testWorkspace, '.claude', 'commands'));

    // Create an extension
    const created = await ExtensionService.createExtension({
      name: 'test-install',
      type: 'command',
      content: '# Test Install'
    });

    // Install to workspace
    const result = await ExtensionService.installToWorkspace(created.data.id, testWorkspace);

    expect(result.success).toBe(true);
    expect(result.installedPath).toContain('test-install.md');

    // Verify file exists
    const exists = await fs.pathExists(result.installedPath);
    expect(exists).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd web/server && npm test -- extensions.test.js`
Expected: FAIL with "ExtensionService.installToWorkspace is not a function"

- [ ] **Step 3: Write minimal implementation**

Add to `web/server/src/services/extensions.js`:

```javascript
/**
 * 安装扩展到工作区
 * @param {number} extensionId - 扩展 ID
 * @param {string} workspacePath - 工作区路径
 * @param {object} options - 选项
 * @param {boolean} options.force - 强制覆盖
 * @returns {Promise<object>} 安装结果
 */
async function installToWorkspace(extensionId, workspacePath, options = {}) {
  const { force = false } = options;

  // 验证工作区路径
  const workspaceExists = await fs.pathExists(workspacePath);
  if (!workspaceExists) {
    return {
      success: false,
      error: 'Workspace not found',
      code: 'WORKSPACE_NOT_FOUND',
      details: workspacePath
    };
  }

  // 获取扩展
  const extension = await getExtension(extensionId);
  if (!extension) {
    return {
      success: false,
      error: 'Extension not found',
      code: 'EXTENSION_NOT_FOUND'
    };
  }

  // 获取目标路径
  const target = getExtensionTargetPath(workspacePath, extension);

  // MCP 特殊处理
  if (extension.type === 'mcp') {
    return await installMcpExtension(extension, target, force);
  }

  // 检查文件是否已存在
  if (await fs.pathExists(target.file) && !force) {
    return {
      success: false,
      error: 'File already exists',
      code: 'FILE_EXISTS',
      details: target.file
    };
  }

  // 创建目录
  await fs.ensureDir(target.dir);

  // 写入文件
  await fs.writeFile(target.file, extension.content, 'utf-8');

  log('info', `Installed extension ${extension.name} to ${target.file}`);

  return {
    success: true,
    installedPath: target.file
  };
}

/**
 * 安装 MCP 扩展（合并 JSON）
 */
async function installMcpExtension(extension, target, force) {
  let mcpConfig = { mcpServers: {} };

  // 读取现有配置
  if (await fs.pathExists(target.file)) {
    try {
      const content = await fs.readFile(target.file, 'utf-8');
      mcpConfig = JSON.parse(content);
    } catch (error) {
      return {
        success: false,
        error: 'Invalid mcp.json format',
        code: 'INVALID_MCP_CONFIG'
      };
    }
  }

  // 解析扩展内容
  let serverConfig;
  try {
    serverConfig = JSON.parse(extension.content);
  } catch (error) {
    return {
      success: false,
      error: 'Invalid extension content format',
      code: 'INVALID_EXTENSION_CONTENT'
    };
  }

  // 检查服务器名称冲突
  if (mcpConfig.mcpServers[extension.name] && !force) {
    return {
      success: false,
      error: 'MCP server already exists',
      code: 'MCP_SERVER_EXISTS',
      details: extension.name
    };
  }

  // 合并配置
  mcpConfig.mcpServers[extension.name] = serverConfig;

  // 写入文件
  await fs.ensureDir(target.dir);
  await fs.writeFile(target.file, JSON.stringify(mcpConfig, null, 2), 'utf-8');

  log('info', `Installed MCP extension ${extension.name} to ${target.file}`);

  return {
    success: true,
    installedPath: target.file
  };
}

module.exports = {
  // ... existing exports
  installToWorkspace
};
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd web/server && npm test -- extensions.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add web/server/tests/extensions.test.js web/server/src/services/extensions.js
git commit -m "feat: implement installToWorkspace function"
```

---

### Task 13: Implement uninstallFromWorkspace function

**Files:**
- Modify: `web/server/src/services/extensions.js`
- Modify: `web/server/tests/extensions.test.js` (Service layer tests)

- [ ] **Step 1: Write the failing test**

Add to `web/server/tests/extensions.test.js`:

```javascript
test('should uninstall extension from workspace', async () => {
  const testWorkspace = path.join(__dirname, 'test-workspace-uninstall');

  // Setup: Create workspace and install extension
  await fs.ensureDir(path.join(testWorkspace, '.claude', 'commands'));
  await ExtensionService.createExtension({
    name: 'test-uninstall',
    type: 'command',
    content: '# Test Uninstall'
  });

  const ext = await ExtensionService.getExtensions();
  const extensionId = ext.items.find(e => e.name === 'test-uninstall').id;

  await ExtensionService.installToWorkspace(extensionId, testWorkspace);

  // Uninstall
  const result = await ExtensionService.uninstallFromWorkspace('test-uninstall', 'command', testWorkspace);

  expect(result.success).toBe(true);

  // Verify file is gone
  const filePath = path.join(testWorkspace, '.claude', 'commands', 'test-uninstall.md');
  const exists = await fs.pathExists(filePath);
  expect(exists).toBe(false);

  // Cleanup
  await fs.remove(testWorkspace);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd web/server && npm test -- extensions.test.js`
Expected: FAIL with "ExtensionService.uninstallFromWorkspace is not a function"

- [ ] **Step 3: Write minimal implementation**

Add to `web/server/src/services/extensions.js`:

```javascript
/**
 * 从工作区卸载扩展
 * @param {string} extensionName - 扩展名称
 * @param {string} extensionType - 扩展类型
 * @param {string} workspacePath - 工作区路径
 * @returns {Promise<object>} 卸载结果
 */
async function uninstallFromWorkspace(extensionName, extensionType, workspacePath) {
  // 验证工作区路径
  const workspaceExists = await fs.pathExists(workspacePath);
  if (!workspaceExists) {
    return {
      success: false,
      error: 'Workspace not found',
      code: 'WORKSPACE_NOT_FOUND',
      details: workspacePath
    };
  }

  const extension = { name: extensionName, type: extensionType };
  const target = getExtensionTargetPath(workspacePath, extension);

  // MCP 特殊处理
  if (extensionType === 'mcp') {
    return await uninstallMcpExtension(extensionName, target);
  }

  // 检查文件是否存在
  if (!await fs.pathExists(target.file)) {
    return {
      success: false,
      error: 'Extension file not found',
      code: 'FILE_NOT_FOUND',
      details: target.file
    };
  }

  // 删除文件
  await fs.remove(target.file);

  // 如果是 agent 类型，删除整个目录
  if (extensionType === 'agent') {
    const agentDir = path.dirname(target.file);
    await fs.remove(agentDir);
  }

  log('info', `Uninstalled extension ${extensionName} from ${target.file}`);

  return {
    success: true
  };
}

/**
 * 卸载 MCP 扩展
 */
async function uninstallMcpExtension(extensionName, target) {
  if (!await fs.pathExists(target.file)) {
    return {
      success: false,
      error: 'mcp.json not found',
      code: 'FILE_NOT_FOUND',
      details: target.file
    };
  }

  try {
    const content = await fs.readFile(target.file, 'utf-8');
    const mcpConfig = JSON.parse(content);

    if (!mcpConfig.mcpServers[extensionName]) {
      return {
        success: false,
        error: 'MCP server not found in config',
        code: 'MCP_SERVER_NOT_FOUND',
        details: extensionName
      };
    }

    delete mcpConfig.mcpServers[extensionName];

    // 如果没有服务器了，删除文件
    if (Object.keys(mcpConfig.mcpServers).length === 0) {
      await fs.remove(target.file);
    } else {
      await fs.writeFile(target.file, JSON.stringify(mcpConfig, null, 2), 'utf-8');
    }

    log('info', `Uninstalled MCP extension ${extensionName} from ${target.file}`);

    return {
      success: true
    };
  } catch (error) {
    return {
      success: false,
      error: 'Failed to parse mcp.json',
      code: 'INVALID_MCP_CONFIG'
    };
  }
}

module.exports = {
  // ... existing exports
  uninstallFromWorkspace
};
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd web/server && npm test -- extensions.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add web/server/tests/extensions.test.js web/server/src/services/extensions.js
git commit -m "feat: implement uninstallFromWorkspace function"
```

---

### Task 14: Implement getWorkspaceExtensions function

**Files:**
- Modify: `web/server/src/services/extensions.js`
- Modify: `web/server/tests/extensions.test.js` (Service layer tests)

- [ ] **Step 1: Write the failing test**

Add to `web/server/tests/extensions.test.js`:

```javascript
describe('ExtensionService.getWorkspaceExtensions', () => {
  const testWorkspace = path.join(__dirname, 'test-workspace-list');

  beforeEach(async () => {
    // Setup test workspace
    await fs.ensureDir(path.join(testWorkspace, '.claude', 'commands'));
    await fs.ensureDir(path.join(testWorkspace, '.claude', 'skills'));
    await fs.writeFile(
      path.join(testWorkspace, '.claude', 'commands', 'test.md'),
      '# Test Command'
    );
  });

  afterEach(async () => {
    await fs.remove(testWorkspace);
  });

  test('should list installed extensions', async () => {
    const result = await ExtensionService.getWorkspaceExtensions(testWorkspace);

    expect(result.success).toBe(true);
    expect(result.data.commands).toHaveLength(1);
    expect(result.data.commands[0].name).toBe('test');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd web/server && npm test -- extensions.test.js`
Expected: FAIL with "ExtensionService.getWorkspaceExtensions is not a function"

- [ ] **Step 3: Write minimal implementation**

Add to `web/server/src/services/extensions.js`:

```javascript
/**
 * 获取工作区已安装的扩展
 * @param {string} workspacePath - 工作区路径
 * @returns {Promise<object>} 扩展列表
 */
async function getWorkspaceExtensions(workspacePath) {
  // 验证工作区路径
  const workspaceExists = await fs.pathExists(workspacePath);
  if (!workspaceExists) {
    return {
      success: false,
      error: 'Workspace not found',
      code: 'WORKSPACE_NOT_FOUND',
      details: workspacePath
    };
  }

  const claudeDir = path.join(workspacePath, '.claude');
  const result = {
    commands: [],
    agents: [],
    skills: [],
    mcp: []
  };

  // 读取 commands
  const commandsDir = path.join(claudeDir, 'commands');
  if (await fs.pathExists(commandsDir)) {
    const files = await fs.readdir(commandsDir);
    for (const file of files) {
      if (file.endsWith('.md')) {
        result.commands.push({
          name: file.replace('.md', ''),
          path: path.join(commandsDir, file)
        });
      }
    }
  }

  // 读取 skills
  const skillsDir = path.join(claudeDir, 'skills');
  if (await fs.pathExists(skillsDir)) {
    const files = await fs.readdir(skillsDir);
    for (const file of files) {
      if (file.endsWith('.md')) {
        result.skills.push({
          name: file.replace('.md', ''),
          path: path.join(skillsDir, file)
        });
      }
    }
  }

  // 读取 agents
  const agentsDir = path.join(claudeDir, 'agents');
  if (await fs.pathExists(agentsDir)) {
    const dirs = await fs.readdir(agentsDir);
    for (const dir of dirs) {
      const stat = await fs.stat(path.join(agentsDir, dir));
      if (stat.isDirectory()) {
        result.agents.push({
          name: dir,
          path: path.join(agentsDir, dir)
        });
      }
    }
  }

  // 读取 mcp
  const mcpFile = path.join(claudeDir, 'mcp.json');
  if (await fs.pathExists(mcpFile)) {
    try {
      const content = await fs.readFile(mcpFile, 'utf-8');
      const mcpConfig = JSON.parse(content);
      if (mcpConfig.mcpServers) {
        for (const [name, config] of Object.entries(mcpConfig.mcpServers)) {
          result.mcp.push({
            name,
            path: mcpFile
          });
        }
      }
    } catch (error) {
      // Invalid mcp.json, skip
    }
  }

  return {
    success: true,
    data: result
  };
}

module.exports = {
  // ... existing exports
  getWorkspaceExtensions
};
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd web/server && npm test -- extensions.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add web/server/tests/extensions.test.js web/server/src/services/extensions.js
git commit -m "feat: implement getWorkspaceExtensions function"
```

---

## Phase 5: API Routes

### Task 15: Create extensions router file

**Reference:** Check `web/server/src/routes/prompt.js` for the pattern

**Files:**
- Create: `web/server/src/routes/extensions.js`

- [ ] **Step 1: Write the router file**

```javascript
const express = require('express');
const ExtensionService = require('../services/extensions');

const router = express.Router();

// GET /api/extensions - 获取扩展列表
router.get('/extensions', async (req, res) => {
  try {
    const result = await ExtensionService.getExtensions(req.query);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message, code: 'INTERNAL_ERROR' });
  }
});

// GET /api/extensions/:id - 获取单个扩展
router.get('/extensions/:id', async (req, res) => {
  try {
    const extension = await ExtensionService.getExtension(req.params.id);
    if (!extension) {
      return res.status(404).json({
        error: 'Extension not found',
        code: 'EXTENSION_NOT_FOUND',
        details: req.params.id
      });
    }
    res.json(extension);
  } catch (error) {
    res.status(500).json({ error: error.message, code: 'INTERNAL_ERROR' });
  }
});

// POST /api/extensions - 创建扩展
router.post('/extensions', async (req, res) => {
  try {
    const result = await ExtensionService.createExtension(req.body);
    if (result.success) {
      res.status(201).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({ error: error.message, code: 'INTERNAL_ERROR' });
  }
});

// PUT /api/extensions/:id - 更新扩展
router.put('/extensions/:id', async (req, res) => {
  try {
    const result = await ExtensionService.updateExtension(req.params.id, req.body);
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({ error: error.message, code: 'INTERNAL_ERROR' });
  }
});

// DELETE /api/extensions/:id - 删除扩展
router.delete('/extensions/:id', async (req, res) => {
  try {
    const result = await ExtensionService.deleteExtension(req.params.id);
    if (result.success) {
      res.json(result);
    } else {
      res.status(404).json(result);
    }
  } catch (error) {
    res.status(500).json({ error: error.message, code: 'INTERNAL_ERROR' });
  }
});

// POST /api/extensions/:id/install - 安装扩展到工作区
router.post('/extensions/:id/install', async (req, res) => {
  try {
    const { workspacePath, force } = req.body;
    if (!workspacePath) {
      return res.status(400).json({
        error: 'Missing required field: workspacePath',
        code: 'MISSING_REQUIRED_FIELD'
      });
    }
    const result = await ExtensionService.installToWorkspace(req.params.id, workspacePath, { force });
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({ error: error.message, code: 'INTERNAL_ERROR' });
  }
});

// DELETE /api/workspaces/extensions - 从工作区卸载扩展
router.delete('/workspaces/extensions', async (req, res) => {
  try {
    const { workspacePath, extensionName, extensionType } = req.body;
    if (!workspacePath || !extensionName || !extensionType) {
      return res.status(400).json({
        error: 'Missing required fields: workspacePath, extensionName, extensionType',
        code: 'MISSING_REQUIRED_FIELD'
      });
    }
    const result = await ExtensionService.uninstallFromWorkspace(extensionName, extensionType, workspacePath);
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({ error: error.message, code: 'INTERNAL_ERROR' });
  }
});

// GET /api/workspaces/extensions - 获取工作区已安装扩展
router.get('/workspaces/extensions', async (req, res) => {
  try {
    const { workspacePath } = req.query;
    if (!workspacePath) {
      return res.status(400).json({
        error: 'Missing required query parameter: workspacePath',
        code: 'MISSING_REQUIRED_PARAMETER'
      });
    }
    const result = await ExtensionService.getWorkspaceExtensions(workspacePath);
    if (result.success) {
      res.json(result);
    } else {
      res.status(404).json(result);
    }
  } catch (error) {
    res.status(500).json({ error: error.message, code: 'INTERNAL_ERROR' });
  }
});

// GET /api/templates - 获取模板列表
router.get('/templates', async (req, res) => {
  try {
    const result = await ExtensionService.getTemplates(req.query);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message, code: 'INTERNAL_ERROR' });
  }
});

// POST /api/extensions/from-template - 基于模板创建扩展
router.post('/extensions/from-template', async (req, res) => {
  try {
    const { templateId, name, parameters } = req.body;
    if (!templateId || !name) {
      return res.status(400).json({
        error: 'Missing required fields: templateId, name',
        code: 'MISSING_REQUIRED_FIELD'
      });
    }
    const result = await ExtensionService.createFromTemplate(templateId, { name, parameters });
    if (result.success) {
      res.status(201).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({ error: error.message, code: 'INTERNAL_ERROR' });
  }
});

module.exports = router;
```

- [ ] **Step 2: Verify file compiles**

Run: `node -c web/server/src/routes/extensions.js`
Expected: No syntax errors

- [ ] **Step 3: Commit**

```bash
git add web/server/src/routes/extensions.js
git commit -m "feat: add extensions API router"
```

---

### Task 16: Register router in main app

**Reference:** Check `web/server/src/index.js` for how routes are registered

**Files:**
- Modify: `web/server/src/index.js`

- [ ] **Step 1: Add router registration**

Find where other routes are registered and add:

```javascript
const extensionsRouter = require('./routes/extensions');
app.use('/api', extensionsRouter);
```

- [ ] **Step 2: Verify server starts**

Run: `cd web/server && npm start &`
Expected: Server starts without errors

- [ ] **Step 3: Test API endpoint**

Run: `curl http://localhost:3000/api/extensions`
Expected: Returns JSON with extensions list

- [ ] **Step 4: Stop server and commit**

```bash
# Stop the server
git add web/server/src/index.js
git commit -m "feat: register extensions router"
```

---

### Task 17: Create API tests

**Reference:** Check `web/server/tests/stats-api.test.js` for the pattern

**Files:**
- Create: `web/server/tests/extensions-api.test.js`

- [ ] **Step 1: Write the API tests**

```javascript
const request = require('supertest');
const express = require('express');
const ExtensionService = require('../src/services/extensions');

// Create test app
const app = express();
app.use(express.json());
const extensionsRouter = require('../src/routes/extensions');
app.use('/api', extensionsRouter);

describe('Extensions API', () => {
  describe('POST /api/extensions', () => {
    test('should create a new extension', async () => {
      const data = {
        name: 'api-test-commit',
        type: 'command',
        description: 'API test commit command',
        content: '# API Test Commit\n\nPlease create a commit.',
        tags: ['git', 'api-test']
      };

      const res = await request(app)
        .post('/api/extensions')
        .send(data);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.name).toBe('api-test-commit');

      // Cleanup
      await ExtensionService.deleteExtension(res.body.data.id);
    });

    test('should validate required fields', async () => {
      const data = {
        name: 'incomplete'
      };

      const res = await request(app)
        .post('/api/extensions')
        .send(data);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('GET /api/extensions', () => {
    test('should return extensions list', async () => {
      const res = await request(app)
        .get('/api/extensions');

      expect(res.status).toBe(200);
      expect(res.body.items).toBeDefined();
      expect(Array.isArray(res.body.items)).toBe(true);
    });

    test('should filter by type', async () => {
      const res = await request(app)
        .get('/api/extensions?type=command');

      expect(res.status).toBe(200);
      expect(res.body.items).toBeDefined();
    });
  });

  describe('GET /api/extensions/:id', () => {
    test('should return extension by id', async () => {
      // First create an extension
      const created = await ExtensionService.createExtension({
        name: 'test-get',
        type: 'command',
        content: '# Test'
      });

      const res = await request(app)
        .get(`/api/extensions/${created.data.id}`);

      expect(res.status).toBe(200);
      expect(res.body.name).toBe('test-get');

      // Cleanup
      await ExtensionService.deleteExtension(created.data.id);
    });

    test('should return 404 for non-existent extension', async () => {
      const res = await request(app)
        .get('/api/extensions/99999');

      expect(res.status).toBe(404);
      expect(res.body.code).toBe('EXTENSION_NOT_FOUND');
    });
  });

  describe('PUT /api/extensions/:id', () => {
    test('should update extension', async () => {
      const created = await ExtensionService.createExtension({
        name: 'test-update',
        type: 'command',
        description: 'Original',
        content: '# Test'
      });

      const res = await request(app)
        .put(`/api/extensions/${created.data.id}`)
        .send({ description: 'Updated' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.description).toBe('Updated');

      // Cleanup
      await ExtensionService.deleteExtension(created.data.id);
    });
  });

  describe('DELETE /api/extensions/:id', () => {
    test('should delete extension', async () => {
      const created = await ExtensionService.createExtension({
        name: 'test-delete',
        type: 'command',
        content: '# Test'
      });

      const res = await request(app)
        .delete(`/api/extensions/${created.data.id}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });

  describe('GET /api/workspaces/extensions', () => {
    test('should require workspacePath parameter', async () => {
      const res = await request(app)
        .get('/api/workspaces/extensions');

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('MISSING_REQUIRED_PARAMETER');
    });
  });

  describe('POST /api/extensions/:id/install', () => {
    test('should require workspacePath in body', async () => {
      const res = await request(app)
        .post('/api/extensions/1/install')
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('MISSING_REQUIRED_FIELD');
    });
  });

  describe('DELETE /api/workspaces/extensions', () => {
    test('should require all parameters', async () => {
      const res = await request(app)
        .delete('/api/workspaces/extensions')
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('MISSING_REQUIRED_FIELD');
    });
  });

  describe('GET /api/templates', () => {
    test('should return templates list', async () => {
      const res = await request(app)
        .get('/api/templates');

      expect(res.status).toBe(200);
      expect(res.body.items).toBeDefined();
    });
  });

  describe('POST /api/extensions/from-template', () => {
    test('should require templateId and name', async () => {
      const res = await request(app)
        .post('/api/extensions/from-template')
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('MISSING_REQUIRED_FIELD');
    });
  });
});
```

- [ ] **Step 2: Run tests**

Run: `cd web/server && npm test -- extensions-api.test.js`
Expected: All tests pass

- [ ] **Step 3: Commit**

```bash
git add web/server/tests/extensions-api.test.js
git commit -m "test: add extensions API tests"
```

---

## Phase 6: CLI Commands

### Task 18: Create ExtensionsCommands class

**Reference:** Check `cli/src/commands/config.mjs` for the pattern

**Files:**
- Create: `cli/src/commands/extensions.mjs`

- [ ] **Step 1: Write the class skeleton**

```javascript
// cli/src/commands/extensions.mjs
import chalk from 'chalk';
import * as p from '@clack/prompts';
import { logger } from '../utils/logger.mjs';

export class ExtensionsCommands {
  constructor() {
    this.apiBase = 'http://localhost:3000/api';
  }

  /**
   * 列出所有扩展
   */
  async list(options = {}) {
    const { type, tag, search } = options;

    try {
      const queryParams = new URLSearchParams();
      if (type) queryParams.append('type', type);
      if (tag) queryParams.append('tag', tag);
      if (search) queryParams.append('search', search);

      const response = await fetch(`${this.apiBase}/extensions?${queryParams}`);
      const result = await response.json();

      if (!result.items) {
        console.log(chalk.gray('   (没有找到扩展)'));
        process.exit(0);
      }

      console.log(chalk.yellow.bold('\n[扩展列表]\n'));

      for (const ext of result.items) {
        const tags = ext.tags && ext.tags.length > 0
          ? chalk.gray(` (${ext.tags.join(', ')})`)
          : '';
        console.log(`   ${chalk.green(ext.name)} - ${ext.description}${tags}`);
      }
      console.log('');
    } catch (error) {
      logger.error('获取扩展列表失败:', error.message);
      process.exit(1);
    }
  }

  /**
   * 显示扩展详情
   */
  async show(name) {
    try {
      const response = await fetch(`${this.apiBase}/extensions`);
      const result = await response.json();
      
      const ext = result.items.find(e => e.name === name);
      if (!ext) {
        console.log(chalk.red(`未找到扩展: ${name}`));
        process.exit(1);
      }

      console.log(chalk.yellow.bold(`\n[扩展详情: ${ext.name}]\n`));
      console.log(`   类型: ${chalk.cyan(ext.type)}`);
      console.log(`   描述: ${ext.description || '无'}`);
      console.log(`   分类: ${ext.category || '无'}`);
      console.log(`   版本: ${ext.version || '无'}`);
      console.log(`   作者: ${ext.author || '无'}`);
      if (ext.tags && ext.tags.length > 0) {
        console.log(`   标签: ${ext.tags.join(', ')}`);
      }
      console.log('');
    } catch (error) {
      logger.error('获取扩展详情失败:', error.message);
      process.exit(1);
    }
  }

  /**
   * 创建新扩展
   */
  async create(name, options = {}) {
    const { type, fromTemplate } = options;

    try {
      let data;

      if (fromTemplate) {
        // 从模板创建
        const templatesResp = await fetch(`${this.apiBase}/templates?type=${type}`);
        const templates = await templatesResp.json();
        
        p.intro('创建扩展');
        const selectedTemplate = await p.select({
          message: '选择模板',
          options: templates.items.map(t => ({ value: t.id, label: t.name }))
        });

        if (p.isCancel(selectedTemplate)) process.exit(0);

        const parameters = {};
        // TODO: 收集模板参数

        const resp = await fetch(`${this.apiBase}/extensions/from-template`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ templateId: selectedTemplate, name, parameters })
        });
        data = await resp.json();
      } else {
        // 交互式创建
        p.intro('创建扩展');

        const extType = type || await p.select({
          message: '选择类型',
          options: [
            { value: 'command', label: '命令' },
            { value: 'agent', label: '代理' },
            { value: 'skill', label: '技能' },
            { value: 'mcp', label: 'MCP' }
          ]
        });

        if (p.isCancel(extType)) process.exit(0);

        const description = await p.text({ message: '描述:' });
        if (p.isCancel(description)) process.exit(0);

        const content = await p.text({ message: '内容:' });
        if (p.isCancel(content)) process.exit(0);

        const resp = await fetch(`${this.apiBase}/extensions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, type: extType, description, content })
        });
        data = await resp.json();
      }

      if (data.success) {
        console.log(chalk.green(`\n✓ 扩展 "${name}" 创建成功！\n`));
      } else {
        console.log(chalk.red(`\n✗ 创建失败: ${data.error}\n`));
        process.exit(1);
      }
    } catch (error) {
      logger.error('创建扩展失败:', error.message);
      process.exit(1);
    }
  }

  /**
   * 编辑扩展
   */
  async edit(name) {
    try {
      const response = await fetch(`${this.apiBase}/extensions`);
      const result = await response.json();
      
      const ext = result.items.find(e => e.name === name);
      if (!ext) {
        console.log(chalk.red(`未找到扩展: ${name}`));
        process.exit(1);
      }

      // 使用外部编辑器编辑
      const tmpFile = require('os').tmpdir() + `/${name}.md`;
      require('fs').writeFileSync(tmpFile, ext.content);

      const { spawn } = require('child_process');
      const editor = process.env.EDITOR || 'code';
      
      await new Promise((resolve, reject) => {
        const proc = spawn(editor, [tmpFile], { stdio: 'inherit' });
        proc.on('exit', resolve);
        proc.on('error', reject);
      });

      const newContent = require('fs').readFileSync(tmpFile, 'utf-8');
      require('fs').unlinkSync(tmpFile);

      const updateResp = await fetch(`${this.apiBase}/extensions/${ext.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: newContent })
      });
      const data = await updateResp.json();

      if (data.success) {
        console.log(chalk.green(`\n✓ 扩展 "${name}" 更新成功！\n`));
      } else {
        console.log(chalk.red(`\n✗ 更新失败: ${data.error}\n`));
        process.exit(1);
      }
    } catch (error) {
      logger.error('编辑扩展失败:', error.message);
      process.exit(1);
    }
  }

  /**
   * 删除扩展
   */
  async delete(name) {
    try {
      const response = await fetch(`${this.apiBase}/extensions`);
      const result = await response.json();
      
      const ext = result.items.find(e => e.name === name);
      if (!ext) {
        console.log(chalk.red(`未找到扩展: ${name}`));
        process.exit(1);
      }

      const confirm = await p.confirm({
        message: `确定要删除扩展 "${name}" 吗？`
      });

      if (p.isCancel(confirm) || !confirm) {
        console.log(chalk.gray('已取消'));
        process.exit(0);
      }

      const deleteResp = await fetch(`${this.apiBase}/extensions/${ext.id}`, {
        method: 'DELETE'
      });
      const data = await deleteResp.json();

      if (data.success) {
        console.log(chalk.green(`\n✓ 扩展 "${name}" 已删除\n`));
      } else {
        console.log(chalk.red(`\n✗ 删除失败: ${data.error}\n`));
        process.exit(1);
      }
    } catch (error) {
      logger.error('删除扩展失败:', error.message);
      process.exit(1);
    }
  }

  /**
   * 安装扩展到工作区
   */
  async install(name, options = {}) {
    const { workspace } = options;

    if (!workspace) {
      console.log(chalk.red('错误: 请使用 --workspace 指定工作区路径'));
      process.exit(1);
    }

    try {
      const response = await fetch(`${this.apiBase}/extensions`);
      const result = await response.json();
      
      const ext = result.items.find(e => e.name === name);
      if (!ext) {
        console.log(chalk.red(`未找到扩展: ${name}`));
        process.exit(1);
      }

      const installResp = await fetch(`${this.apiBase}/extensions/${ext.id}/install`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspacePath: workspace })
      });
      const data = await installResp.json();

      if (data.success) {
        console.log(chalk.green(`\n✓ 扩展 "${name}" 已安装到 ${workspace}\n`));
      } else {
        console.log(chalk.red(`\n✗ 安装失败: ${data.error || data.code}\n`));
        process.exit(1);
      }
    } catch (error) {
      logger.error('安装扩展失败:', error.message);
      process.exit(1);
    }
  }

  /**
   * 从工作区卸载扩展
   */
  async uninstall(name, options = {}) {
    const { workspace } = options;

    if (!workspace) {
      console.log(chalk.red('错误: 请使用 --workspace 指定工作区路径'));
      process.exit(1);
    }

    try {
      // 需要知道扩展的类型，先从工作区获取
      const wsResp = await fetch(`${this.apiBase}/workspaces/extensions?workspacePath=${encodeURIComponent(workspace)}`);
      const wsResult = await wsResp.json();

      let extType = null;
      for (const type of ['commands', 'agents', 'skills', 'mcp']) {
        const found = wsResult.data[type].find(e => e.name === name);
        if (found) {
          extType = type.slice(0, -1); // remove 's'
          break;
        }
      }

      if (!extType) {
        console.log(chalk.red(`工作区中未找到扩展: ${name}`));
        process.exit(1);
      }

      const uninstallResp = await fetch(`${this.apiBase}/workspaces/extensions`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ extensionName: name, extensionType: extType, workspacePath: workspace })
      });
      const data = await uninstallResp.json();

      if (data.success) {
        console.log(chalk.green(`\n✓ 扩展 "${name}" 已从 ${workspace} 卸载\n`));
      } else {
        console.log(chalk.red(`\n✗ 卸载失败: ${data.error || data.code}\n`));
        process.exit(1);
      }
    } catch (error) {
      logger.error('卸载扩展失败:', error.message);
      process.exit(1);
    }
  }

  /**
   * 列出工作区扩展
   */
  async listWorkspace(options = {}) {
    const { workspace } = options;

    if (!workspace) {
      console.log(chalk.red('错误: 请使用 --workspace 指定工作区路径'));
      process.exit(1);
    }

    try {
      const response = await fetch(`${this.apiBase}/workspaces/extensions?workspacePath=${encodeURIComponent(workspace)}`);
      const result = await response.json();

      if (!result.success) {
        console.log(chalk.red(`错误: ${result.error}`));
        process.exit(1);
      }

      console.log(chalk.yellow.bold(`\n[工作区扩展: ${workspace}]\n`));

      const { commands, agents, skills, mcp } = result.data;

      if (commands.length > 0) {
        console.log(chalk.cyan('命令:'));
        commands.forEach(c => console.log(`   - ${c.name}`));
      }
      if (agents.length > 0) {
        console.log(chalk.cyan('代理:'));
        agents.forEach(a => console.log(`   - ${a.name}`));
      }
      if (skills.length > 0) {
        console.log(chalk.cyan('技能:'));
        skills.forEach(s => console.log(`   - ${s.name}`));
      }
      if (mcp.length > 0) {
        console.log(chalk.cyan('MCP:'));
        mcp.forEach(m => console.log(`   - ${m.name}`));
      }

      if (commands.length + agents.length + skills.length + mcp.length === 0) {
        console.log(chalk.gray('   (没有安装任何扩展)'));
      }
      console.log('');
    } catch (error) {
      logger.error('获取工作区扩展失败:', error.message);
      process.exit(1);
    }
  }

  /**
   * 显示工作区状态
   */
  async status(options = {}) {
    const { workspace } = options;

    if (!workspace) {
      console.log(chalk.red('错误: 请使用 --workspace 指定工作区路径'));
      process.exit(1);
    }

    // 同 listWorkspace，但显示更详细的统计信息
    await this.listWorkspace({ workspace });
  }

  /**
   * 列出模板
   */
  async templatesList(options = {}) {
    const { type } = options;

    try {
      const queryParams = type ? `?type=${type}` : '';
      const response = await fetch(`${this.apiBase}/templates${queryParams}`);
      const result = await response.json();

      if (!result.items || result.items.length === 0) {
        console.log(chalk.gray('   (没有找到模板)'));
        process.exit(0);
      }

      console.log(chalk.yellow.bold('\n[扩展模板]\n'));

      for (const tmpl of result.items) {
        console.log(`   ${chalk.green(tmpl.name)} - ${tmpl.description || '无描述'} (${tmpl.type})`);
      }
      console.log('');
    } catch (error) {
      logger.error('获取模板列表失败:', error.message);
      process.exit(1);
    }
  }
}
```

- [ ] **Step 2: Verify file compiles**

Run: `node -c cli/src/commands/extensions.mjs`
Expected: No syntax errors

- [ ] **Step 3: Commit**

```bash
git add cli/src/commands/extensions.mjs
git commit -m "feat: add ExtensionsCommands class skeleton"
```

---

### Task 19: Register extensions command in CLI

**Reference:** Check `cli/src/index.mjs` for how commands are registered

**Files:**
- Modify: `cli/src/index.mjs`

- [ ] **Step 1: Import and register the command**

Add import and register the extensions command:

```javascript
import { ExtensionsCommands } from './commands/extensions.mjs';

// ... existing code ...

// Extensions commands
const extensionsCommands = new ExtensionsCommands();

// gnc extensions (默认列出所有扩展)
program
  .command('extensions')
  .description('管理 Claude 扩展')
  .action(async () => {
    await extensionsCommands.list();
  });

// gnc extensions:list
program
  .command('extensions:list')
  .description('列出所有扩展')
  .option('--type <type>', '按类型筛选')
  .option('--tag <tag>', '按标签筛选')
  .option('--search <keyword>', '搜索关键词')
  .action(async (options) => {
    await extensionsCommands.list(options);
  });

// gnc extensions show <name>
program
  .command('extensions:show <name>')
  .description('显示扩展详情')
  .action(async (name) => {
    await extensionsCommands.show(name);
  });

// gnc extensions create <name>
program
  .command('extensions:create <name>')
  .description('创建新扩展')
  .option('--type <type>', '扩展类型')
  .option('--from-template <template>', '从模板创建')
  .action(async (name, options) => {
    await extensionsCommands.create(name, options);
  });

// gnc extensions edit <name>
program
  .command('extensions:edit <name>')
  .description('编辑扩展')
  .action(async (name) => {
    await extensionsCommands.edit(name);
  });

// gnc extensions delete <name>
program
  .command('extensions:delete <name>')
  .description('删除扩展')
  .action(async (name) => {
    await extensionsCommands.delete(name);
  });

// gnc extensions install <name>
program
  .command('extensions:install <name>')
  .description('安装扩展到工作区')
  .option('--workspace <path>', '工作区路径')
  .action(async (name, options) => {
    await extensionsCommands.install(name, options);
  });

// gnc extensions uninstall <name>
program
  .command('extensions:uninstall <name>')
  .description('从工作区卸载扩展')
  .option('--workspace <path>', '工作区路径')
  .action(async (name, options) => {
    await extensionsCommands.uninstall(name, options);
  });

// gnc extensions list --workspace <path>
program
  .command('extensions:list-workspace')
  .description('列出工作区扩展')
  .option('--workspace <path>', '工作区路径')
  .action(async (options) => {
    await extensionsCommands.listWorkspace(options);
  });

// gnc extensions status --workspace <path>
program
  .command('extensions:status')
  .description('显示工作区扩展状态')
  .option('--workspace <path>', '工作区路径')
  .action(async (options) => {
    await extensionsCommands.status(options);
  });

// gnc extensions templates
program
  .command('extensions:templates')
  .description('列出扩展模板')
  .option('--type <type>', '按类型筛选')
  .action(async (options) => {
    await extensionsCommands.templatesList(options);
  });

// gnc extensions templates list
program
  .command('extensions:templates:list')
  .description('列出扩展模板')
  .option('--type <type>', '按类型筛选')
  .action(async (options) => {
    await extensionsCommands.templatesList(options);
  });
```

- [ ] **Step 2: Test command**

Run: `cd cli && node src/index.mjs extensions:list`
Expected: Shows extensions list

- [ ] **Step 3: Commit**

```bash
git add cli/src/index.mjs
git commit -m "feat: register extensions CLI command"
```

---

## Phase 7: Web UI (Frontend)

**Note:** This phase is marked as optional for the initial implementation. The core functionality (database, service, API, CLI) should be completed first.

### Task 20: Create extensions API client

**Files:**
- Create: `web/client/src/api/extensions.js`

- [ ] **Step 1: Write the API client**

```javascript
// web/client/src/api/extensions.js
const API_BASE = '/api';

export async function getExtensions(options = {}) {
  const queryParams = new URLSearchParams();
  if (options.type) queryParams.append('type', options.type);
  if (options.tag) queryParams.append('tag', options.tag);
  if (options.search) queryParams.append('search', options.search);
  if (options.page) queryParams.append('page', options.page);
  if (options.pageSize) queryParams.append('pageSize', options.pageSize);

  const response = await fetch(`${API_BASE}/extensions?${queryParams}`);
  return await response.json();
}

export async function getExtension(id) {
  const response = await fetch(`${API_BASE}/extensions/${id}`);
  return await response.json();
}

export async function createExtension(data) {
  const response = await fetch(`${API_BASE}/extensions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  return await response.json();
}

export async function updateExtension(id, data) {
  const response = await fetch(`${API_BASE}/extensions/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  return await response.json();
}

export async function deleteExtension(id) {
  const response = await fetch(`${API_BASE}/extensions/${id}`, {
    method: 'DELETE'
  });
  return await response.json();
}

export async function installExtension(id, workspacePath, force = false) {
  const response = await fetch(`${API_BASE}/extensions/${id}/install`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ workspacePath, force })
  });
  return await response.json();
}

export async function uninstallFromWorkspace(extensionName, extensionType, workspacePath) {
  const response = await fetch(`${API_BASE}/workspaces/extensions`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ extensionName, extensionType, workspacePath })
  });
  return await response.json();
}

export async function getWorkspaceExtensions(workspacePath) {
  const response = await fetch(`${API_BASE}/workspaces/extensions?workspacePath=${encodeURIComponent(workspacePath)}`);
  return await response.json();
}

export async function getTemplates(options = {}) {
  const queryParams = new URLSearchParams();
  if (options.type) queryParams.append('type', options.type);

  const response = await fetch(`${API_BASE}/templates?${queryParams}`);
  return await response.json();
}

export async function createFromTemplate(templateId, name, parameters = {}) {
  const response = await fetch(`${API_BASE}/extensions/from-template`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ templateId, name, parameters })
  });
  return await response.json();
}
```

- [ ] **Step 2: Commit**

```bash
git add web/client/src/api/extensions.js
git commit -m "feat: add extensions API client"
```

---

### Task 21: Create ExtensionsLibrary view

**Files:**
- Create: `web/client/src/views/ExtensionsLibrary.vue`

- [ ] **Step 1: Write the view component**

```vue
<template>
  <div class="extensions-library">
    <h2>扩展库</h2>

    <div class="filters">
      <select v-model="filterType" @change="loadExtensions">
        <option value="">所有类型</option>
        <option value="command">命令</option>
        <option value="agent">代理</option>
        <option value="skill">技能</option>
        <option value="mcp">MCP</option>
      </select>

      <input
        v-model="searchQuery"
        type="text"
        placeholder="搜索扩展..."
        @input="debounceSearch"
      />

      <button @click="showCreateModal = true">创建扩展</button>
    </div>

    <div class="extensions-list">
      <div
        v-for="ext in extensions"
        :key="ext.id"
        class="extension-card"
      >
        <h3>{{ ext.name }}</h3>
        <p>{{ ext.description }}</p>
        <div class="tags">
          <span v-for="tag in ext.tags" :key="tag" class="tag">{{ tag }}</span>
        </div>
        <div class="actions">
          <button @click="editExtension(ext)">编辑</button>
          <button @click="deleteExtension(ext.id)">删除</button>
          <button @click="installExtension(ext)">安装</button>
        </div>
      </div>
    </div>

    <!-- Create Extension Modal -->
    <div v-if="showCreateModal" class="modal">
      <div class="modal-content">
        <h3>创建扩展</h3>
        <form @submit.prevent="createExtension">
          <input v-model="newExt.name" placeholder="名称" required />
          <select v-model="newExt.type" required>
            <option value="command">命令</option>
            <option value="agent">代理</option>
            <option value="skill">技能</option>
            <option value="mcp">MCP</option>
          </select>
          <textarea v-model="newExt.content" placeholder="内容" required></textarea>
          <button type="submit">创建</button>
          <button type="button" @click="showCreateModal = false">取消</button>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import * as extensionsApi from '../api/extensions';

const extensions = ref([]);
const filterType = ref('');
const searchQuery = ref('');
const showCreateModal = ref(false);
const newExt = ref({
  name: '',
  type: 'command',
  description: '',
  content: '',
  tags: []
});

let searchTimeout = null;

async function loadExtensions() {
  const result = await extensionsApi.getExtensions({
    type: filterType.value,
    search: searchQuery.value
  });
  extensions.value = result.items || [];
}

function debounceSearch() {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(() => {
    loadExtensions();
  }, 300);
}

async function createExtension() {
  const result = await extensionsApi.createExtension(newExt.value);
  if (result.success) {
    showCreateModal.value = false;
    newExt.value = { name: '', type: 'command', description: '', content: '', tags: [] };
    await loadExtensions();
  } else {
    alert(result.error);
  }
}

async function deleteExtension(id) {
  if (confirm('确定要删除这个扩展吗？')) {
    const result = await extensionsApi.deleteExtension(id);
    if (result.success) {
      await loadExtensions();
    } else {
      alert(result.error);
    }
  }
}

async function installExtension(ext) {
  const workspacePath = prompt('输入工作区路径:');
  if (workspacePath) {
    const result = await extensionsApi.installExtension(ext.id, workspacePath);
    if (result.success) {
      alert('安装成功！');
    } else {
      alert(result.error || result.code);
    }
  }
}

async function editExtension(ext) {
  // 简单实现：使用 prompt 获取新内容
  const newDescription = prompt('输入新描述:', ext.description);
  if (newDescription !== null) {
    const result = await extensionsApi.updateExtension(ext.id, { description: newDescription });
    if (result.success) {
      await loadExtensions();
    } else {
      alert(result.error);
    }
  }
}

onMounted(() => {
  loadExtensions();
});
</script>

<style scoped>
.extensions-library {
  padding: 20px;
}

.filters {
  display: flex;
  gap: 10px;
  margin-bottom: 20px;
}

.extensions-list {
  display: grid;
  gap: 15px;
}

.extension-card {
  border: 1px solid #ddd;
  border-radius: 8px;
  padding: 15px;
}

.tags {
  margin: 10px 0;
}

.tag {
  display: inline-block;
  background: #e0e0e0;
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 12px;
  margin-right: 5px;
}

.actions {
  display: flex;
  gap: 10px;
}

.modal {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
}

.modal-content {
  background: white;
  padding: 20px;
  border-radius: 8px;
  width: 500px;
}

.modal-content form {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
</style>
```

- [ ] **Step 2: Commit**

```bash
git add web/client/src/views/ExtensionsLibrary.vue
git commit -m "feat: add ExtensionsLibrary view"
```

---

### Task 22: Add route for ExtensionsLibrary

**Reference:** Check `web/client/src/router.js` for existing routes

**Files:**
- Modify: `web/client/src/router.js`

- [ ] **Step 1: Add the route**

```javascript
import ExtensionsLibrary from './views/ExtensionsLibrary.vue';

// Add to routes array:
{
  path: '/extensions',
  name: 'ExtensionsLibrary',
  component: ExtensionsLibrary
}
```

- [ ] **Step 2: Commit**

```bash
git add web/client/src/router.js
git commit -m "feat: add ExtensionsLibrary route"
```

---

## Completion Checklist

After completing all tasks:

- [ ] All tests pass: `cd web/server && npm test`
- [ ] API endpoints respond correctly
- [ ] CLI commands work as expected
- [ ] Database tables created successfully
- [ ] Code follows existing patterns
- [ ] No console errors or warnings

---

## Notes

- This plan follows TDD: write test → run test (fail) → implement → run test (pass) → commit
- Each task is atomic and can be completed independently
- Error handling follows existing project patterns
- All database operations use the `db` module from `src/db/mysql.js`
- File operations use `fs-extra` for safety and cross-platform compatibility
