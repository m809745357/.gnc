# GNC Web 管理后台实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-step. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 构建 GNC 配置管理系统的 Web 管理后台，提供可视化的配置 CRUD 界面。

**Architecture:** 前后端分离架构，Express 后端提供 RESTful API，Vue 3 前端构建 Dashboard 风格界面，Monaco Editor 编辑 JSON 配置，后端直接读写 `~/.gnc/configs/` 目录的 JSON 文件。

**Tech Stack:** Vue 3 + Vite + Tailwind CSS + Monaco Editor (前端) | Express + Jest + Supertest (后端)

---

## 文件结构规划

### 后端文件

| 文件路径 | 职责 |
|---------|------|
| `web/server/package.json` | 后端依赖配置 |
| `web/server/src/index.js` | Express 入口，服务器启动 |
| `web/server/src/routes/config.js` | 配置 API 路由 |
| `web/server/src/middleware/errorHandler.js` | 统一错误处理中间件 |
| `web/server/src/utils/template.js` | 配置模板工具 |
| `web/server/tests/config.test.js` | API 单元测试 |

### 前端文件

| 文件路径 | 职责 |
|---------|------|
| `web/client/package.json` | 前端依赖配置 |
| `web/client/vite.config.js` | Vite 配置（含代理） |
| `web/client/tailwind.config.js` | Tailwind 主题配置 |
| `web/client/postcss.config.js` | PostCSS 配置 |
| `web/client/index.html` | HTML 入口 |
| `web/client/src/main.js` | Vue 应用入口 |
| `web/client/src/App.vue` | 根组件（路由布局） |
| `web/client/src/router/index.js` | Vue Router 配置 |
| `web/client/src/views/ConfigList.vue` | 配置列表页 |
| `web/client/src/views/ConfigDetail.vue` | 配置详情/编辑页 |
| `web/client/src/components/ConfigCard.vue` | 配置卡片组件 |
| `web/client/src/components/ConfigEditor.vue` | Monaco Editor 封装 |
| `web/client/src/components/ConfirmModal.vue` | 确认弹窗组件 |
| `web/client/src/components/Toast.vue` | Toast 提示组件 |
| `web/client/src/composables/useToast.js` | Toast 逻辑复用 |
| `web/client/src/api/config.js` | API 调用封装 |
| `web/tests/e2e/config.spec.js` | E2E 测试 |

### 根级文件

| 文件路径 | 职责 |
|---------|------|
| `web/package.json` | 统一依赖和脚本管理 |
| `web/README.md` | 使用说明文档 |

---

## 任务分解

### Task 1: 创建项目结构和根级 package.json

**Files:**
- Create: `web/package.json`
- Create: `web/README.md`
- Create: `web/server/package.json`
- Create: `web/client/package.json`

- [ ] **Step 1: 创建 web 目录**

```bash
mkdir -p web/server/src/{routes,middleware,utils,tests}
mkdir -p web/client/src/{views,components,composables,api,router}
```

- [ ] **Step 2: 创建根级 package.json**

```json
{
  "name": "gnc-web",
  "version": "1.0.0",
  "description": "GNC 配置管理 Web 管理后台",
  "private": true,
  "scripts": {
    "install:all": "npm run install:server && npm run install:client",
    "install:server": "cd server && npm install",
    "install:client": "cd client && npm install",
    "build": "cd client && npm run build",
    "start": "cd server && npm start",
    "dev": "concurrently \"npm run dev:server\" \"npm run dev:client\"",
    "dev:server": "cd server && npm run dev",
    "dev:client": "cd client && npm run dev",
    "test": "npm run test:server && npm run test:client",
    "test:server": "cd server && npm test",
    "test:client": "cd client && npm test"
  },
  "devDependencies": {
    "concurrently": "^8.2.0"
  }
}
```

- [ ] **Step 3: 创建 README.md**

```markdown
# GNC Web 管理后台

可视化管理 Claude Code 配置文件。

## 快速开始

```bash
# 安装依赖
npm run install:all

# 开发模式
npm run dev

# 构建
npm run build

# 启动服务
npm start
```

访问 http://localhost:3000
```

- [ ] **Step 4: 创建 server/package.json**

```json
{
  "name": "gnc-web-server",
  "version": "1.0.0",
  "main": "src/index.js",
  "scripts": {
    "start": "node src/index.js",
    "dev": "nodemon src/index.js",
    "test": "jest"
  },
  "dependencies": {
    "express": "^4.18.0",
    "cors": "^2.8.5"
  },
  "devDependencies": {
    "nodemon": "^3.0.0",
    "jest": "^29.7.0",
    "supertest": "^6.3.0"
  },
  "jest": {
    "testEnvironment": "node",
    "coverageDirectory": "coverage",
    "collectCoverageFrom": [
      "src/**/*.js",
      "!src/**/*.test.js"
    ]
  }
}
```

- [ ] **Step 5: 创建 client/package.json**

```json
{
  "name": "gnc-web-client",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview",
    "test": "playwright test"
  },
  "dependencies": {
    "vue": "^3.4.0",
    "vue-router": "^4.2.0",
    "monaco-editor": "^0.45.0"
  },
  "devDependencies": {
    "@vitejs/plugin-vue": "^5.0.0",
    "vite": "^5.0.0",
    "tailwindcss": "^3.4.0",
    "postcss": "^8.4.0",
    "autoprefixer": "^10.4.0",
    "@playwright/test": "^1.40.0"
  }
}
```

- [ ] **Step 6: Commit**

```bash
git add web/
git commit -m "feat(web): 初始化项目结构和 package.json"
```

---

### Task 2: 实现后端 Express 服务器基础框架

**Files:**
- Create: `web/server/src/index.js`

- [ ] **Step 1: 创建 Express 入口文件**

```javascript
// web/server/src/index.js
const express = require('express');
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

// 中间件
app.use(express.json());

// 开发模式 CORS
if (process.env.NODE_ENV === 'development') {
  app.use(cors({ origin: 'http://localhost:5173' }));
}

// 静态文件托管（构建后的前端）
const clientDistPath = path.join(__dirname, '../../client/dist');
app.use(express.static(clientDistPath));

// API 路由
app.use('/api', require('./routes/config'));

// SPA 路由支持
app.get('*', (req, res) => {
  res.sendFile(path.join(clientDistPath, 'index.html'));
});

// 错误处理
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({
    error: err.message || '服务器错误',
    code: err.code || 'INTERNAL_ERROR'
  });
});

// 启动服务器（仅监听 localhost）
app.listen(PORT, '127.0.0.1', () => {
  console.log(`GNC Web 管理后台已启动: http://localhost:${PORT}`);
});
```

- [ ] **Step 2: 创建空路由占位文件**

```javascript
// web/server/src/routes/config.js
const express = require('express');
const router = express.Router();

// 占位路由，后续实现
router.get('/configs', (req, res) => {
  res.json([]);
});

module.exports = router;
```

- [ ] **Step 3: Commit**

```bash
git add web/server/src/
git commit -m "feat(server): 实现 Express 服务器基础框架"
```

---

### Task 3: 实现配置模板工具

**Files:**
- Create: `web/server/src/utils/template.js`
- Test: `web/server/tests/template.test.js`

- [ ] **Step 1: 编写失败的测试**

```javascript
// web/server/tests/template.test.js
const { getConfigTemplate } = require('../src/utils/template');

describe('getConfigTemplate', () => {
  // 注意：getConfigTemplate 是纯函数，不涉及文件系统操作，无需 cleanup

  test('返回完整的配置模板', () => {
    const template = getConfigTemplate();
    expect(template).toHaveProperty('$schema');
    expect(template).toHaveProperty('model');
    expect(template).toHaveProperty('env');
    expect(template).toHaveProperty('permissions');
    expect(template.permissions).toHaveProperty('allow');
    expect(template.permissions).toHaveProperty('deny');
  });

  test('允许覆盖 model 参数', () => {
    const template = getConfigTemplate('glm-4-flash');
    expect(template.model).toBe('glm-4-flash');
  });
});
```

- [ ] **Step 2: 运行测试验证失败**

```bash
cd web/server
npm test tests/template.test.js
```
Expected: FAIL with "getConfigTemplate is not defined"

- [ ] **Step 3: 实现配置模板工具**

```javascript
// web/server/src/utils/template.js
/**
 * 获取配置模板
 * @param {string} model - 模型名称，默认为 glm-4.7
 * @returns {object} 配置模板对象
 */
function getConfigTemplate(model = 'glm-4.7') {
  return {
    $schema: 'https://json.schemastore.org/claude-code-settings.json',
    model,
    env: {},
    permissions: {
      allow: [],
      deny: []
    }
  };
}

module.exports = { getConfigTemplate };
```

- [ ] **Step 4: 运行测试验证通过**

```bash
cd web/server
npm test tests/template.test.js
```
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add web/server/src/utils/ web/server/tests/
git commit -m "feat(server): 添加配置模板工具"
```

---

### Task 4: 实现 GET /api/configs 接口

**Files:**
- Modify: `web/server/src/routes/config.js`
- Test: `web/server/tests/config.test.js`

- [ ] **Step 1: 编写失败的测试**

```javascript
// web/server/tests/config.test.js
const request = require('supertest');
const app = require('../src/index');

describe('Config API - GET /api/configs', () => {
  test('返回配置列表数组', async () => {
    const res = await request(app).get('/api/configs');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  test('每个配置包含 name、model、isDefault 字段', async () => {
    const res = await request(app).get('/api/configs');
    if (res.body.length > 0) {
      expect(res.body[0]).toHaveProperty('name');
      expect(res.body[0]).toHaveProperty('model');
      expect(res.body[0]).toHaveProperty('isDefault');
    }
  });
});
```

- [ ] **Step 2: 运行测试验证失败**

```bash
cd web/server
npm test tests/config.test.js
```
Expected: FAIL 或返回空数组

- [ ] **Step 3: 实现 GET /api/configs 路由**

```javascript
// web/server/src/routes/config.js
const express = require('express');
const fs = require('fs').promises;
const path = require('path');

const router = express.Router();

const CONFIGS_DIR = path.join(process.env.HOME || process.env.USERPROFILE, '.gnc/configs');
const DEFAULT_FILE = path.join(process.env.HOME || process.env.USERPROFILE, '.gnc/default');

// 读取当前默认配置
async function getDefaultConfigName() {
  try {
    const content = await fs.readFile(DEFAULT_FILE, 'utf8');
    return content.trim();
  } catch {
    return null;
  }
}

// GET /api/configs - 获取所有配置列表
router.get('/configs', async (req, res) => {
  try {
    const files = await fs.readdir(CONFIGS_DIR);
    const jsonFiles = files.filter(f => f.endsWith('.json'));

    const defaultName = await getDefaultConfigName();

    const configs = await Promise.all(
      jsonFiles.map(async (file) => {
        const name = path.basename(file, '.json');
        const filePath = path.join(CONFIGS_DIR, file);

        try {
          const content = JSON.parse(await fs.readFile(filePath, 'utf8'));
          return {
            name,
            model: content.model || 'unknown',
            isDefault: name === defaultName
          };
        } catch {
          return {
            name,
            model: 'error',
            isDefault: name === defaultName
          };
        }
      })
    );

    res.json(configs);
  } catch (err) {
    res.status(500).json({
      error: '无法读取配置列表',
      code: 'READ_CONFIGS_ERROR'
    });
  }
});

module.exports = router;
```

- [ ] **Step 4: 运行测试验证通过**

```bash
cd web/server
npm test tests/config.test.js
```
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add web/server/src/routes/ web/server/tests/
git commit -m "feat(server): 实现 GET /api/configs 接口"
```

---

### Task 5: 实现 GET /api/configs/:name 接口

**Files:**
- Modify: `web/server/src/routes/config.js`
- Modify: `web/server/tests/config.test.js`

- [ ] **Step 1: 编写失败的测试**

在 `web/server/tests/config.test.js` 中添加：

```javascript
describe('Config API - GET /api/configs/:name', () => {
  test('返回配置详情', async () => {
    const res = await request(app).get('/api/configs/glm-pro');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('model');
  });

  test('无效名称返回 400', async () => {
    const res = await request(app).get('/api/configs/invalid name!');
    expect(res.status).toBe(400);
  });

  test('不存在的配置返回 404', async () => {
    const res = await request(app).get('/api/configs/nonexistent');
    expect(res.status).toBe(404);
  });
});
```

- [ ] **Step 2: 运行测试验证失败**

```bash
cd web/server
npm test tests/config.test.js
```
Expected: FAIL

- [ ] **Step 3: 实现 GET /api/configs/:name 路由**

```javascript
// 在 web/server/src/routes/config.js 的 module.exports 前添加：

// GET /api/configs/:name - 获取单个配置详情
router.get('/configs/:name', async (req, res) => {
  const { name } = req.params;

  // 校验配置名称，防止路径遍历
  if (!/^[a-zA-Z0-9_-]+$/.test(name)) {
    return res.status(400).json({
      error: '配置名称格式不正确',
      code: 'INVALID_CONFIG_NAME'
    });
  }

  const filePath = path.join(CONFIGS_DIR, `${name}.json`);

  try {
    const content = await fs.readFile(filePath, 'utf8');
    const config = JSON.parse(content);
    res.json(config);
  } catch (err) {
    // ENOENT 错误表示文件不存在
    if (err.code === 'ENOENT') {
      res.status(404).json({
        error: '配置不存在',
        code: 'CONFIG_NOT_FOUND',
        details: { name }
      });
    } else {
      res.status(500).json({
        error: '无法读取配置文件',
        code: 'READ_CONFIG_ERROR'
      });
    }
  }
});
```

- [ ] **Step 4: 运行测试验证通过**

```bash
cd web/server
npm test tests/config.test.js
```
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add web/server/src/routes/config.js web/server/tests/config.test.js
git commit -m "feat(server): 实现 GET /api/configs/:name 接口"
```

---

### Task 6: 实现 POST /api/configs 接口（创建配置）

**Files:**
- Modify: `web/server/src/routes/config.js`
- Modify: `web/server/tests/config.test.js`

- [ ] **Step 1: 编写失败的测试**

在 `web/server/tests/config.test.js` 中添加：

```javascript
describe('Config API - POST /api/configs', () => {
  const TEST_CREATE_NAME = 'test-tdd-create';

  afterAll(async () => {
    // 清理测试配置
    try {
      await fs.unlink(path.join(CONFIGS_DIR, `${TEST_CREATE_NAME}.json`));
    } catch {}
  });

  test('创建新配置成功', async () => {
    const res = await request(app)
      .post('/api/configs')
      .send({ name: TEST_CREATE_NAME });
    expect(res.status).toBe(201);
    expect(res.body.name).toBe(TEST_CREATE_NAME);
    expect(res.body.content).toHaveProperty('model');
  });

  test('空名称返回 400', async () => {
    const res = await request(app)
      .post('/api/configs')
      .send({ name: '' });
    expect(res.status).toBe(400);
  });

  test('无效名称返回 400', async () => {
    const res = await request(app)
      .post('/api/configs')
      .send({ name: 'invalid name!' });
    expect(res.status).toBe(400);
  });

  test('名称过长返回 400', async () => {
    const longName = 'a'.repeat(51);
    const res = await request(app)
      .post('/api/configs')
      .send({ name: longName });
    expect(res.status).toBe(400);
  });

  test('重复配置名返回 409', async () => {
    // 先创建一次
    await request(app).post('/api/configs').send({ name: TEST_CREATE_NAME });

    // 再次创建同名配置
    const res = await request(app)
      .post('/api/configs')
      .send({ name: TEST_CREATE_NAME });
    expect(res.status).toBe(409);
  });
});
```

- [ ] **Step 2: 运行测试验证失败**

```bash
cd web/server
npm test tests/config.test.js
```
Expected: FAIL

- [ ] **Step 3: 实现 POST /api/configs 路由**

```javascript
// 在 web/server/src/routes/config.js 中引入模板工具：
const { getConfigTemplate } = require('../utils/template');

// 在 router.get('/configs/:name', ...) 后添加：

// POST /api/configs - 创建新配置
router.post('/configs', async (req, res) => {
  const { name, content } = req.body;

  // 校验名称
  if (!name || typeof name !== 'string') {
    return res.status(400).json({
      error: '配置名称不能为空',
      code: 'MISSING_CONFIG_NAME'
    });
  }

  if (!/^[a-zA-Z0-9_-]+$/.test(name)) {
    return res.status(400).json({
      error: '配置名称格式不正确，仅允许字母、数字、- 和 _',
      code: 'INVALID_CONFIG_NAME'
    });
  }

  if (name.length < 1 || name.length > 50) {
    return res.status(400).json({
      error: '配置名称长度必须在 1-50 字符之间',
      code: 'INVALID_CONFIG_NAME_LENGTH'
    });
  }

  const filePath = path.join(CONFIGS_DIR, `${name}.json`);

  // 检查是否已存在
  try {
    await fs.access(filePath);
    return res.status(409).json({
      error: '配置名称已存在',
      code: 'CONFIG_EXISTS',
      details: { name }
    });
  } catch {
    // 文件不存在，继续创建
  }

  // 使用提供的内容或模板
  const configContent = content || getConfigTemplate();

  try {
    await fs.writeFile(filePath, JSON.stringify(configContent, null, 2), 'utf8');
    res.status(201).json({ name, content: configContent });
  } catch (err) {
    res.status(500).json({
      error: '无法创建配置文件',
      code: 'CREATE_CONFIG_ERROR'
    });
  }
});
```

- [ ] **Step 4: 运行测试验证通过**

```bash
cd web/server
npm test tests/config.test.js
```
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add web/server/src/routes/config.js web/server/tests/config.test.js
git commit -m "feat(server): 实现 POST /api/configs 接口"
```

---

### Task 7: 实现 PUT /api/configs/:name 接口（更新配置）

**Files:**
- Modify: `web/server/src/routes/config.js`
- Modify: `web/server/tests/config.test.js`

- [ ] **Step 1: 编写失败的测试**

在 `web/server/tests/config.test.js` 中添加：

```javascript
describe('Config API - PUT /api/configs/:name', () => {
  const TEST_UPDATE_NAME = 'test-tdd-update';

  beforeEach(async () => {
    // 创建测试配置
    await request(app).post('/api/configs').send({ name: TEST_UPDATE_NAME });
  });

  afterAll(async () => {
    // 清理测试配置
    try {
      await fs.unlink(path.join(CONFIGS_DIR, `${TEST_UPDATE_NAME}.json`));
    } catch {}
  });

  test('更新配置成功', async () => {
    const res = await request(app)
      .put(`/api/configs/${TEST_UPDATE_NAME}`)
      .send({ model: 'test-updated', env: {} });
    expect(res.status).toBe(200);
    expect(res.body.model).toBe('test-updated');
  });

  test('无效名称返回 400', async () => {
    const res = await request(app)
      .put('/api/configs/invalid name!')
      .send({ model: 'test' });
    expect(res.status).toBe(400);
  });

  test('空内容返回 400', async () => {
    const res = await request(app)
      .put(`/api/configs/${TEST_UPDATE_NAME}`)
      .send(null);
    expect(res.status).toBe(400);
  });

  test('不存在的配置返回 404', async () => {
    const res = await request(app)
      .put('/api/configs/nonexistent')
      .send({ model: 'test' });
    expect(res.status).toBe(404);
  });
});
```

- [ ] **Step 2: 运行测试验证失败**

```bash
cd web/server
npm test tests/config.test.js
```
Expected: FAIL

- [ ] **Step 3: 实现 PUT /api/configs/:name 路由**

```javascript
// 在 web/server/src/routes/config.js 中 POST /api/configs 后添加：

// PUT /api/configs/:name - 更新配置内容
router.put('/configs/:name', async (req, res) => {
  const { name } = req.params;
  const content = req.body;

  // 校验名称
  if (!/^[a-zA-Z0-9_-]+$/.test(name)) {
    return res.status(400).json({
      error: '配置名称格式不正确',
      code: 'INVALID_CONFIG_NAME'
    });
  }

  // 校验内容
  if (!content || typeof content !== 'object') {
    return res.status(400).json({
      error: '配置内容不能为空',
      code: 'MISSING_CONFIG_CONTENT'
    });
  }

  const filePath = path.join(CONFIGS_DIR, `${name}.json`);

  // 检查配置是否存在
  try {
    await fs.access(filePath);
  } catch {
    return res.status(404).json({
      error: '配置不存在',
      code: 'CONFIG_NOT_FOUND',
      details: { name }
    });
  }

  try {
    await fs.writeFile(filePath, JSON.stringify(content, null, 2), 'utf8');
    res.json(content);
  } catch (err) {
    res.status(500).json({
      error: '无法更新配置文件',
      code: 'UPDATE_CONFIG_ERROR'
    });
  }
});
```

- [ ] **Step 4: 运行测试验证通过**

```bash
cd web/server
npm test tests/config.test.js
```
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add web/server/src/routes/config.js web/server/tests/config.test.js
git commit -m "feat(server): 实现 PUT /api/configs/:name 接口"
```

---

### Task 8: 实现 DELETE /api/configs/:name 接口

**Files:**
- Modify: `web/server/src/routes/config.js`
- Modify: `web/server/tests/config.test.js`

- [ ] **Step 1: 编写失败的测试**

在 `web/server/tests/config.test.js` 中添加：

```javascript
describe('Config API - DELETE /api/configs/:name', () => {
  const TEST_DELETE_NAME = 'test-tdd-delete';

  beforeEach(async () => {
    // 创建测试配置
    await request(app).post('/api/configs').send({ name: TEST_DELETE_NAME });
  });

  afterAll(async () => {
    // 清理测试配置（如果测试失败）
    try {
      await fs.unlink(path.join(CONFIGS_DIR, `${TEST_DELETE_NAME}.json`));
    } catch {}
  });

  test('删除配置成功', async () => {
    const res = await request(app).delete(`/api/configs/${TEST_DELETE_NAME}`);
    expect(res.status).toBe(204);
    expect(res.text).toBe('');

    // 验证文件已被删除
    const getRes = await request(app).get(`/api/configs/${TEST_DELETE_NAME}`);
    expect(getRes.status).toBe(404);
  });

  test('无效名称返回 400', async () => {
    const res = await request(app).delete('/api/configs/invalid name!');
    expect(res.status).toBe(400);
  });

  test('不存在的配置返回 404', async () => {
    const res = await request(app).delete('/api/configs/nonexistent');
    expect(res.status).toBe(404);
  });
});
```

- [ ] **Step 2: 运行测试验证失败**

```bash
cd web/server
npm test tests/config.test.js
```
Expected: FAIL

- [ ] **Step 3: 实现 DELETE /api/configs/:name 路由**

```javascript
// 在 web/server/src/routes/config.js 中 PUT /api/configs/:name 后添加：

// DELETE /api/configs/:name - 删除配置
router.delete('/configs/:name', async (req, res) => {
  const { name } = req.params;

  // 校验名称
  if (!/^[a-zA-Z0-9_-]+$/.test(name)) {
    return res.status(400).json({
      error: '配置名称格式不正确',
      code: 'INVALID_CONFIG_NAME'
    });
  }

  const filePath = path.join(CONFIGS_DIR, `${name}.json`);

  // 检查配置是否存在
  try {
    await fs.access(filePath);
  } catch {
    return res.status(404).json({
      error: '配置不存在',
      code: 'CONFIG_NOT_FOUND',
      details: { name }
    });
  }

  try {
    await fs.unlink(filePath);
    res.status(204).send();
  } catch (err) {
    res.status(500).json({
      error: '无法删除配置文件',
      code: 'DELETE_CONFIG_ERROR'
    });
  }
});
```

- [ ] **Step 4: 运行测试验证通过**

```bash
cd web/server
npm test tests/config.test.js
```
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add web/server/src/routes/config.js web/server/tests/config.test.js
git commit -m "feat(server): 实现 DELETE /api/configs/:name 接口"
```

---

### Task 9: 实现 GET /api/default 和 PUT /api/default 接口

**Files:**
- Modify: `web/server/src/routes/config.js`
- Modify: `web/server/tests/config.test.js`

- [ ] **Step 1: 编写失败的测试**

在 `web/server/tests/config.test.js` 中添加：

```javascript
describe('Config API - /api/default', () => {
  test('获取默认配置成功', async () => {
    const res = await request(app).get('/api/default');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('name');
  });

  test('设置默认配置成功', async () => {
    const res = await request(app)
      .put('/api/default')
      .send({ name: 'glm-pro' });
    expect(res.status).toBe(200);
    expect(res.body.name).toBe('glm-pro');
  });

  test('设置默认配置空名称返回 400', async () => {
    const res = await request(app)
      .put('/api/default')
      .send({ name: '' });
    expect(res.status).toBe(400);
  });

  test('设置默认配置无效名称返回 400', async () => {
    const res = await request(app)
      .put('/api/default')
      .send({ name: 'invalid name!' });
    expect(res.status).toBe(400);
  });

  test('设置不存在的配置返回 404', async () => {
    const res = await request(app)
      .put('/api/default')
      .send({ name: 'nonexistent-config-xyz' });
    expect(res.status).toBe(404);
  });
});
```

- [ ] **Step 2: 运行测试验证失败**

```bash
cd web/server
npm test tests/config.test.js
```
Expected: FAIL

- [ ] **Step 3: 实现默认配置相关路由**

```javascript
// 在 web/server/src/routes/config.js 中 DELETE /api/configs/:name 后、module.exports 前添加：

// GET /api/default - 获取当前默认配置
router.get('/default', async (req, res) => {
  const defaultName = await getDefaultConfigName();
  res.json({ name: defaultName || '' });
});

// PUT /api/default - 设置默认配置
router.put('/default', async (req, res) => {
  const { name } = req.body;

  // 校验名称
  if (!name || typeof name !== 'string') {
    return res.status(400).json({
      error: '配置名称不能为空',
      code: 'MISSING_CONFIG_NAME'
    });
  }

  // 校验名称格式
  if (!/^[a-zA-Z0-9_-]+$/.test(name)) {
    return res.status(400).json({
      error: '配置名称格式不正确',
      code: 'INVALID_CONFIG_NAME'
    });
  }

  // 检查配置是否存在
  const filePath = path.join(CONFIGS_DIR, `${name}.json`);
  try {
    await fs.access(filePath);
  } catch {
    return res.status(404).json({
      error: '配置不存在',
      code: 'CONFIG_NOT_FOUND',
      details: { name }
    });
  }

  try {
    await fs.writeFile(DEFAULT_FILE, name.trim(), 'utf8');
    res.json({ name: name.trim() });
  } catch (err) {
    res.status(500).json({
      error: '无法设置默认配置',
      code: 'SET_DEFAULT_ERROR'
    });
  }
});
```

- [ ] **Step 4: 运行测试验证通过**

```bash
cd web/server
npm test tests/config.test.js
```
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add web/server/src/routes/config.js web/server/tests/config.test.js
git commit -m "feat(server): 实现 GET/PUT /api/default 接口"
```

---

### Task 10: 实现错误处理中间件

**Files:**
- Create: `web/server/src/middleware/errorHandler.js`
- Modify: `web/server/src/index.js`

- [ ] **Step 1: 创建错误处理中间件**

```javascript
// web/server/src/middleware/errorHandler.js
function errorHandler(err, req, res, next) {
  console.error('[Error]', err);

  // 已定义的错误状态码
  const status = err.status || 500;
  const code = err.code || 'INTERNAL_ERROR';
  const message = err.message || '服务器内部错误';

  res.status(status).json({
    error: message,
    code,
    details: err.details || undefined
  });
}

module.exports = errorHandler;
```

- [ ] **Step 2: 在 Express 入口中使用中间件**

```javascript
// 修改 web/server/src/index.js，在错误处理部分：
const errorHandler = require('./middleware/errorHandler');

// 替换原有错误处理为：
app.use(errorHandler);
```

- [ ] **Step 3: Commit**

```bash
git add web/server/src/
git commit -m "feat(server): 实现统一错误处理中间件"
```

---

### Task 11: 运行所有后端测试验证

**Files:**
- Modify: `web/server/tests/config.test.js`

- [ ] **Step 1: 整理完整的测试文件**

确保 `web/server/tests/config.test.js` 包含所有测试用例：

```javascript
// web/server/tests/config.test.js
const request = require('supertest');
const app = require('../src/index');
const fs = require('fs').promises;
const path = require('path');

const CONFIGS_DIR = path.join(process.env.HOME || process.env.USERPROFILE, '.gnc/configs');
const TEST_CONFIG_NAME = 'test-api-config';

describe('Config API 完整测试', () => {
  // 清理测试配置
  afterAll(async () => {
    try {
      await fs.unlink(path.join(CONFIGS_DIR, `${TEST_CONFIG_NAME}.json`));
    } catch {}
  });

  describe('GET /api/configs', () => {
    test('返回配置列表', async () => {
      const res = await request(app).get('/api/configs');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });
  });

  describe('POST /api/configs', () => {
    test('创建新配置成功', async () => {
      const res = await request(app)
        .post('/api/configs')
        .send({ name: TEST_CONFIG_NAME });
      expect(res.status).toBe(201);
      expect(res.body.name).toBe(TEST_CONFIG_NAME);
    });

    test('重复配置名返回 409', async () => {
      const res = await request(app)
        .post('/api/configs')
        .send({ name: TEST_CONFIG_NAME });
      expect(res.status).toBe(409);
    });
  });

  describe('GET /api/configs/:name', () => {
    test('获取配置详情成功', async () => {
      const res = await request(app).get(`/api/configs/${TEST_CONFIG_NAME}`);
      expect(res.status).toBe(200);
    });

    test('不存在的配置返回 404', async () => {
      const res = await request(app).get('/api/configs/nonexistent');
      expect(res.status).toBe(404);
    });
  });

  describe('PUT /api/configs/:name', () => {
    test('更新配置成功', async () => {
      const res = await request(app)
        .put(`/api/configs/${TEST_CONFIG_NAME}`)
        .send({ model: 'test-updated', env: {} });
      expect(res.status).toBe(200);
    });
  });

  describe('DELETE /api/configs/:name', () => {
    test('删除配置成功', async () => {
      const res = await request(app).delete(`/api/configs/${TEST_CONFIG_NAME}`);
      expect(res.status).toBe(204);
    });

    test('删除不存在的配置返回 404', async () => {
      const res = await request(app).delete('/api/configs/nonexistent');
      expect(res.status).toBe(404);
    });
  });

  describe('/api/default', () => {
    test('获取默认配置成功', async () => {
      const res = await request(app).get('/api/default');
      expect(res.status).toBe(200);
    });

    test('设置默认配置成功', async () => {
      const res = await request(app)
        .put('/api/default')
        .send({ name: 'glm-pro' });
      expect(res.status).toBe(200);
    });
  });
});
```

- [ ] **Step 2: 运行所有测试**

```bash
cd web/server
npm test
```
Expected: 所有测试通过

- [ ] **Step 3: Commit（如有修改）**

```bash
git add web/server/tests/
git commit -m "test(server): 整理并验证 API 完整测试"
```

---

### Task 12: 创建前端项目配置文件

**Files:**
- Create: `web/client/vite.config.js`
- Create: `web/client/tailwind.config.js`
- Create: `web/client/postcss.config.js`
- Create: `web/client/index.html`

- [ ] **Step 1: 创建 Vite 配置**

```javascript
// web/client/vite.config.js
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import path from 'path';

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src')
    }
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true
      }
    }
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true
  }
});
```

- [ ] **Step 2: 创建 Tailwind 配置**

```javascript
// web/client/tailwind.config.js
export default {
  content: [
    "./index.html",
    "./src/**/*.{vue,js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'gnc-bg': '#1a1a2e',
        'gnc-card': '#16213e',
        'gnc-accent': '#0f4c75',
        'gnc-accent-hover': '#16649c',
      }
    },
  },
  plugins: [],
}
```

- [ ] **Step 3: 创建 PostCSS 配置**

```javascript
// web/client/postcss.config.js
export default {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
}
```

- [ ] **Step 4: 创建 HTML 入口**

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>GNC 配置管理后台</title>
</head>
<body class="bg-gnc-bg text-gray-100 min-h-screen">
  <div id="app"></div>
  <script type="module" src="/src/main.js"></script>
</body>
</html>
```

- [ ] **Step 5: Commit**

```bash
git add web/client/*.config.js web/client/index.html
git commit -m "feat(client): 创建前端项目配置"
```

---

### Task 13: 创建前端 API 封装

**Files:**
- Create: `web/client/src/api/config.js`

- [ ] **Step 1: 创建 API 调用模块**

```javascript
// web/client/src/api/config.js
const API_BASE = '/api';

/**
 * 获取所有配置列表
 * @returns {Promise<Array>} 配置列表
 */
export async function getConfigs() {
  const res = await fetch(`${API_BASE}/configs`);
  if (!res.ok) {
    throw new Error(`获取配置列表失败: ${res.status}`);
  }
  return res.json();
}

/**
 * 获取单个配置详情
 * @param {string} name 配置名称
 * @returns {Promise<object>} 配置内容
 */
export async function getConfig(name) {
  const res = await fetch(`${API_BASE}/configs/${name}`);
  if (!res.ok) {
    throw new Error(`获取配置失败: ${res.status}`);
  }
  return res.json();
}

/**
 * 创建新配置
 * @param {string} name 配置名称
 * @param {object} content 配置内容（可选）
 * @returns {Promise<object>} 创建结果
 */
export async function createConfig(name, content) {
  const res = await fetch(`${API_BASE}/configs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, content })
  });
  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.error || `创建配置失败: ${res.status}`);
  }
  return res.json();
}

/**
 * 更新配置
 * @param {string} name 配置名称
 * @param {object} content 配置内容
 * @returns {Promise<object>} 更新后的配置
 */
export async function updateConfig(name, content) {
  const res = await fetch(`${API_BASE}/configs/${name}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(content)
  });
  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.error || `更新配置失败: ${res.status}`);
  }
  return res.json();
}

/**
 * 删除配置
 * @param {string} name 配置名称
 * @returns {Promise<void>}
 */
export async function deleteConfig(name) {
  const res = await fetch(`${API_BASE}/configs/${name}`, {
    method: 'DELETE'
  });
  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.error || `删除配置失败: ${res.status}`);
  }
}

/**
 * 获取当前默认配置
 * @returns {Promise<object>} { name: string }
 */
export async function getDefaultConfig() {
  const res = await fetch(`${API_BASE}/default`);
  if (!res.ok) {
    throw new Error(`获取默认配置失败: ${res.status}`);
  }
  return res.json();
}

/**
 * 设置默认配置
 * @param {string} name 配置名称
 * @returns {Promise<object>} { name: string }
 */
export async function setDefaultConfig(name) {
  const res = await fetch(`${API_BASE}/default`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name })
  });
  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.error || `设置默认配置失败: ${res.status}`);
  }
  return res.json();
}
```

- [ ] **Step 2: Commit**

```bash
git add web/client/src/api/
git commit -m "feat(client): 创建 API 调用封装"
```

---

### Task 14: 创建 Toast 组件

**Files:**
- Create: `web/client/src/components/Toast.vue`
- Create: `web/client/src/composables/useToast.js`

- [ ] **Step 1: 创建 Toast 组件**

```vue
<!-- web/client/src/components/Toast.vue -->
<template>
  <Transition
    enter-active-class="transition ease-out duration-200"
    enter-from-class="opacity-0 -translate-y-2"
    enter-to-class="opacity-100 translate-y-0"
    leave-active-class="transition ease-in duration-150"
    leave-from-class="opacity-100 translate-y-0"
    leave-to-class="opacity-0 -translate-y-2"
  >
    <div
      v-if="visible"
      class="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-6 py-3 rounded-lg shadow-lg flex items-center gap-2 min-w-72"
      :class="typeClasses"
    >
      <span class="text-xl">{{ icon }}</span>
      <span>{{ message }}</span>
    </div>
  </Transition>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';

const props = defineProps({
  message: { type: String, required: true },
  type: { type: String, default: 'info', validator: (v) => ['success', 'error', 'warning', 'info'].includes(v) }
});

const emit = defineEmits(['close']);

const visible = ref(false);

const typeClasses = computed(() => {
  const classes = {
    success: 'bg-green-600 text-white',
    error: 'bg-red-600 text-white',
    warning: 'bg-yellow-600 text-white',
    info: 'bg-blue-600 text-white'
  };
  return classes[props.type];
});

const icon = computed(() => {
  const icons = {
    success: '✓',
    error: '✕',
    warning: '⚠',
    info: 'ℹ'
  };
  return icons[props.type];
});

onMounted(() => {
  visible.value = true;
  setTimeout(() => {
    visible.value = false;
    setTimeout(() => emit('close'), 200);
  }, 3000);
});
</script>
```

- [ ] **Step 2: 创建 useToast composable**

```javascript
// web/client/src/composables/useToast.js
import { createApp, h, ref } from 'vue';
import Toast from '@/components/Toast.vue';

const toasts = ref([]);

export function useToast() {
  const show = (message, type = 'info') => {
    const container = document.getElementById('toast-container') || createContainer();

    const toastApp = createApp({
      setup() {
        const handleClose = () => {
          toastApp.unmount();
          container.remove();
        };

        return () => h(Toast, {
          message,
          type,
          onClose: handleClose
        });
      }
    });

    const toastEl = document.createElement('div');
    container.appendChild(toastEl);
    toastApp.mount(toastEl);
  };

  const success = (message) => show(message, 'success');
  const error = (message) => show(message, 'error');
  const warning = (message) => show(message, 'warning');
  const info = (message) => show(message, 'info');

  return { show, success, error, warning, info };
}

function createContainer() {
  const container = document.createElement('div');
  container.id = 'toast-container';
  container.className = 'fixed top-4 left-1/2 -translate-x-1/2 z-50 flex flex-col gap-2';
  document.body.appendChild(container);
  return container;
}
```

- [ ] **Step 3: Commit**

```bash
git add web/client/src/components/Toast.vue web/client/src/composables/useToast.js
git commit -m "feat(client): 创建 Toast 组件和 composable"
```

---

### Task 15: 创建 ConfigCard 组件

**Files:**
- Create: `web/client/src/components/ConfigCard.vue`

- [ ] **Step 1: 创建配置卡片组件**

```vue
<!-- web/client/src/components/ConfigCard.vue -->
<template>
  <div class="bg-gnc-card rounded-lg p-4 border border-gray-700 hover:border-gnc-accent transition-colors">
    <div class="flex justify-between items-start mb-3">
      <div>
        <h3 class="text-lg font-semibold flex items-center gap-2">
          {{ config.name }}
          <span v-if="config.isDefault" class="text-yellow-400" title="默认配置">⭐ 默认</span>
        </h3>
        <p class="text-sm text-gray-400 mt-1">{{ config.model }}</p>
      </div>
    </div>

    <div class="flex gap-2 mt-4">
      <button
        @click="$emit('setDefault', config.name)"
        :disabled="config.isDefault"
        class="px-3 py-1.5 text-sm rounded transition-colors"
        :class="config.isDefault ? 'bg-gray-700 text-gray-500 cursor-not-allowed' : 'bg-gnc-accent hover:bg-gnc-accent-hover text-white'"
      >
        设为默认
      </button>
      <button
        @click="$emit('edit', config.name)"
        class="px-3 py-1.5 text-sm rounded bg-gray-700 hover:bg-gray-600 text-white transition-colors"
      >
        编辑
      </button>
      <button
        @click="$emit('delete', config.name)"
        class="px-3 py-1.5 text-sm rounded bg-red-600 hover:bg-red-700 text-white transition-colors"
      >
        删除
      </button>
    </div>
  </div>
</template>

<script setup>
defineProps({
  config: {
    type: Object,
    required: true,
    validator: (v) => v.name && typeof v.model === 'string' && typeof v.isDefault === 'boolean'
  }
});

defineEmits(['setDefault', 'edit', 'delete']);
</script>
```

- [ ] **Step 2: Commit**

```bash
git add web/client/src/components/ConfigCard.vue
git commit -m "feat(client): 创建 ConfigCard 组件"
```

---

### Task 16: 创建 ConfirmModal 组件

**Files:**
- Create: `web/client/src/components/ConfirmModal.vue`

- [ ] **Step 1: 创建确认弹窗组件**

```vue
<!-- web/client/src/components/ConfirmModal.vue -->
<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition ease-out duration-200"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition ease-in duration-150"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div v-if="visible" class="fixed inset-0 z-50 flex items-center justify-center">
        <div class="absolute inset-0 bg-black/60" @click="handleCancel"></div>

        <Transition
          enter-active-class="transition ease-out duration-200"
          enter-from-class="opacity-0 scale-95"
          enter-to-class="opacity-100 scale-100"
          leave-active-class="transition ease-in duration-150"
          leave-from-class="opacity-100 scale-100"
          leave-to-class="opacity-0 scale-95"
        >
          <div v-if="visible" class="relative bg-gnc-card rounded-lg p-6 max-w-md w-full mx-4 shadow-2xl">
            <h3 class="text-xl font-semibold mb-2">{{ title }}</h3>
            <p class="text-gray-300 mb-6">{{ message }}</p>

            <div class="flex justify-end gap-3">
              <button
                @click="handleCancel"
                class="px-4 py-2 rounded-lg bg-gray-700 hover:bg-gray-600 text-white transition-colors"
              >
                取消
              </button>
              <button
                @click="handleConfirm"
                class="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white transition-colors"
              >
                确认删除
              </button>
            </div>
          </div>
        </Transition>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { ref, watch } from 'vue';

const props = defineProps({
  visible: { type: Boolean, default: false },
  title: { type: String, default: '确认操作' },
  message: { type: String, default: '确定要执行此操作吗？' }
});

const emit = defineEmits(['confirm', 'cancel']);

const localVisible = ref(props.visible);

watch(() => props.visible, (val) => {
  localVisible.value = val;
});

function handleConfirm() {
  emit('confirm');
  localVisible.value = false;
}

function handleCancel() {
  emit('cancel');
  localVisible.value = false;
}
</script>
```

- [ ] **Step 2: Commit**

```bash
git add web/client/src/components/ConfirmModal.vue
git commit -m "feat(client): 创建 ConfirmModal 组件"
```

---

### Task 17: 创建 ConfigEditor 组件（Monaco Editor 封装）

**Files:**
- Create: `web/client/src/components/ConfigEditor.vue`

- [ ] **Step 1: 创建 Monaco Editor 组件**

```vue
<!-- web/client/src/components/ConfigEditor.vue -->
<template>
  <div class="h-96 border border-gray-700 rounded-lg overflow-hidden">
    <div ref="editorContainer" class="h-full"></div>
  </div>
  <p v-if="errorMessage" class="text-red-400 text-sm mt-2">{{ errorMessage }}</p>
</template>

<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from 'vue';
import * as monaco from 'monaco-editor';

const props = defineProps({
  modelValue: { type: [String, Object], default: '{}' }
});

const emit = defineEmits(['update:modelValue', 'isValid']);

const editorContainer = ref(null);
const editorInstance = ref(null);
const errorMessage = ref('');

// Monaco Editor 配置选项
const editorOptions = {
  minimap: { enabled: false },      // 简化界面，配置文件通常较短
  fontSize: 14,                       // 舒适的阅读字体大小
  lineNumbers: 'on',                  // 显示行号便于定位错误
  scrollBeyondLastLine: false,        // 避免多余的滚动区域
  automaticLayout: true,              // 响应容器大小变化
  tabSize: 2,                         // 使用 2 空格缩进
  wordWrap: 'on',                     // 自动换行
  formatOnPaste: true,                // 粘贴时自动格式化
  formatOnType: true                  // 输入时自动格式化
};

// 将对象转为 JSON 字符串
watch(() => props.modelValue, (val) => {
  if (typeof val === 'string') {
    editorInstance.value?.setValue(val);
  } else {
    editorInstance.value?.setValue(JSON.stringify(val, null, 2));
  }
}, { immediate: true });

onMounted(() => {
  editorInstance.value = monaco.editor.create(editorContainer.value, {
    value: typeof props.modelValue === 'string' ? props.modelValue : JSON.stringify(props.modelValue, null, 2),
    language: 'json',
    theme: 'vs-dark',
    ...editorOptions
  });

  // 监听内容变化
  editorInstance.value.onDidChangeModelContent(() => {
    const value = editorInstance.value.getValue();

    // 校验 JSON 格式
    try {
      JSON.parse(value);
      errorMessage.value = '';
      emit('update:modelValue', value);
      emit('isValid', true);
    } catch (e) {
      errorMessage.value = `JSON 格式错误: ${e.message}`;
      emit('isValid', false);
    }
  });
});

onBeforeUnmount(() => {
  editorInstance.value?.dispose();
});
</script>
```

- [ ] **Step 2: Commit**

```bash
git add web/client/src/components/ConfigEditor.vue
git commit -m "feat(client): 创建 Monaco Editor 组件"
```

---

### Task 18: 创建 ConfigList 页面

**Files:**
- Create: `web/client/src/views/ConfigList.vue`

- [ ] **Step 1: 创建配置列表页面**

```vue
<!-- web/client/src/views/ConfigList.vue -->
<template>
  <div class="min-h-screen">
    <header class="bg-gnc-card border-b border-gray-700 px-6 py-4">
      <div class="flex justify-between items-center max-w-6xl mx-auto">
        <h1 class="text-2xl font-bold">GNC 配置管理后台</h1>
        <button
          @click="goToCreate"
          class="px-4 py-2 bg-gnc-accent hover:bg-gnc-accent-hover rounded-lg text-white transition-colors"
        >
          + 创建配置
        </button>
      </div>
    </header>

    <main class="p-6 max-w-6xl mx-auto">
      <div v-if="loading" class="text-center py-12 text-gray-400">
        加载中...
      </div>

      <div v-else-if="error" class="text-center py-12 text-red-400">
        {{ error }}
      </div>

      <div v-else-if="configs.length === 0" class="text-center py-12 text-gray-400">
        暂无配置，点击上方按钮创建
      </div>

      <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <ConfigCard
          v-for="config in configs"
          :key="config.name"
          :config="config"
          @set-default="handleSetDefault"
          @edit="goToEdit"
          @delete="handleDelete"
        />
      </div>
    </main>

    <ConfirmModal
      :visible="showDeleteModal"
      :title="`删除配置: ${configToDelete}`"
      :message="configToDelete === defaultConfig?.name
        ? '⚠️ 当前默认配置，删除后将重置为 glm。确定要删除吗？'
        : '确定要删除此配置吗？'"
      @confirm="confirmDelete"
      @cancel="showDeleteModal = false"
    />
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { getConfigs, setDefaultConfig, deleteConfig, getDefaultConfig } from '@/api/config';
import { useToast } from '@/composables/useToast';
import ConfigCard from '@/components/ConfigCard.vue';
import ConfirmModal from '@/components/ConfirmModal.vue';

const router = useRouter();
const toast = useToast();

const configs = ref([]);
const loading = ref(true);
const error = ref('');
const defaultConfig = ref(null);
const showDeleteModal = ref(false);
const configToDelete = ref('');

async function loadConfigs() {
  try {
    loading.value = true;
    error.value = '';
    configs.value = await getConfigs();

    // 获取默认配置
    const def = await getDefaultConfig();
    defaultConfig.value = def;
  } catch (e) {
    error.value = e.message;
    toast.error(e.message);
  } finally {
    loading.value = false;
  }
}

async function handleSetDefault(name) {
  try {
    await setDefaultConfig(name);
    toast.success('默认配置已更新');
    await loadConfigs();
  } catch (e) {
    toast.error(e.message);
  }
}

function goToEdit(name) {
  router.push({ name: 'config-detail', params: { id: name } });
}

function goToCreate() {
  router.push({ name: 'config-detail', params: { id: 'new' } });
}

function handleDelete(name) {
  configToDelete.value = name;
  showDeleteModal.value = true;
}

async function confirmDelete() {
  try {
    await deleteConfig(configToDelete.value);
    toast.success('配置已删除');
    showDeleteModal.value = false;
    await loadConfigs();
  } catch (e) {
    toast.error(e.message);
  }
}

onMounted(() => {
  loadConfigs();
});
</script>
```

- [ ] **Step 2: Commit**

```bash
git add web/client/src/views/ConfigList.vue
git commit -m "feat(client): 创建配置列表页面"
```

---

### Task 19: 创建 ConfigDetail 页面

**Files:**
- Create: `web/client/src/views/ConfigDetail.vue`

- [ ] **Step 1: 创建配置详情/编辑页面**

```vue
<!-- web/client/src/views/ConfigDetail.vue -->
<template>
  <div class="min-h-screen">
    <header class="bg-gnc-card border-b border-gray-700 px-6 py-4">
      <div class="flex justify-between items-center max-w-6xl mx-auto">
        <div class="flex items-center gap-4">
          <button
            @click="goBack"
            class="text-gray-400 hover:text-white transition-colors"
          >
            ← 返回
          </button>
          <h1 class="text-2xl font-bold">
            {{ isNew ? '创建配置' : `编辑配置: ${configName}` }}
          </h1>
        </div>
        <div class="flex gap-3">
          <button
            @click="goBack"
            class="px-4 py-2 rounded-lg bg-gray-700 hover:bg-gray-600 text-white transition-colors"
          >
            取消
          </button>
          <button
            @click="handleSave"
            :disabled="!isValid || saving"
            class="px-4 py-2 rounded-lg bg-gnc-accent hover:bg-gnc-accent-hover text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {{ saving ? '保存中...' : '保存' }}
          </button>
        </div>
      </div>
    </header>

    <main class="p-6 max-w-6xl mx-auto">
      <div v-if="loading" class="text-center py-12 text-gray-400">
        加载中...
      </div>

      <div v-else class="space-y-6">
        <div v-if="isNew">
          <label class="block text-sm font-medium mb-2">配置名称</label>
          <input
            v-model="newConfigName"
            type="text"
            placeholder="输入配置名称"
            class="w-full px-4 py-2 bg-gnc-bg border border-gray-700 rounded-lg focus:border-gnc-accent focus:outline-none"
            :class="{ 'border-red-500': nameError }"
          />
          <p v-if="nameError" class="text-red-400 text-sm mt-1">{{ nameError }}</p>
        </div>

        <div>
          <label class="block text-sm font-medium mb-2">配置内容 (JSON)</label>
          <ConfigEditor
            v-model="configContent"
            @is-valid="handleIsValid"
          />
        </div>
      </div>
    </main>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { getConfig, createConfig, updateConfig } from '@/api/config';
import { useToast } from '@/composables/useToast';
import ConfigEditor from '@/components/ConfigEditor.vue';

const router = useRouter();
const route = useRoute();
const toast = useToast();

const configName = ref('');
const newConfigName = ref('');
const configContent = ref('{}');
const loading = ref(true);
const saving = ref(false);
const isValid = ref(false);
const nameError = ref('');

const isNew = computed(() => route.params.id === 'new');

function handleIsValid(valid) {
  isValid.value = valid;
}

async function loadConfig() {
  if (isNew.value) {
    // 创建模式，使用模板
    configContent.value = JSON.stringify({
      $schema: 'https://json.schemastore.org/claude-code-settings.json',
      model: 'glm-4.7',
      env: {},
      permissions: { allow: [], deny: [] }
    }, null, 2);
    loading.value = false;
    return;
  }

  // 编辑模式，加载现有配置
  try {
    configName.value = route.params.id;
    const config = await getConfig(configName.value);
    configContent.value = JSON.stringify(config, null, 2);
  } catch (e) {
    toast.error(e.message);
    goBack();
  } finally {
    loading.value = false;
  }
}

function validateName() {
  if (isNew.value) {
    const name = newConfigName.value.trim();

    if (!name) {
      nameError.value = '配置名称不能为空';
      return false;
    }

    if (!/^[a-zA-Z0-9_-]+$/.test(name)) {
      nameError.value = '仅允许字母、数字、- 和 _';
      return false;
    }

    if (name.length > 50) {
      nameError.value = '名称长度不能超过 50 字符';
      return false;
    }

    nameError.value = '';
    return true;
  }
  return true;
}

async function handleSave() {
  if (!isValid.value) {
    toast.error('JSON 格式不正确');
    return;
  }

  if (isNew.value && !validateName()) {
    return;
  }

  try {
    saving.value = true;

    const content = JSON.parse(configContent.value);

    if (isNew.value) {
      await createConfig(newConfigName.value.trim(), content);
      toast.success('配置创建成功');
    } else {
      await updateConfig(configName.value, content);
      toast.success('配置更新成功');
    }

    goBack();
  } catch (e) {
    toast.error(e.message);
  } finally {
    saving.value = false;
  }
}

function goBack() {
  router.push({ name: 'config-list' });
}

onMounted(() => {
  loadConfig();
});
</script>
```

- [ ] **Step 2: Commit**

```bash
git add web/client/src/views/ConfigDetail.vue
git commit -m "feat(client): 创建配置详情/编辑页面"
```

---

### Task 20: 创建 Vue Router 配置和 App 根组件

**Files:**
- Create: `web/client/src/router/index.js`
- Create: `web/client/src/App.vue`
- Create: `web/client/src/main.js`

- [ ] **Step 1: 创建 Router 配置**

```javascript
// web/client/src/router/index.js
import { createRouter, createWebHistory } from 'vue-router';
import ConfigList from '@/views/ConfigList.vue';
import ConfigDetail from '@/views/ConfigDetail.vue';

const routes = [
  { path: '/', name: 'config-list', component: ConfigList },
  { path: '/config/:id', name: 'config-detail', component: ConfigDetail }
];

const router = createRouter({
  history: createWebHistory(),
  routes
});

export default router;
```

- [ ] **Step 2: 创建 App 根组件**

```vue
<!-- web/client/src/App.vue -->
<template>
  <RouterView />
</template>

<script setup>
import { RouterView } from 'vue-router';
</script>
```

- [ ] **Step 3: 创建 main.js 入口**

```javascript
// web/client/src/main.js
import { createApp } from 'vue';
import App from './App.vue';
import router from './router';

const app = createApp(App);

app.use(router);
app.mount('#app');
```

- [ ] **Step 4: 添加 Tailwind 样式导入**

创建 `web/client/src/style.css`：

```css
@tailwind base;
@tailwind components;
@tailwind utilities;
```

并在 `main.js` 中导入：

```javascript
import './style.css';
```

- [ ] **Step 5: Commit**

```bash
git add web/client/src/
git commit -m "feat(client): 创建 Router、App 和 main 入口"
```

---

### Task 21: 安装依赖并构建测试

**Dependencies:** Requires Tasks 1-20 completed (all backend and frontend components implemented)

**Files:**
- Modify: `web/`

- [ ] **Step 1: 安装所有依赖**

```bash
cd web
npm run install:all
```
Expected: 依赖安装成功，无错误

- [ ] **Step 2: 构建前端**

```bash
cd web/client
npm run build
```
Expected: 生成 `client/dist` 目录，显示 build 成功信息

- [ ] **Step 3: 启动后端服务测试**

```bash
cd web/server
npm start
```
Expected: 终端显示 `GNC Web 管理后台已启动: http://localhost:3000`

- [ ] **Step 4: 手动测试功能**

**测试步骤：**

1. 访问 http://localhost:3000
   - Expected: 显示配置列表页面，页面加载无错误，无控制台错误

2. 查看配置列表
   - Expected: 显示所有现有配置卡片，默认配置有 ⭐ 标记，模型信息正确显示

3. 点击"创建配置"
   - Expected: 进入编辑页面，预填充模板内容，JSON 编辑器正常显示

4. 输入配置名称 "test-manual"，编辑 JSON 将 model 改为 "test-model"，点击"保存"
   - Expected: Toast 提示"配置创建成功"，返回列表页，新卡片出现

5. 点击新配置的"编辑"按钮
   - Expected: 进入详情页，显示之前保存的内容（model: "test-model"）

6. 点击"设为默认"按钮
   - Expected: Toast 提示"默认配置已更新"，⭐ 标记移动到新配置上

7. 点击"删除"按钮，确认删除
   - Expected: 确认弹窗显示，确认后卡片消失

8. 清理测试配置
   ```bash
   rm ~/.gnc/configs/test-manual.json 2>/dev/null || true
   ```

- [ ] **Step 5: 验证错误处理**

1. 创建配置时输入无效名称（如 "test name!"）
   - Expected: 名称输入框显示红色边框，提示错误信息

2. 创建配置时不修改 JSON 内容直接保存
   - Expected: 成功创建，使用模板内容

3. 编辑配置时故意破坏 JSON 格式（删除末尾大括号）
   - Expected: 显示"JSON 格式错误"提示，保存按钮禁用

- [ ] **Step 6: Commit**

```bash
git add web/
git commit -m "test(web): 完成集成测试"
```

---

### Task 22: 添加 gnc web 命令集成

**Files:**
- Modify: `gnc.sh`
- Modify: `gnc.ps1`

- [ ] **Step 1: 修改 gnc.sh 添加 web 命令**

在 `gnc.sh` 的 `main()` 函数中添加 web 命令处理：

```bash
# 处理 web 命令
if [[ "$command" == "web" ]]; then
    # 解析端口参数
    local web_port="3000"
    if [[ "${2:-}" == "--port" ]] && [[ -n "${3:-}" ]]; then
        web_port="$3"
    fi

    # 检查 web 目录是否存在
    local web_dir="$GNC_CONFIG_DIR/web"
    if [[ ! -d "$web_dir" ]]; then
        echo "❌ Web 管理后台未安装"
        echo "请运行: cd $GNC_CONFIG_DIR/web && npm run install:all"
        exit 1
    fi

    # 启动 Web 服务
    echo "🚀 启动 GNC Web 管理后台..."
    cd "$web_dir"

    # 检查依赖是否安装
    if [[ ! -d "node_modules" ]]; then
        echo "⚠️  依赖未安装，正在安装..."
        npm run install:all
    fi

    # 构建前端（如需要）
    if [[ ! -d "client/dist" ]]; then
        echo "⚠️  构建前端..."
        npm run build
    fi

    # 设置端口
    export PORT="$web_port"

    # 启动服务
    PORT="$web_port" npm start

    exit 0
fi
```

并在帮助信息中添加：

```bash
# 在 show_help() 函数中添加：
echo "  web         启动 Web 管理后台"
echo "  web --port <port>  指定端口启动"
```

- [ ] **Step 2: 修改 gnc.ps1 添加 web 命令**

在 `gnc.ps1` 的 `main` 函数中添加 web 命令处理：

```powershell
# 处理 web 命令
elseif ($command -eq "web") {
    # 解析端口参数
    $webPort = "3000"
    if ($args[0] -eq "--port" -and $args[1]) {
        $webPort = $args[1]
    }

    # 检查 web 目录是否存在
    $webDir = Join-Path $GNC_CONFIG_DIR "web"
    if (-not (Test-Path $webDir)) {
        Write-Host "❌ Web 管理后台未安装" -ForegroundColor Red
        Write-Host "请运行: cd $GNC_CONFIG_DIR/web && npm run install:all"
        exit 1
    }

    # 启动 Web 服务
    Write-Host "🚀 启动 GNC Web 管理后台..." -ForegroundColor Green
    Push-Location $webDir

    # 检查依赖是否安装
    if (-not (Test-Path "node_modules")) {
        Write-Host "⚠️  依赖未安装，正在安装..." -ForegroundColor Yellow
        npm run install:all
    }

    # 构建前端（如需要）
    if (-not (Test-Path "client/dist")) {
        Write-Host "⚠️  构建前端..." -ForegroundColor Yellow
        npm run build
    }

    # 设置端口并启动
    $env:PORT = $webPort
    npm start

    Pop-Location
    exit 0
}
```

并在帮助信息中添加：

```powershell
# 在 Show-Help 函数中添加：
"  web         启动 Web 管理后台"
"  web --port <port>  指定端口启动"
```

- [ ] **Step 3: 测试 gnc web 命令**

```bash
gnc web
```

Expected: 启动 Web 服务

- [ ] **Step 4: Commit**

```bash
git add gnc.sh gnc.ps1
git commit -m "feat(cli): 添加 gnc web 命令"
```

---

## 完成

所有任务完成后，Web 管理后台应具备以下功能：

1. ✅ 配置列表展示（显示名称、模型、默认标记）
2. ✅ 查看配置详情
3. ✅ 创建新配置（预填充模板）
4. ✅ 编辑配置（Monaco Editor，实时校验）
5. ✅ 删除配置（确认弹窗）
6. ✅ 设置默认配置
7. ✅ 错误处理和 Toast 提示
8. ✅ `gnc web` 命令一键启动

访问 `http://localhost:3000` 即可使用。