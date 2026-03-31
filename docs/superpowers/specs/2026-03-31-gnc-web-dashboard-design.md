# GNC Web 管理后台设计文档

## 概述

为 GNC 配置管理系统添加 Web 管理后台，提供可视化界面管理 Claude Code 配置文件。

## 项目结构

```
~/.gnc/
├── web/                    # Web 管理后台（新增）
│   ├── server/             # Express 后端
│   │   ├── package.json
│   │   ├── src/
│   │   │   ├── index.js    # 入口 & API
│   │   │   ├── routes/
│   │   │   │   └── config.js
│   │   │   ├── middleware/
│   │   │   │   └── errorHandler.js
│   │   │   └── utils/
│   │   │       ├── schema.js      # JSON Schema 校验
│   │   │       └── template.js    # 配置模板
│   │   └── ...
│   ├── client/             # Vue 3 前端
│   │   ├── package.json
│   │   ├── vite.config.js
│   │   ├── tailwind.config.js
│   │   ├── postcss.config.js
│   │   ├── src/
│   │   │   ├── App.vue
│   │   │   ├── main.js
│   │   │   ├── views/
│   │   │   │   ├── ConfigList.vue    # 配置列表页
│   │   │   │   ├── ConfigDetail.vue  # 配置详情页
│   │   │   ├── components/
│   │   │   │   ├── ConfigCard.vue    # 配置卡片
│   │   │   │   ├── ConfigEditor.vue  # JSON 编辑器（Monaco）
│   │   │   │   ├── ConfirmModal.vue  # 确认弹窗
│   │   │   │   ├── Toast.vue         # Toast 提示组件
│   │   │   ├── api/
│   │   │   │   └── config.js         # API 调用
│   │   │   ├── composables/
│   │   │   │   └── useToast.js       # Toast 逻辑复用
│   │   ├── dist/           # 构建产物（Express 静态托管）
│   │   └── ...
│   ├── package.json        # 根级（统一安装）
│   └── README.md
│
├── configs/                # 配置文件目录（现有）
├── gnc.sh / gnc.ps1        # 脚本（现有）
├── default                 # 默认配置标记（现有）
└── README.md
```

## API 设计

### 接口列表

| 方法 | 路径 | 说明 | 成功响应 | 错误状态码 |
|------|------|------|----------|-----------|
| `GET` | `/api/configs` | 获取所有配置列表 | `200: [{name, model, isDefault}]` | `500` |
| `GET` | `/api/configs/:name` | 获取单个配置详情 | `200: {完整配置JSON}` | `404, 500` |
| `PUT` | `/api/configs/:name` | 更新配置内容 | `200: {完整配置JSON}` | `400, 404, 409, 500` |
| `POST` | `/api/configs` | 创建新配置 | `201: {name, content}` | `400, 409, 500` |
| `DELETE` | `/api/configs/:name` | 删除配置 | `204: 无内容` | `404, 500` |
| `PUT` | `/api/default` | 设置默认配置 | `200: {name}` | `400, 404, 500` |
| `GET` | `/api/default` | 获取当前默认配置 | `200: {name}` | `500` |

### 错误响应格式

所有错误响应统一格式：

```json
{
  "error": "错误描述信息",
  "code": "ERROR_CODE",
  "details": {}  // 可选，额外错误详情
}
```

### HTTP 状态码规范

| 状态码 | 说明 | 使用场景 |
|--------|------|----------|
| `200` | 成功 | GET/PUT 成功 |
| `201` | 创建成功 | POST 创建新配置 |
| `204` | 无内容 | DELETE 成功 |
| `400` | 请求错误 | JSON 格式错误、参数缺失、Schema 校验失败 |
| `404` | 未找到 | 配置文件不存在 |
| `409` | 冲突 | 配置名称重复 |
| `500` | 服务器错误 | 文件读写失败等内部错误 |

### 示例响应

**获取配置列表（成功）：**
```json
[
  {"name": "glm-pro", "model": "glm-4.7", "isDefault": true},
  {"name": "glm-lite", "model": "glm-4-flash", "isDefault": false},
  {"name": "bailian", "model": "qwen-plus", "isDefault": false}
]
```

**获取配置详情（成功）：**
```json
{
  "$schema": "https://json.schemastore.org/claude-code-settings.json",
  "model": "glm-4.7",
  "env": {...},
  "permissions": {...}
}
```

**创建配置（成功）：**
```json
{
  "name": "my-custom",
  "content": {
    "model": "glm-4.7",
    "env": {...}
  }
}
```

**错误响应示例：**
```json
{
  "error": "配置名称已存在",
  "code": "CONFIG_EXISTS",
  "details": {"name": "glm-pro"}
}
```

## 前端界面设计

### 页面布局

采用 Dashboard 风格，深色主题，卡片式布局。

```
┌─────────────────────────────────────────────────────────┐
│  Header: GNC 配置管理后台                    [创建配置]  │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐     │
│  │  glm-pro    │  │  glm-lite   │  │  bailian    │     │
│  │  ⭐ 默认    │  │             │  │             │     │
│  │  glm-4.7    │  │  glm-4-flash│  │  qwen-plus  │     │
│  │             │  │             │  │             │     │
│  │ [设为默认]  │  │ [设为默认]  │  │ [设为默认]  │     │
│  │ [编辑]      │  │ [编辑]      │  │ [编辑]      │     │
│  │ [删除]      │  │ [删除]      │  │ [删除]      │     │
│  └─────────────┘  └─────────────┘  └─────────────┘     │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

### 配置卡片组件

每个卡片包含：
- **配置名称** - 主标题
- **默认标记** - ⭐ 图标 + "默认"文字（仅当前默认配置显示）
- **模型信息** - 显示 `model` 字段值
- **操作按钮** - 设为默认、编辑、删除

### 编辑/创建页面

点击"编辑"或"创建配置"后进入详情页：

```
┌─────────────────────────────────────────────────────────┐
│  编辑配置: glm-pro                          [保存] [返回]│
├─────────────────────────────────────────────────────────┤
│                                                         │
│  配置名称: [glm-pro          ]                          │
│                                                         │
│  ┌─────────────────────────────────────────────────┐   │
│  │  Monaco Editor                                   │   │
│  │  {                                               │   │
│  │    "$schema": "...",                             │   │
│  │    "model": "glm-4.7",                           │   │
│  │    "env": {...}                                  │   │
│  │  }                                               │   │
│  └─────────────────────────────────────────────────┘   │
│                                                         │
│  ⚠️ JSON 格式错误: 第 5 行缺少逗号                      │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

### 视觉风格

- **主题色**：深色背景（#1a1a2e），卡片微亮（#16213e）
- **高亮色**：青色/蓝绿色（#0f4c75）用于按钮和强调
- **默认标记**：金色星星 ⭐
- **响应式**：卡片网格自适应，移动端单列

### JSON 编辑器

使用 **Monaco Editor**（VS Code 同款编辑器）：
- 通过 `@monaco-editor/vue` 包引入
- 提供 JSON 语法高亮、自动补全、实时校验
- 配置选项：`minimap: { enabled: false }` 简化界面

### Toast 提示组件

自定义 `Toast.vue` 组件：
- 支持 `success`、`error`、`warning` 三种类型
- 自动消失（3秒）
- 位置：页面顶部居中
- 提供 `useToast.js` composable 复用逻辑

### Tailwind CSS 配置

使用 **PostCSS + Tailwind 本地构建**（非 CDN）：

```javascript
// tailwind.config.js
module.exports = {
  content: ['./src/**/*.{vue,js,ts}'],
  theme: {
    extend: {
      colors: {
        'gnc-bg': '#1a1a2e',
        'gnc-card': '#16213e',
        'gnc-accent': '#0f4c75',
      }
    }
  }
}
```

## 数据流与交互逻辑

### 数据流

```
┌─────────────┐     HTTP API      ┌─────────────┐     文件读写     ┌─────────────┐
│  Vue 前端   │  ───────────────> │  Express    │  ─────────────> │  configs/   │
│             │  <─────────────── │  后端       │  <───────────── │  JSON 文件  │
└─────────────┘     JSON 响应     └─────────────┘     文件内容     └─────────────┘
     用户操作                            API 处理                      配置存储
```

### 交互逻辑

**查看配置列表：**
- 页面加载时自动调用 `GET /api/configs`
- 显示所有配置卡片，标记默认配置

**设为默认：**
- 点击"设为默认"按钮
- 调用 `PUT /api/default` → 更新 `~/.gnc/default` 文件
- 刷新列表，更新 ⭐ 标记位置

**编辑配置：**
- 点击"编辑" → 调用 `GET /api/configs/:name` 获取详情
- 进入编辑页，Monaco Editor 显示 JSON 内容
- 实时语法校验，格式错误时显示提示并禁用保存按钮
- 点击"保存" → 调用 `PUT /api/configs/:name` 更新文件
- 保存成功后显示 Toast 并返回列表页

**创建配置：**
- 点击"创建配置" → 进入空编辑页，预填充模板
- 输入名称（实时校验：合法字符、不重复）
- 编辑 JSON 内容
- 点击"保存" → 调用 `POST /api/configs` 创建文件
- 成功后返回列表，新卡片出现

**删除配置：**
- 点击"删除" → 弹出确认弹窗
- 若是默认配置，弹窗提示"当前默认配置，删除后将重置为 glm"
- 确认后调用 `DELETE /api/configs/:name`
- 删除成功，卡片从列表消失
- 若删除的是默认配置，后端自动重置默认为 `glm`；若 `glm` 不存在则清空 default 文件并提示

### 名称校验规则

创建配置时名称必须满足：
- 长度：1-50 字符
- 合法字符：仅允许字母、数字、`-`、`_`
- 不允许重名：与现有配置名称冲突时返回 `409 Conflict`
- 前端实时校验，后端再次校验

### JSON Schema 校验

后端使用 GNC 配置 Schema 校验：
- Schema URL: `https://json.schemastore.org/claude-code-settings.json`
- 校验失败返回 `400 Bad Request`，包含具体字段错误信息
- 前端 Monaco Editor 同时进行语法校验（格式层面）

### 配置模板

创建新配置时预填充模板：

```json
{
  "$schema": "https://json.schemastore.org/claude-code-settings.json",
  "model": "glm-4.7",
  "env": {},
  "permissions": {
    "allow": [],
    "deny": []
  }
}
```

## 开发模式配置

### Vite Proxy 配置

开发模式下前端 Vite dev server 通过代理访问后端 API：

```javascript
// vite.config.js
export default defineConfig({
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      }
    }
  }
})
```

### Express CORS 配置

后端 Express 在开发模式下启用 CORS：

```javascript
// server/src/index.js
if (process.env.NODE_ENV === 'development') {
  app.use(cors({ origin: 'http://localhost:5173' }));
}
```

## 安全边界

虽然是本地运行，仍需基础安全措施：
- **仅监听 localhost**：`app.listen(PORT, '127.0.0.1')`，禁止外部 IP 访问
- **无外部端口暴露**：不配置 0.0.0.0 监听
- **文件路径校验**：后端校验配置名称，防止路径遍历攻击
- **无敏感数据传输**：配置内容仅在本地处理，不发送到外部服务

## 测试方案

### API 单元测试

使用 Jest + Supertest 测试后端 API：

```javascript
// server/tests/config.test.js
describe('Config API', () => {
  test('GET /api/configs 返回配置列表', async () => {
    const res = await request(app).get('/api/configs');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });
});
```

### 前端 E2E 测试

使用 Playwright 测试前端交互：

```javascript
// client/tests/e2e/config.spec.js
test('创建新配置', async ({ page }) => {
  await page.goto('http://localhost:3000');
  await page.click('button:has-text("创建配置")');
  await page.fill('input[name="config-name"]', 'test-config');
  await page.click('button:has-text("保存")');
  await expect(page.locator('.toast')).toBeVisible();
});
```

## 启动集成与部署

### 启动方式

**方式一：独立启动**
```bash
cd ~/.gnc/web
npm install        # 首次安装依赖（包含 concurrently）
npm run build      # 构建前端
npm start          # 启动服务，访问 http://localhost:3000
```

**方式二：集成到 gnc 命令**
修改 `gnc.sh` / `gnc.ps1`，添加 `web` 子命令：
```bash
gnc web            # 一键启动 Web 管理后台
gnc web --port 8080  # 指定端口
```

脚本逻辑：
- 检查 `web/` 目录是否存在
- 执行 `cd ~/.gnc/web && npm start`
- 使用跨平台方案打开浏览器

### Express 服务配置

```javascript
// server/src/index.js
const express = require('express');
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

// 仅监听 localhost
app.listen(PORT, '127.0.0.1', () => {
  console.log(`GNC Web 管理后台已启动: http://localhost:${PORT}`);
});

// 开发模式 CORS
if (process.env.NODE_ENV === 'development') {
  app.use(cors({ origin: 'http://localhost:5173' }));
}

// 静态托管前端构建产物
app.use(express.static(path.join(__dirname, '../../client/dist')));

// API 路由
app.use('/api', require('./routes/config'));

// 错误处理中间件
app.use(require('./middleware/errorHandler'));

// SPA 路由支持
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../../client/dist/index.html'));
});
```

### package.json 配置

**根级 package.json：**
```json
{
  "name": "gnc-web",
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

**server/package.json：**
```json
{
  "name": "gnc-web-server",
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
    "jest": "^29.0.0",
    "supertest": "^6.3.0"
  }
}
```

### 跨平台浏览器打开

使用 `open-cli` 包（跨平台）：

```json
// 根级 package.json devDependencies
"open-cli": "^7.0.0"
```

```javascript
// gnc.sh/gnc.ps1 中集成
const open = require('open-cli');
open(`http://localhost:${PORT}`);
```

或使用 Node.js 内置检测：

```javascript
// 跨平台打开浏览器
const { platform } = require('os');
const { exec } = require('child_process');

function openBrowser(url) {
  const cmd = platform() === 'win32'
    ? `start ${url}`
    : platform() === 'darwin'
      ? `open ${url}`
      : `xdg-open ${url}`;
  exec(cmd);
}
```

### 端口配置

- 默认端口：`3000`
- 可通过环境变量 `PORT` 自定义
- `gnc web --port 8080` 可指定端口

## 技术栈总结

| 层级 | 技术 | 说明 |
|------|------|------|
| 前端框架 | Vue 3 | 组合式 API |
| 前端构建 | Vite | 快速开发与构建 |
| 前端样式 | Tailwind CSS + PostCSS | 本地构建，自定义主题色 |
| JSON 编辑器 | Monaco Editor | VS Code 同款，语法高亮+校验 |
| Toast 提示 | 自定义组件 | useToast composable |
| 后端框架 | Express | RESTful API |
| API 测试 | Jest + Supertest | 单元测试 |
| E2E 测试 | Playwright | 前端交互测试 |
| 运行环境 | Node.js | 使用现有 nvmd/node 环境 |
| 数据存储 | JSON 文件 | 现有 configs/ 目录 |

## 约束与假设

- 服务仅本地运行，无身份验证需求
- 配置文件数量较少（< 20），无需分页
- JSON 文件体积小，直接读写无性能问题
- 单用户场景，无并发冲突风险
- 仅监听 localhost，禁止外部访问