# GNC Web 终端快速打开功能实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为 GNC Web 管理后台添加终端快速打开功能，支持工作区管理和协议方式打开终端

**Architecture:** 前后端分离架构，Express 后端提供工作区 CRUD API，Vue 3 前端管理界面，独立 PowerShell 协议处理器处理终端打开请求

**Tech Stack:** Vue 3 + Vite + Tailwind CSS + Vue Router (前端) | Express + Jest (后端) | PowerShell (协议处理器)

---

## 文件结构规划

### 新增目录和文件

| 文件路径 | 职责 |
|---------|------|
| `~/.gnc/workspaces/` | 工作区数据目录 |
| `~/.gnc/scripts/gnc-protocol-handler.ps1` | 协议处理器脚本 |
| `web/server/src/routes/workspace.js` | 工作区 API 路由 |
| `web/server/src/utils/protocol.js` | 协议工具函数 |
| `web/server/tests/workspace.test.js` | 工作区 API 测试 |
| `web/client/src/api/workspace.js` | 工作区 API 封装 |
| `web/client/src/api/protocol.js` | 协议工具函数（前端） |
| `web/client/src/components/WorkspaceCard.vue` | 工作区卡片组件 |
| `web/client/src/components/WorkspaceSelector.vue` | 工作区选择模态框 |
| `web/client/src/components/OpenTerminalButton.vue` | 终端打开按钮组件 |
| `web/client/src/components/ProtocolRegisterModal.vue` | 协议注册提示模态框 |
| `web/client/src/components/WorkspaceList.vue` | 工作区列表页面 |
| `web/client/src/components/WorkspaceDetail.vue` | 工作区详情页面 |
| `web/client/src/composables/useToast.js` | Toast 逻辑复用 |
| `web/client/src/components/ConfirmModal.vue` | 确认弹窗组件 |

### 修改的文件

| 文件路径 | 修改内容 |
|---------|----------|
| `web/client/src/main.js` | 添加 Vue Router 配置 |
| `web/client/src/App.vue` | 改造为路由布局 |
| `web/client/src/components/ConfigList.vue` | 添加"管理工作区"按钮和"在终端中打开"功能 |
| `web/client/src/components/ConfigCard.vue` | 添加"在终端中打开"按钮 |
| `web/server/src/index.js` | 注册工作区路由 |
| `gnc.ps1` | 添加 register/unregister 命令、首次检测逻辑 |
| `gnc.sh` | 添加 register/unregister 命令、首次检测逻辑 |

---

## Task 1: 创建工作区目录和目录初始化

**Files:**
- Create: `~/.gnc/workspaces/`

- [ ] **Step 1: 创建工作区目录**

```bash
mkdir -p ~/.gnc/workspaces
```

Expected: 目录创建成功

- [ ] **Step 2: 创建 .gitkeep 文件（保持空目录被 Git 跟踪）**

```bash
touch ~/.gnc/workspaces/.gitkeep
```

Expected: .gitkeep 文件创建成功

- [ ] **Step 3: Commit**

```bash
git add ~/.gnc/workspaces/
git commit -m "feat(workspaces): 创建工作区数据目录"
```

---

## Task 2: 安装 Vue Router 和前端基础设施依赖

**Files:**
- Modify: `web/client/package.json`

- [ ] **Step 1: 安装 Vue Router**

```bash
cd ~/.gnc/web/client
npm install vue-router
```

Expected: 安装成功，package.json 中添加 vue-router 依赖

- [ ] **Step 2: 验证安装**

```bash
grep "vue-router" package.json
```

Expected: 显示 "vue-router": "^4.x.x"

- [ ] **Step 3: Commit**

```bash
git add web/client/package.json web/client/package-lock.json
git commit -m "feat(client): 安装 Vue Router 依赖"
```

---

## Task 3: 创建前端基础设施（目录和基础组件）

**Files:**
- Create: `web/client/src/api/workspace.js`
- Create: `web/client/src/api/protocol.js`
- Create: `web/client/src/composables/useToast.js`
- Create: `web/client/src/components/ConfirmModal.vue`
- Create: `web/client/src/components/WorkspaceList.vue` (占位)
- Create: `web/client/src/components/WorkspaceDetail.vue` (占位)

- [ ] **Step 1: 创建 api 目录**

```bash
mkdir -p ~/.gnc/web/client/src/api
```

- [ ] **Step 2: 创建工作区 API 封装**

```javascript
// web/client/src/api/workspace.js
const API_BASE = '/api';

/**
 * 获取所有工作区
 * @returns {Promise<Array>} 工作区列表
 */
export async function getWorkspaces() {
  const res = await fetch(`${API_BASE}/workspaces`);
  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.error?.message || `获取工作区列表失败: ${res.status}`);
  }
  return res.json();
}

/**
 * 获取单个工作区详情
 * @param {string} id 工作区 ID
 * @returns {Promise<object>} 工作区内容
 */
export async function getWorkspace(id) {
  const res = await fetch(`${API_BASE}/workspaces/${id}`);
  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.error?.message || `获取工作区失败: ${res.status}`);
  }
  return res.json();
}

/**
 * 创建新工作区
 * @param {object} workspace 工作区数据
 * @returns {Promise<object>} 创建结果
 */
export async function createWorkspace(workspace) {
  const res = await fetch(`${API_BASE}/workspaces`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(workspace)
  });
  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.error?.message || `创建工作区失败: ${res.status}`);
  }
  return res.json();
}

/**
 * 更新工作区
 * @param {string} id 工作区 ID
 * @param {object} updates 更新数据
 * @returns {Promise<object>} 更新后的工作区
 */
export async function updateWorkspace(id, updates) {
  const res = await fetch(`${API_BASE}/workspaces/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates)
  });
  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.error?.message || `更新工作区失败: ${res.status}`);
  }
  return res.json();
}

/**
 * 删除工作区
 * @param {string} id 工作区 ID
 * @returns {Promise<void>}
 */
export async function deleteWorkspace(id) {
  const res = await fetch(`${API_BASE}/workspaces/${id}`, {
    method: 'DELETE'
  });
  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.error?.message || `删除工作区失败: ${res.status}`);
  }
}

/**
 * 检测协议是否已注册
 * @returns {Promise<boolean>}
 */
export async function checkProtocolRegistered() {
  const res = await fetch(`${API_BASE}/protocol-registered`);
  if (!res.ok) {
    return false;
  }
  const data = await res.json();
  return data.registered;
}
```

- [ ] **Step 3: 创建协议工具函数**

```javascript
// web/client/src/api/protocol.js

/**
 * 生成协议 URL
 * @param {string} config - 配置名称
 * @param {string} dir - 工作区路径
 * @param {string} shell - Shell 类型（默认：powershell）
 * @returns {string} 协议 URL
 */
export function generateProtocolUrl(config, dir, shell = 'powershell') {
  const encodedConfig = encodeURIComponent(config);
  const encodedDir = encodeURIComponent(dir);
  return `gnc://claude?config=${encodedConfig}&dir=${encodedDir}&shell=${shell}`;
}
```

- [ ] **Step 4: 创建 composables 目录和 useToast**

```bash
mkdir -p ~/.gnc/web/client/src/composables
```

```javascript
// web/client/src/composables/useToast.js
import { h } from 'vue';

export function useToast() {
  const toastEl = document.getElementById('toast-container') || createContainer();

  const show = (message, type = 'info') => {
    const toastApp = document.createElement('div');
    toastApp.className = `toast toast-${type}`;
    toastApp.textContent = message;
    toastEl.appendChild(toastApp);

    setTimeout(() => {
      toastApp.classList.add('toast-hide');
      setTimeout(() => toastApp.remove(), 300);
    }, 3000);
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

  // 添加 Toast 样式
  if (!document.getElementById('toast-styles')) {
    const style = document.createElement('style');
    style.id = 'toast-styles';
    style.textContent = `
      .toast {
        padding: 12px 24px;
        border-radius: 8px;
        color: white;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        transition: all 0.3s ease;
        animation: toast-in 0.3s ease;
      }
      .toast-success { background-color: #10b981; }
      .toast-error { background-color: #ef4444; }
      .toast-warning { background-color: #f59e0b; }
      .toast-info { background-color: #3b82f6; }
      .toast-hide { opacity: 0; transform: translateY(-20px); }
      @keyframes toast-in {
        from { opacity: 0; transform: translateY(-20px); }
        to { opacity: 1; transform: translateY(0); }
      }
    `;
    document.head.appendChild(style);
  }

  return container;
}
```

- [ ] **Step 5: 创建 ConfirmModal 组件**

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
          <div v-if="visible" class="relative bg-white rounded-lg p-6 max-w-md w-full mx-4 shadow-2xl dark:bg-gray-800">
            <h3 class="text-xl font-semibold mb-2 text-gray-900 dark:text-white">{{ title }}</h3>
            <p class="text-gray-600 dark:text-gray-300 mb-6">{{ message }}</p>

            <div class="flex justify-end gap-3">
              <button
                @click="handleCancel"
                class="px-4 py-2 rounded-lg bg-gray-200 hover:bg-gray-300 text-gray-800 dark:bg-gray-700 dark:hover:bg-gray-600 dark:text-white transition-colors"
              >
                取消
              </button>
              <button
                @click="handleConfirm"
                class="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white transition-colors"
              >
                {{ confirmText || '确认删除' }}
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
  message: { type: String, default: '确定要执行此操作吗？' },
  confirmText: { type: String, default: '确认删除' }
});

const emit = defineEmits(['confirm', 'cancel']);

function handleConfirm() {
  emit('confirm');
}

function handleCancel() {
  emit('cancel');
}
</script>
```

- [ ] **Step 6: 创建占位的工作区列表页面**

```vue
<!-- web/client/src/components/WorkspaceList.vue (占位，后续实现) -->
<template>
  <div class="text-center py-12 text-gray-500">
    工作区列表页面 - 待实现
  </div>
</template>
```

- [ ] **Step 7: 创建占位的工作区详情页面**

```vue
<!-- web/client/src/components/WorkspaceDetail.vue (占位，后续实现) -->
<template>
  <div class="text-center py-12 text-gray-500">
    工作区详情页面 - 待实现
  </div>
</template>
```

- [ ] **Step 8: Commit**

```bash
git add web/client/src/api/ web/client/src/composables/ web/client/src/components/ConfirmModal.vue web/client/src/components/WorkspaceList.vue web/client/src/components/WorkspaceDetail.vue
git commit -m "feat(client): 创建前端基础设施（API、composables、基础组件）"
```

---

## Task 4: 重构 App.vue 和 main.js 以支持路由

**Files:**
- Modify: `web/client/src/main.js`
- Modify: `web/client/src/App.vue`

- [ ] **Step 1: 创建路由配置**

```javascript
// web/client/src/router.js (新建)
import { createRouter, createWebHistory } from 'vue-router';
import ConfigList from './components/ConfigList.vue';
import WorkspaceList from './components/WorkspaceList.vue';
import WorkspaceDetail from './components/WorkspaceDetail.vue';

// 注意：CreateConfigModal 和 EditConfigModal 的逻辑需要重构
// 暂时保留现有 ConfigList 组件的模态框方式

const routes = [
  { path: '/', name: 'config-list', component: ConfigList },
  { path: '/workspaces', name: 'workspace-list', component: WorkspaceList },
  { path: '/workspaces/new', name: 'workspace-new', component: WorkspaceDetail },
  { path: '/workspaces/:id', name: 'workspace-detail', component: WorkspaceDetail }
];

const router = createRouter({
  history: createWebHistory(),
  routes
});

export default router;
```

- [ ] **Step 2: 修改 main.js 添加路由**

```javascript
// web/client/src/main.js
import { createApp } from 'vue';
import App from './App.vue';
import router from './router.js';  // 新增
import './style.css';

const app = createApp(App);
app.use(router);  // 新增
app.mount('#app');
```

- [ ] **Step 3: 修改 App.vue 为路由布局**

```vue
<!-- web/client/src/App.vue -->
<template>
  <div id="app" class="min-h-screen bg-gray-50 dark:bg-gray-900">
    <RouterView />
  </div>
</template>

<script setup>
import { RouterView } from 'vue-router';
</script>
```

- [ ] **Step 4: Commit**

```bash
git add web/client/src/main.js web/client/src/App.vue web/client/src/router.js
git commit -m "feat(client): 重构 App.vue 和 main.js 以支持路由"
```

---

## Task 5: 创建协议工具函数

**Files:**
- Create: `web/server/src/utils/protocol.js`
- Test: `web/server/tests/protocol.test.js`

- [ ] **Step 1: 编写失败的测试**

```javascript
// web/server/tests/protocol.test.js
const { generateProtocolUrl, parseProtocolUrl } = require('../src/utils/protocol');

describe('Protocol Utils', () => {
  describe('generateProtocolUrl', () => {
    test('生成正确格式的协议 URL', () => {
      const url = generateProtocolUrl('glm-pro', 'C:/Users/test/backend', 'powershell');
      expect(url).toBe('gnc://claude?config=glm-pro&dir=C%3A%2FUsers%2Ftest%2Fbackend&shell=powershell');
    });

    test('对特殊字符进行 URL 编码', () => {
      const url = generateProtocolUrl('测试配置', 'D:/My Projects/app v1.2', 'git-bash');
      expect(url).toContain('config=%E6%B5%8B%E8%AF%95%E9%85%8D%E7%BD%AE');
      expect(url).toContain('dir=D%3A%2FMy%20Projects%2Fapp%20v1.2');
    });

    test('默认 shell 为 powershell', () => {
      const url = generateProtocolUrl('glm-pro', 'C:/Users/test/backend');
      expect(url).toContain('shell=powershell');
    });
  });

  describe('parseProtocolUrl', () => {
    test('解析协议 URL 参数', () => {
      const url = 'gnc://claude?config=glm-pro&dir=C%3A%2FUsers%2Ftest%2Fbackend&shell=powershell';
      const params = parseProtocolUrl(url);
      expect(params).toEqual({
        config: 'glm-pro',
        dir: 'C:/Users/test/backend',
        shell: 'powershell'
      });
    });

    test('解码 URL 编码的参数', () => {
      const url = 'gnc://claude?config=%E6%B5%8B%E8%AF%95%E9%85%8D%E7%BD%AE&dir=D%3A%2FMy%20Projects';
      const params = parseProtocolUrl(url);
      expect(params.config).toBe('测试配置');
      expect(params.dir).toBe('D:/My Projects');
    });

    test('处理缺失的参数', () => {
      const url = 'gnc://claude?config=glm-pro&dir=C%3A%2Ftest';
      const params = parseProtocolUrl(url);
      expect(params.config).toBe('glm-pro');
      expect(params.dir).toBe('C:/test');
      expect(params.shell).toBe('powershell'); // 默认值
    });
  });
});
```

- [ ] **Step 2: 运行测试验证失败**

```bash
cd web/server
npm test tests/protocol.test.js
```

Expected: FAIL with "Cannot find module '../src/utils/protocol'"

- [ ] **Step 3: 实现协议工具函数**

```javascript
// web/server/src/utils/protocol.js

/**
 * 生成协议 URL
 * @param {string} config - 配置名称
 * @param {string} dir - 工作区路径
 * @param {string} shell - Shell 类型（默认：powershell）
 * @returns {string} 协议 URL
 */
function generateProtocolUrl(config, dir, shell = 'powershell') {
  const encodedConfig = encodeURIComponent(config);
  const encodedDir = encodeURIComponent(dir);
  return `gnc://claude?config=${encodedConfig}&dir=${encodedDir}&shell=${shell}`;
}

/**
 * 解析协议 URL
 * @param {string} url - 协议 URL
 * @returns {object} 解析后的参数对象
 */
function parseProtocolUrl(url) {
  try {
    // 移除协议前缀
    const queryString = url.replace('gnc://claude?', '');

    // 解析查询参数
    const params = new URLSearchParams(queryString);

    return {
      config: params.get('config') || '',
      dir: params.get('dir') || '',
      shell: params.get('shell') || 'powershell'
    };
  } catch (error) {
    throw new Error(`Invalid protocol URL: ${error.message}`);
  }
}

module.exports = {
  generateProtocolUrl,
  parseProtocolUrl
};
```

- [ ] **Step 4: 运行测试验证通过**

```bash
cd web/server
npm test tests/protocol.test.js
```

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add web/server/src/utils/protocol.js web/server/tests/protocol.test.js
git commit -m "feat(server): 添加协议工具函数"
```

---

## Task 6: 实现工作区 API - GET /api/workspaces

**Files:**
- Create: `web/server/src/routes/workspace.js`
- Test: `web/server/tests/workspace.test.js`

- [ ] **Step 1: 编写失败的测试**

```javascript
// web/server/tests/workspace.test.js
const request = require('supertest');
const app = require('../src/index');

const WORKSPACES_DIR = process.env.HOME
  ? `${process.env.HOME}/.gnc/workspaces`
  : `${process.env.USERPROFILE}/.gnc/workspaces`;

describe('Workspace API - GET /api/workspaces', () => {
  test('返回空数组（无工作区）', async () => {
    const res = await request(app).get('/api/workspaces');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(0);
  });

  test('返回所有工作区列表', async () => {
    const res = await request(app).get('/api/workspaces');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  test('每个工作区包含必需字段', async () => {
    const res = await request(app).get('/api/workspaces');
    res.body.forEach(workspace => {
      expect(workspace).toHaveProperty('id');
      expect(workspace).toHaveProperty('name');
      expect(workspace).toHaveProperty('path');
      expect(workspace).toHaveProperty('shell');
      expect(workspace).toHaveProperty('createdAt');
      expect(workspace).toHaveProperty('updatedAt');
    });
  });
});
```

- [ ] **Step 2: 运行测试验证失败**

```bash
cd web/server
npm test tests/workspace.test.js
```

Expected: FAIL with "404 Not Found" 或 "Cannot GET /api/workspaces"

- [ ] **Step 3: 实现 GET /api/workspaces 路由**

```javascript
// web/server/src/routes/workspace.js
const express = require('express');
const fs = require('fs').promises;
const path = require('path');

const router = express.Router();

const WORKSPACES_DIR = process.env.HOME
  ? `${process.env.HOME}/.gnc/workspaces`
  : `${process.env.USERPROFILE}/.gnc/workspaces`;

// GET /api/workspaces - 获取所有工作区
router.get('/workspaces', async (req, res) => {
  try {
    // 确保目录存在
    await fs.mkdir(WORKSPACES_DIR, { recursive: true });

    const files = await fs.readdir(WORKSPACES_DIR);
    const jsonFiles = files.filter(f => f.endsWith('.json'));

    const workspaces = await Promise.all(
      jsonFiles.map(async (file) => {
        const filePath = path.join(WORKSPACES_DIR, file);
        try {
          const content = JSON.parse(await fs.readFile(filePath, 'utf8'));
          return content;
        } catch (error) {
          console.error(`Failed to read workspace file ${file}:`, error);
          return null;
        }
      })
    );

    // 过滤掉解析失败的文件
    const validWorkspaces = workspaces.filter(w => w !== null);

    res.json(validWorkspaces);
  } catch (err) {
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: '无法读取工作区列表',
        details: { error: err.message }
      }
    });
  }
});

module.exports = router;
```

- [ ] **Step 4: 在 Express 入口中注册路由**

```javascript
// web/server/src/index.js
// 在现有路由注册后添加：
app.use('/api', require('./routes/workspace'));
```

- [ ] **Step 5: 运行测试验证通过**

```bash
cd web/server
npm test tests/workspace.test.js
```

Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add web/server/src/routes/workspace.js web/server/src/index.js web/server/tests/workspace.test.js
git commit -m "feat(server): 实现 GET /api/workspaces 接口"
```

---

## Task 7: 实现工作区 API - POST /api/workspaces

**Files:**
- Modify: `web/server/src/routes/workspace.js`
- Modify: `web/server/tests/workspace.test.js`

- [ ] **Step 1: 编写失败的测试**

在 `web/server/tests/workspace.test.js` 中添加：

```javascript
describe('Workspace API - POST /api/workspaces', () => {
  const TEST_WORKSPACE = {
    name: 'test-workspace',
    path: 'C:/Users/Administrator/test',
    shell: 'powershell',
    description: '测试工作区'
  };

  afterAll(async () => {
    // 清理测试工作区
    const files = await fs.readdir(WORKSPACES_DIR);
    for (const file of files) {
      if (file.startsWith('test-')) {
        await fs.unlink(path.join(WORKSPACES_DIR, file)).catch(() => {});
      }
    }
  });

  test('创建新工作区成功', async () => {
    const res = await request(app)
      .post('/api/workspaces')
      .send(TEST_WORKSPACE);

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('id');
    expect(res.body.name).toBe(TEST_WORKSPACE.name);
    expect(res.body.path).toBe(TEST_WORKSPACE.path);
    expect(res.body).toHaveProperty('createdAt');
    expect(res.body).toHaveProperty('updatedAt');
  });

  test('路径不存在时返回 400', async () => {
    const res = await request(app)
      .post('/api/workspaces')
      .send({ ...TEST_WORKSPACE, name: 'test-invalid', path: 'X:/nonexistent/path' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_PATH');
  });

  test('路径不是绝对路径时返回 400', async () => {
    const res = await request(app)
      .post('/api/workspaces')
      .send({ ...TEST_WORKSPACE, name: 'test-relative', path: './relative/path' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_PATH_FORMAT');
  });

  test('路径包含 .. 时返回 400', async () => {
    const res = await request(app)
      .post('/api/workspaces')
      .send({ ...TEST_WORKSPACE, name: 'test-traversal', path: 'C:/Users/../test' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_PATH_FORMAT');
  });

  test('路径重复时返回 409', async () => {
    // 先创建一个工作区
    await request(app).post('/api/workspaces').send(TEST_WORKSPACE);

    // 尝试创建相同路径的工作区
    const res = await request(app)
      .post('/api/workspaces')
      .send({ ...TEST_WORKSPACE, name: 'test-duplicate' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('DUPLICATE_PATH');
  });

  test('无效的 shell 类型返回 400', async () => {
    const res = await request(app)
      .post('/api/workspaces')
      .send({ ...TEST_WORKSPACE, name: 'test-invalid-shell', shell: 'invalid-shell' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_SHELL');
  });

  test('默认 shell 为 powershell', async () => {
    const res = await request(app)
      .post('/api/workspaces')
      .send({ name: 'test-default-shell', path: TEST_WORKSPACE.path });

    expect(res.status).toBe(201);
    expect(res.body.shell).toBe('powershell');
  });
});
```

- [ ] **Step 2: 运行测试验证失败**

```bash
cd web/server
npm test tests/workspace.test.js
```

Expected: FAIL

- [ ] **Step 3: 实现 POST /api/workspaces 路由**

```javascript
// web/server/src/routes/workspace.js
// 在 GET /api/workspaces 后添加

const crypto = require('crypto');

// 允许的 shell 类型
const VALID_SHELLS = ['powershell', 'powershell-legacy', 'git-bash', 'cmd'];

// 验证路径格式
function isValidPathFormat(path) {
  // 检查是否是绝对路径（Windows 或 Unix 风格）
  const isAbsolutePath = /^[a-zA-Z]:[\\\/]/.test(path) || path.startsWith('/');
  const hasTraversal = path.includes('..');

  return isAbsolutePath && !hasTraversal;
}

// POST /api/workspaces - 创建工作区
router.post('/workspaces', async (req, res) => {
  const { name, path: workspacePath, shell, description } = req.body;

  // 校验必填字段
  if (!name || typeof name !== 'string' || name.trim().length === 0) {
    return res.status(400).json({
      error: {
        code: 'MISSING_NAME',
        message: '工作区名称不能为空'
      }
    });
  }

  if (!workspacePath || typeof workspacePath !== 'string' || workspacePath.trim().length === 0) {
    return res.status(400).json({
      error: {
        code: 'MISSING_PATH',
        message: '工作区路径不能为空'
      }
    });
  }

  // 校验路径格式
  if (!isValidPathFormat(workspacePath)) {
    return res.status(400).json({
      error: {
        code: 'INVALID_PATH_FORMAT',
        message: '路径格式不正确，必须是绝对路径且不能包含 ..',
        details: { field: 'path', value: workspacePath }
      }
    });
  }

  // 统一路径分隔符为正斜杠
  const normalizedPath = workspacePath.replace(/\\/g, '/');

  // 校验路径是否存在
  try {
    await fs.access(normalizedPath.replace(/\//g, '\\')); // Windows 路径检查
  } catch {
    return res.status(400).json({
      error: {
        code: 'INVALID_PATH',
        message: '路径不存在或无法访问',
        details: { field: 'path', value: workspacePath }
      }
    });
  }

  // 校验 shell 类型
  const shellType = shell || 'powershell';
  if (!VALID_SHELLS.includes(shellType)) {
    return res.status(400).json({
      error: {
        code: 'INVALID_SHELL',
        message: `无效的 shell 类型，允许的值：${VALID_SHELLS.join(', ')}`,
        details: { field: 'shell', value: shellType }
      }
    });
  }

  // 确保目录存在
  await fs.mkdir(WORKSPACES_DIR, { recursive: true });

  // 检查路径重复
  const files = await fs.readdir(WORKSPACES_DIR);
  for (const file of files) {
    if (file.endsWith('.json')) {
      const filePath = path.join(WORKSPACES_DIR, file);
      try {
        const content = JSON.parse(await fs.readFile(filePath, 'utf8'));
        if (content.path === normalizedPath) {
          return res.status(409).json({
            error: {
              code: 'DUPLICATE_PATH',
              message: '该路径已存在工作区',
              details: { field: 'path', value: workspacePath }
            }
          });
        }
      } catch {}
    }
  }

  // 生成 UUID
  const id = crypto.randomUUID();

  // 生成工作区对象
  const now = new Date().toISOString();
  const workspace = {
    id,
    name: name.trim(),
    path: normalizedPath,
    shell: shellType,
    description: description || '',
    createdAt: now,
    updatedAt: now
  };

  // 写入文件
  const filePath = path.join(WORKSPACES_DIR, `${id}.json`);
  await fs.writeFile(filePath, JSON.stringify(workspace, null, 2), 'utf8');

  res.status(201).json(workspace);
});
```

- [ ] **Step 4: 运行测试验证通过**

```bash
cd web/server
npm test tests/workspace.test.js
```

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add web/server/src/routes/workspace.js web/server/tests/workspace.test.js
git commit -m "feat(server): 实现 POST /api/workspaces 接口"
```

---

## Task 8: 实现工作区 API - GET /api/workspaces/:id

**Files:**
- Modify: `web/server/src/routes/workspace.js`
- Modify: `web/server/tests/workspace.test.js`

- [ ] **Step 1: 编写失败的测试**

在 `web/server/tests/workspace.test.js` 中添加：

```javascript
describe('Workspace API - GET /api/workspaces/:id', () => {
  let testWorkspaceId;

  beforeAll(async () => {
    // 创建测试工作区
    const res = await request(app)
      .post('/api/workspaces')
      .send({
        name: 'test-get-workspace',
        path: 'C:/Users/Administrator/test',
        shell: 'powershell'
      });
    testWorkspaceId = res.body.id;
  });

  afterAll(async () => {
    // 清理测试工作区
    await fs.unlink(path.join(WORKSPACES_DIR, `${testWorkspaceId}.json`)).catch(() => {});
  });

  test('返回工作区详情', async () => {
    const res = await request(app).get(`/api/workspaces/${testWorkspaceId}`);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(testWorkspaceId);
    expect(res.body.name).toBe('test-get-workspace');
  });

  test('不存在的工作区返回 404', async () => {
    const res = await request(app).get('/api/workspaces/nonexistent-id');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('WORKSPACE_NOT_FOUND');
  });

  test('无效的 ID 格式返回 400', async () => {
    const res = await request(app).get('/api/workspaces/../../etc/passwd');
    expect(res.status).toBe(400);
  });
});
```

- [ ] **Step 2: 运行测试验证失败**

```bash
cd web/server
npm test tests/workspace.test.js
```

Expected: FAIL

- [ ] **Step 3: 实现 GET /api/workspaces/:id 路由**

```javascript
// web/server/src/routes/workspace.js
// 在 POST /api/workspaces 后添加

// 验证 UUID 格式
function isValidUUID(id) {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(id);
}

// GET /api/workspaces/:id - 获取单个工作区
router.get('/workspaces/:id', async (req, res) => {
  const { id } = req.params;

  // 校验 ID 格式
  if (!isValidUUID(id)) {
    return res.status(400).json({
      error: {
        code: 'INVALID_ID',
        message: '无效的工作区 ID 格式'
      }
    });
  }

  const filePath = path.join(WORKSPACES_DIR, `${id}.json`);

  try {
    await fs.access(filePath);
    const content = JSON.parse(await fs.readFile(filePath, 'utf8'));
    res.json(content);
  } catch (err) {
    if (err.code === 'ENOENT') {
      res.status(404).json({
        error: {
          code: 'WORKSPACE_NOT_FOUND',
          message: '工作区不存在',
          details: { id }
        }
      });
    } else {
      res.status(500).json({
        error: {
          code: 'INTERNAL_ERROR',
          message: '无法读取工作区',
          details: { error: err.message }
        }
      });
    }
  }
});
```

- [ ] **Step 4: 运行测试验证通过**

```bash
cd web/server
npm test tests/workspace.test.js
```

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add web/server/src/routes/workspace.js web/server/tests/workspace.test.js
git commit -m "feat(server): 实现 GET /api/workspaces/:id 接口"
```

---

## Task 9: 实现工作区 API - PUT /api/workspaces/:id

**Files:**
- Modify: `web/server/src/routes/workspace.js`
- Modify: `web/server/tests/workspace.test.js`

- [ ] **Step 1: 编写失败的测试**

在 `web/server/tests/workspace.test.js` 中添加：

```javascript
describe('Workspace API - PUT /api/workspaces/:id', () => {
  let testWorkspaceId;

  beforeEach(async () => {
    const res = await request(app)
      .post('/api/workspaces')
      .send({
        name: 'test-update-workspace',
        path: 'C:/Users/Administrator/test',
        shell: 'powershell'
      });
    testWorkspaceId = res.body.id;
  });

  afterEach(async () => {
    await fs.unlink(path.join(WORKSPACES_DIR, `${testWorkspaceId}.json`)).catch(() => {});
  });

  test('更新工作区成功', async () => {
    const res = await request(app)
      .put(`/api/workspaces/${testWorkspaceId}`)
      .send({
        name: 'updated-workspace',
        description: '更新后的描述'
      });

    expect(res.status).toBe(200);
    expect(res.body.name).toBe('updated-workspace');
    expect(res.body.description).toBe('更新后的描述');
    expect(res.body.path).toBe('C:/Users/Administrator/test'); // 保持不变
  });

  test('更新不存在的 ID 返回 404', async () => {
    const res = await request(app)
      .put('/api/workspaces/nonexistent-id')
      .send({ name: 'updated' });

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('WORKSPACE_NOT_FOUND');
  });

  test('更新路径为无效格式返回 400', async () => {
    const res = await request(app)
      .put(`/api/workspaces/${testWorkspaceId}`)
      .send({ path: './relative/path' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_PATH_FORMAT');
  });

  test('更新 shell 为无效值返回 400', async () => {
    const res = await request(app)
      .put(`/api/workspaces/${testWorkspaceId}`)
      .send({ shell: 'invalid-shell' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_SHELL');
  });
});
```

- [ ] **Step 2: 运行测试验证失败**

```bash
cd web/server
npm test tests/workspace.test.js
```

Expected: FAIL

- [ ] **Step 3: 实现 PUT /api/workspaces/:id 路由**

```javascript
// web/server/src/routes/workspace.js
// 在 GET /api/workspaces/:id 后添加

// PUT /api/workspaces/:id - 更新工作区
router.put('/workspaces/:id', async (req, res) => {
  const { id } = req.params;
  const { name, path: workspacePath, shell, description } = req.body;

  // 校验 ID 格式
  if (!isValidUUID(id)) {
    return res.status(400).json({
      error: {
        code: 'INVALID_ID',
        message: '无效的工作区 ID 格式'
      }
    });
  }

  const filePath = path.join(WORKSPACES_DIR, `${id}.json`);

  // 检查工作区是否存在
  try {
    await fs.access(filePath);
  } catch {
    return res.status(404).json({
      error: {
        code: 'WORKSPACE_NOT_FOUND',
        message: '工作区不存在',
        details: { id }
      }
    });
  }

  // 读取现有工作区
  const existingWorkspace = JSON.parse(await fs.readFile(filePath, 'utf8'));

  // 准备更新数据
  const updates = {};

  if (name !== undefined) {
    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      return res.status(400).json({
        error: { code: 'MISSING_NAME', message: '工作区名称不能为空' }
      });
    }
    updates.name = name.trim();
  }

  if (workspacePath !== undefined) {
    if (!workspacePath || typeof workspacePath !== 'string' || workspacePath.trim().length === 0) {
      return res.status(400).json({
        error: { code: 'MISSING_PATH', message: '工作区路径不能为空' }
      });
    }

    if (!isValidPathFormat(workspacePath)) {
      return res.status(400).json({
        error: {
          code: 'INVALID_PATH_FORMAT',
          message: '路径格式不正确，必须是绝对路径且不能包含 ..'
        }
      });
    }

    const normalizedPath = workspacePath.replace(/\\/g, '/');

    // 校验路径是否存在
    try {
      await fs.access(normalizedPath.replace(/\//g, '\\'));
    } catch {
      return res.status(400).json({
        error: { code: 'INVALID_PATH', message: '路径不存在或无法访问' }
      });
    }

    // 检查路径重复（排除自己）
    const files = await fs.readdir(WORKSPACES_DIR);
    for (const file of files) {
      if (file.endsWith('.json') && file !== `${id}.json`) {
        try {
          const content = JSON.parse(await fs.readFile(path.join(WORKSPACES_DIR, file), 'utf8'));
          if (content.path === normalizedPath) {
            return res.status(409).json({
              error: {
                code: 'DUPLICATE_PATH',
                message: '该路径已存在于其他工作区'
              }
            });
          }
        } catch {}
      }
    }

    updates.path = normalizedPath;
  }

  if (shell !== undefined) {
    if (!VALID_SHELLS.includes(shell)) {
      return res.status(400).json({
        error: {
          code: 'INVALID_SHELL',
          message: `无效的 shell 类型，允许的值：${VALID_SHELLS.join(', ')}`
        }
      });
    }
    updates.shell = shell;
  }

  if (description !== undefined) {
    updates.description = description || '';
  }

  // 合并更新
  const updatedWorkspace = {
    ...existingWorkspace,
    ...updates,
    updatedAt: new Date().toISOString()
  };

  // 写入文件
  await fs.writeFile(filePath, JSON.stringify(updatedWorkspace, null, 2), 'utf8');

  res.json(updatedWorkspace);
});
```

- [ ] **Step 4: 运行测试验证通过**

```bash
cd web/server
npm test tests/workspace.test.js
```

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add web/server/src/routes/workspace.js web/server/tests/workspace.test.js
git commit -m "feat(server): 实现 PUT /api/workspaces/:id 接口"
```

---

## Task 10: 实现工作区 API - DELETE /api/workspaces/:id

**Files:**
- Modify: `web/server/src/routes/workspace.js`
- Modify: `web/server/tests/workspace.test.js`

- [ ] **Step 1: 编写失败的测试**

在 `web/server/tests/workspace.test.js` 中添加：

```javascript
describe('Workspace API - DELETE /api/workspaces/:id', () => {
  let testWorkspaceId;

  beforeEach(async () => {
    const res = await request(app)
      .post('/api/workspaces')
      .send({
        name: 'test-delete-workspace',
        path: 'C:/Users/Administrator/test',
        shell: 'powershell'
      });
    testWorkspaceId = res.body.id;
  });

  afterEach(async () => {
    await fs.unlink(path.join(WORKSPACES_DIR, `${testWorkspaceId}.json`)).catch(() => {});
  });

  test('删除工作区成功', async () => {
    const res = await request(app).delete(`/api/workspaces/${testWorkspaceId}`);
    expect(res.status).toBe(204);
    expect(res.text).toBe('');

    // 验证文件已被删除
    const getRes = await request(app).get(`/api/workspaces/${testWorkspaceId}`);
    expect(getRes.status).toBe(404);
  });

  test('删除不存在的 ID 返回 404', async () => {
    const res = await request(app).delete('/api/workspaces/nonexistent-id');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('WORKSPACE_NOT_FOUND');
  });

  test('无效的 ID 格式返回 400', async () => {
    const res = await request(app).delete('/api/workspaces/invalid-id');
    expect(res.status).toBe(400);
  });
});
```

- [ ] **Step 2: 运行测试验证失败**

```bash
cd web/server
npm test tests/workspace.test.js
```

Expected: FAIL

- [ ] **Step 3: 实现 DELETE /api/workspaces/:id 路由**

```javascript
// web/server/src/routes/workspace.js
// 在 PUT /api/workspaces/:id 后添加

// DELETE /api/workspaces/:id - 删除工作区
router.delete('/workspaces/:id', async (req, res) => {
  const { id } = req.params;

  // 校验 ID 格式
  if (!isValidUUID(id)) {
    return res.status(400).json({
      error: {
        code: 'INVALID_ID',
        message: '无效的工作区 ID 格式'
      }
    });
  }

  const filePath = path.join(WORKSPACES_DIR, `${id}.json`);

  // 检查工作区是否存在
  try {
    await fs.access(filePath);
  } catch {
    return res.status(404).json({
      error: {
        code: 'WORKSPACE_NOT_FOUND',
        message: '工作区不存在',
        details: { id }
      }
    });
  }

  // 删除文件
  try {
    await fs.unlink(filePath);
    res.status(204).send();
  } catch (err) {
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: '无法删除工作区',
        details: { error: err.message }
      }
    });
  }
});
```

- [ ] **Step 4: 运行测试验证通过**

```bash
cd web/server
npm test tests/workspace.test.js
```

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add web/server/src/routes/workspace.js web/server/tests/workspace.test.js
git commit -m "feat(server): 实现 DELETE /api/workspaces/:id 接口"
```

---

## Task 11: 创建协议注册检测 API

**Files:**
- Modify: `web/server/src/routes/workspace.js`
- Test: `web/server/tests/workspace.test.js`

- [ ] **Step 1: 编写失败的测试**

在 `web/server/tests/workspace.test.js` 中添加：

```javascript
describe('Workspace API - GET /api/protocol-registered', () => {
  test('返回协议注册状态', async () => {
    const res = await request(app).get('/api/protocol-registered');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('registered');
    expect(typeof res.body.registered).toBe('boolean');
  });
});
```

- [ ] **Step 2: 运行测试验证失败**

```bash
cd web/server
npm test tests/workspace.test.js
```

Expected: FAIL with "Cannot GET /api/protocol-registered"

- [ ] **Step 3: 实现协议注册检测 API**

```javascript
// web/server/src/routes/workspace.js
// 在 DELETE /api/workspaces/:id 后、module.exports 前添加

const { exec } = require('child_process');
const { promisify } = require('util');
const execPromise = promisify(exec);

// GET /api/protocol-registered - 检测协议是否已注册
router.get('/protocol-registered', async (req, res) => {
  try {
    // 检查用户级别注册表键是否存在
    const command = 'reg query "HKCU\\Software\\Classes\\gnc" /ve 2>nul';
    await execPromise(command);
    res.json({ registered: true });
  } catch {
    res.json({ registered: false });
  }
});
```

- [ ] **Step 4: 运行测试验证通过**

```bash
cd web/server
npm test tests/workspace.test.js
```

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add web/server/src/routes/workspace.js web/server/tests/workspace.test.js
git commit -m "feat(server): 实现 GET /api/protocol-registered 接口"
```

---

## Task 12: 创建 WorkspaceCard 组件

**Files:**
- Create: `web/client/src/components/WorkspaceCard.vue`

- [ ] **Step 1: 创建工作区卡片组件**

```vue
<!-- web/client/src/components/WorkspaceCard.vue -->
<template>
  <div class="bg-gray-100 dark:bg-gray-800 rounded-lg p-4 border border-gray-200 dark:border-gray-700 hover:border-blue-500 dark:hover:border-blue-500 transition-colors">
    <div class="flex justify-between items-start mb-3">
      <div class="flex-1">
        <h3 class="text-lg font-semibold text-gray-900 dark:text-white">{{ workspace.name }}</h3>
        <p class="text-sm text-gray-600 dark:text-gray-400 mt-1 flex items-center gap-1">
          <span class="text-lg">📁</span>
          <span class="font-mono text-xs truncate max-w-64">{{ workspace.path }}</span>
        </p>
      </div>
    </div>

    <div class="flex items-center gap-2 mb-3 text-sm text-gray-500 dark:text-gray-400">
      <span class="flex items-center gap-1">
        <span>🛠</span>
        <span>{{ shellLabel }}</span>
      </span>
      <span v-if="workspace.description" class="text-gray-400">|</span>
      <span v-if="workspace.description" class="truncate max-w-48">{{ workspace.description }}</span>
    </div>

    <div v-if="workspace.updatedAt" class="text-xs text-gray-400 dark:text-gray-500 mb-3">
      更新于 {{ formatDate(workspace.updatedAt) }}
    </div>

    <div class="flex gap-2">
      <button
        @click="$emit('edit', workspace)"
        class="px-3 py-1.5 text-sm rounded bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-800 dark:text-white transition-colors"
      >
        编辑
      </button>
      <button
        @click="$emit('delete', workspace)"
        class="px-3 py-1.5 text-sm rounded bg-red-500 hover:bg-red-600 text-white transition-colors"
      >
        删除
      </button>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  workspace: {
    type: Object,
    required: true,
    validator: (v) => v.id && v.name && v.path && v.shell
  }
});

defineEmits(['edit', 'delete']);

const shellLabels = {
  'powershell': 'PowerShell',
  'powershell-legacy': 'PowerShell 5.1',
  'git-bash': 'Git Bash',
  'cmd': 'CMD'
};

const shellLabel = computed(() => shellLabels[props.workspace.shell] || props.workspace.shell);

function formatDate(dateString) {
  const date = new Date(dateString);
  return date.toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}
</script>
```

- [ ] **Step 2: Commit**

```bash
git add web/client/src/components/WorkspaceCard.vue
git commit -m "feat(client): 创建 WorkspaceCard 组件"
```

---

## Task 13: 创建 WorkspaceSelector 组件

**Files:**
- Create: `web/client/src/components/WorkspaceSelector.vue`

- [ ] **Step 1: 创建工作区选择模态框组件**

```vue
<!-- web/client/src/components/WorkspaceSelector.vue -->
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
          <div v-if="visible" class="relative bg-white dark:bg-gray-800 rounded-lg p-6 max-w-2xl w-full mx-4 shadow-2xl">
            <h3 class="text-xl font-semibold mb-4 text-gray-900 dark:text-white">选择工作区</h3>

            <!-- 空列表状态 -->
            <div v-if="workspaces.length === 0" class="py-8 text-center">
              <div class="text-5xl mb-3">📋</div>
              <p class="text-gray-600 dark:text-gray-300 mb-2">暂无工作区</p>
              <p class="text-sm text-gray-500 dark:text-gray-400 mb-6">
                请先创建工作区，然后返回此处使用"在终端中打开"功能
              </p>
              <button
                @click="goToWorkspaceManagement"
                class="px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg transition-colors"
              >
                去管理工作区
              </button>
            </div>

            <!-- 工作区列表 -->
            <div v-else class="space-y-3 max-h-96 overflow-y-auto">
              <button
                v-for="workspace in workspaces"
                :key="workspace.id"
                @click="handleSelect(workspace)"
                class="w-full text-left p-4 rounded-lg bg-gray-100 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 hover:border-blue-500 dark:hover:border-blue-500 transition-colors"
              >
                <div class="flex items-start justify-between">
                  <div class="flex-1">
                    <div class="flex items-center gap-2 mb-1">
                      <span class="text-lg">📁</span>
                      <span class="font-semibold text-gray-900 dark:text-white">{{ workspace.name }}</span>
                    </div>
                    <p class="text-sm text-gray-600 dark:text-gray-400 font-mono">{{ workspace.path }}</p>
                    <div class="flex items-center gap-3 mt-2 text-sm text-gray-500 dark:text-gray-400">
                      <span class="flex items-center gap-1">
                        <span>🛠</span>
                        <span>{{ shellLabel(workspace.shell) }}</span>
                      </span>
                      <span v-if="workspace.description">|</span>
                      <span v-if="workspace.description" class="truncate max-w-48">{{ workspace.description }}</span>
                    </div>
                  </div>
                  <span class="text-gray-400">→</span>
                </div>
              </button>
            </div>

            <!-- 底部按钮 -->
            <div v-if="workspaces.length > 0" class="flex justify-end gap-3 mt-6 pt-4 border-t border-gray-200 dark:border-gray-700">
              <button
                @click="handleCancel"
                class="px-4 py-2 rounded-lg bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-800 dark:text-white transition-colors"
              >
                取消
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
import { useRouter } from 'vue-router';
import { getWorkspaces } from '@/api/workspace';

const props = defineProps({
  visible: { type: Boolean, default: false },
  configName: { type: String, required: true }
});

const emit = defineEmits(['select', 'cancel']);

const router = useRouter();
const workspaces = ref([]);

const shellLabels = {
  'powershell': 'PowerShell',
  'powershell-legacy': 'PowerShell 5.1',
  'git-bash': 'Git Bash',
  'cmd': 'CMD'
};

function shellLabel(shell) {
  return shellLabels[shell] || shell;
}

async function loadWorkspaces() {
  try {
    workspaces.value = await getWorkspaces();
  } catch (e) {
    console.error('Failed to load workspaces:', e);
    workspaces.value = [];
  }
}

function handleSelect(workspace) {
  emit('select', workspace);
}

function handleCancel() {
  emit('cancel');
}

function goToWorkspaceManagement() {
  router.push({ name: 'workspace-list' });
}

watch(() => props.visible, async (val) => {
  if (val) {
    await loadWorkspaces();
  }
});
</script>
```

- [ ] **Step 2: Commit**

```bash
git add web/client/src/components/WorkspaceSelector.vue
git commit -m "feat(client): 创建工作区选择模态框组件"
```

---

## Task 14: 创建 OpenTerminalButton 和 ProtocolRegisterModal 组件

**Files:**
- Create: `web/client/src/components/OpenTerminalButton.vue`
- Create: `web/client/src/components/ProtocolRegisterModal.vue`

- [ ] **Step 1: 创建终端打开按钮组件**

```vue
<!-- web/client/src/components/OpenTerminalButton.vue -->
<template>
  <button
    @click="handleClick"
    class="px-3 py-1.5 text-sm rounded bg-blue-500 hover:bg-blue-600 text-white transition-colors"
    :disabled="loading"
    :class="{ 'opacity-50 cursor-not-allowed': loading }"
  >
    {{ loading ? '检查中...' : '在终端中打开' }}
  </button>
</template>

<script setup>
import { ref } from 'vue';
import { checkProtocolRegistered } from '@/api/workspace';

const props = defineProps({
  configName: { type: String, required: true }
});

const emit = defineEmits(['select-workspace', 'not-registered']);

const loading = ref(false);

async function handleClick() {
  loading.value = true;

  try {
    const registered = await checkProtocolRegistered();

    if (!registered) {
      emit('not-registered');
      return;
    }

    emit('select-workspace');
  } catch (e) {
    console.error('Failed to check protocol registration:', e);
    emit('select-workspace'); // 出错时仍然允许尝试
  } finally {
    loading.value = false;
  }
}
</script>
```

- [ ] **Step 2: 创建协议注册提示模态框组件**

```vue
<!-- web/client/src/components/ProtocolRegisterModal.vue -->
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
          <div v-if="visible" class="relative bg-white dark:bg-gray-800 rounded-lg p-6 max-w-md w-full mx-4 shadow-2xl">
            <div class="text-center mb-6">
              <div class="text-5xl mb-3">⚠️</div>
              <h3 class="text-xl font-semibold mb-2 text-gray-900 dark:text-white">首次使用需要注册协议</h3>
              <p class="text-gray-600 dark:text-gray-300 text-sm">
                "在终端中打开"功能需要注册自定义协议。
              </p>
            </div>

            <div class="bg-gray-100 dark:bg-gray-700 rounded-lg p-4 mb-6 text-sm font-mono text-gray-700 dark:text-gray-300">
              <p class="mb-2">请在终端中以管理员身份运行：</p>
              <p class="text-blue-600 dark:text-blue-400">gnc register</p>
            </div>

            <div class="flex justify-end gap-3">
              <button
                @click="handleCancel"
                class="px-4 py-2 rounded-lg bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-800 dark:text-white transition-colors"
              >
                取消
              </button>
              <button
                @click="handleRegister"
                class="px-4 py-2 rounded-lg bg-blue-500 hover:bg-blue-600 text-white transition-colors"
              >
                我已注册
              </button>
            </div>
          </div>
        </Transition>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
const props = defineProps({
  visible: { type: Boolean, default: false }
});

const emit = defineEmits(['register', 'cancel']);

function handleRegister() {
  emit('register');
}

function handleCancel() {
  emit('cancel');
}
</script>
```

- [ ] **Step 3: Commit**

```bash
git add web/client/src/components/OpenTerminalButton.vue web/client/src/components/ProtocolRegisterModal.vue
git commit -m "feat(client): 创建终端打开按钮和协议注册提示组件"
```

---

## Task 15: 实现工作区列表页面

**Files:**
- Modify: `web/client/src/components/WorkspaceList.vue`

- [ ] **Step 1: 替换占位工作区列表页面**

```vue
<!-- web/client/src/components/WorkspaceList.vue -->
<template>
  <div class="min-h-screen bg-gray-50 dark:bg-gray-900">
    <header class="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-6 py-4">
      <div class="flex justify-between items-center max-w-6xl mx-auto">
        <h1 class="text-2xl font-bold text-gray-900 dark:text-white">工作区管理</h1>
        <div class="flex gap-3">
          <button
            @click="goToConfigs"
            class="px-4 py-2 bg-gray-500 hover:bg-gray-600 text-white rounded-lg transition-colors"
          >
            返回配置
          </button>
          <button
            @click="goToCreate"
            class="px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg transition-colors"
          >
            + 创建工作区
          </button>
        </div>
      </div>
    </header>

    <main class="p-6 max-w-6xl mx-auto">
      <div v-if="loading" class="text-center py-12 text-gray-500">
        加载中...
      </div>

      <div v-else-if="error" class="text-center py-12 text-red-500">
        {{ error }}
      </div>

      <div v-else-if="workspaces.length === 0" class="text-center py-12 text-gray-500">
        <div class="text-6xl mb-4">📋</div>
        <p class="text-xl mb-2">暂无工作区</p>
        <p class="text-sm mb-6">点击上方按钮创建第一个工作区</p>
      </div>

      <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <WorkspaceCard
          v-for="workspace in workspaces"
          :key="workspace.id"
          :workspace="workspace"
          @edit="goToEdit"
          @delete="handleDelete"
        />
      </div>
    </main>

    <ConfirmModal
      :visible="showDeleteModal"
      :title="`删除工作区: ${workspaceToDelete?.name}`"
      message="确定要删除此工作区吗？"
      @confirm="confirmDelete"
      @cancel="showDeleteModal = false"
    />
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { getWorkspaces, deleteWorkspace } from '@/api/workspace';
import { useToast } from '@/composables/useToast';
import WorkspaceCard from './WorkspaceCard.vue';
import ConfirmModal from './ConfirmModal.vue';

const router = useRouter();
const toast = useToast();

const workspaces = ref([]);
const loading = ref(true);
const error = ref('');
const showDeleteModal = ref(false);
const workspaceToDelete = ref(null);

async function loadWorkspaces() {
  try {
    loading.value = true;
    error.value = '';
    workspaces.value = await getWorkspaces();
  } catch (e) {
    error.value = e.message;
    toast.error(e.message);
  } finally {
    loading.value = false;
  }
}

function goToConfigs() {
  router.push({ name: 'config-list' });
}

function goToCreate() {
  router.push({ name: 'workspace-new' });
}

function goToEdit(id) {
  router.push({ name: 'workspace-detail', params: { id } });
}

function handleDelete(workspace) {
  workspaceToDelete.value = workspace;
  showDeleteModal.value = true;
}

async function confirmDelete() {
  try {
    await deleteWorkspace(workspaceToDelete.value.id);
    toast.success('工作区已删除');
    showDeleteModal.value = false;
    await loadWorkspaces();
  } catch (e) {
    toast.error(e.message);
  }
}

onMounted(() => {
  loadWorkspaces();
});
</script>
```

- [ ] **Step 2: Commit**

```bash
git add web/client/src/components/WorkspaceList.vue
git commit -m "feat(client): 实现工作区列表页面"
```

---

## Task 16: 实现工作区详情页面

**Files:**
- Modify: `web/client/src/components/WorkspaceDetail.vue`

- [ ] **Step 1: 替换占位工作区详情页面**

```vue
<!-- web/client/src/components/WorkspaceDetail.vue -->
<template>
  <div class="min-h-screen bg-gray-50 dark:bg-gray-900">
    <header class="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-6 py-4">
      <div class="flex justify-between items-center max-w-6xl mx-auto">
        <div class="flex items-center gap-4">
          <button
            @click="goBack"
            class="text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white transition-colors"
          >
            ← 返回
          </button>
          <h1 class="text-2xl font-bold text-gray-900 dark:text-white">
            {{ isNew ? '创建工作区' : '编辑工作区' }}
          </h1>
        </div>
        <div class="flex gap-3">
          <button
            @click="goBack"
            class="px-4 py-2 rounded-lg bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-800 dark:text-white transition-colors"
          >
            取消
          </button>
          <button
            @click="handleSave"
            :disabled="!isValid || saving"
            class="px-4 py-2 rounded-lg bg-blue-500 hover:bg-blue-600 text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {{ saving ? '保存中...' : '保存' }}
          </button>
        </div>
      </div>
    </header>

    <main class="p-6 max-w-6xl mx-auto">
      <div v-if="loading" class="text-center py-12 text-gray-500">
        加载中...
      </div>

      <div v-else class="space-y-6 max-w-2xl">
        <div>
          <label class="block text-sm font-medium mb-2 text-gray-700 dark:text-gray-300">工作区名称 *</label>
          <input
            v-model="form.name"
            type="text"
            placeholder="输入工作区名称"
            class="w-full px-4 py-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg focus:border-blue-500 focus:outline-none text-gray-900 dark:text-white"
            :class="{ 'border-red-500': errors.name }"
          />
          <p v-if="errors.name" class="text-red-500 text-sm mt-1">{{ errors.name }}</p>
        </div>

        <div>
          <label class="block text-sm font-medium mb-2 text-gray-700 dark:text-gray-300">工作区路径 *</label>
          <input
            v-model="form.path"
            type="text"
            placeholder="例如: C:/Users/Administrator/projects/backend"
            class="w-full px-4 py-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg focus:border-blue-500 focus:outline-none text-gray-900 dark:text-white font-mono text-sm"
            :class="{ 'border-red-500': errors.path }"
          />
          <p class="text-xs text-gray-500 dark:text-gray-400 mt-1">必须是绝对路径，路径必须存在</p>
          <p v-if="errors.path" class="text-red-500 text-sm mt-1">{{ errors.path }}</p>
        </div>

        <div>
          <label class="block text-sm font-medium mb-2 text-gray-700 dark:text-gray-300">Shell 类型</label>
          <select
            v-model="form.shell"
            class="w-full px-4 py-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg focus:border-blue-500 focus:outline-none text-gray-900 dark:text-white"
          >
            <option value="powershell">PowerShell (推荐)</option>
            <option value="powershell-legacy">PowerShell 5.1</option>
            <option value="git-bash">Git Bash</option>
            <option value="cmd">命令提示符 (CMD)</option>
          </select>
          <p v-if="errors.shell" class="text-red-500 text-sm mt-1">{{ errors.shell }}</p>
        </div>

        <div>
          <label class="block text-sm font-medium mb-2 text-gray-700 dark:text-gray-300">描述（可选）</label>
          <textarea
            v-model="form.description"
            rows="3"
            placeholder="输入工作区描述"
            class="w-full px-4 py-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg focus:border-blue-500 focus:outline-none text-gray-900 dark:text-white resize-none"
          ></textarea>
        </div>
      </div>
    </main>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { getWorkspace, createWorkspace, updateWorkspace } from '@/api/workspace';
import { useToast } from '@/composables/useToast';

const router = useRouter();
const route = useRoute();
const toast = useToast();

const form = ref({
  name: '',
  path: '',
  shell: 'powershell',
  description: ''
});

const loading = ref(true);
const saving = ref(false);
const errors = ref({});

const isNew = computed(() => route.params.id === 'new');
const workspaceId = computed(() => route.params.id);

const isValid = computed(() => {
  return form.value.name.trim() && form.value.path.trim();
});

async function loadWorkspace() {
  if (isNew.value) {
    loading.value = false;
    return;
  }

  try {
    const workspace = await getWorkspace(workspaceId.value);
    form.value = {
      name: workspace.name,
      path: workspace.path,
      shell: workspace.shell,
      description: workspace.description
    };
  } catch (e) {
    toast.error(e.message);
    goBack();
  } finally {
    loading.value = false;
  }
}

function validate() {
  errors.value = {};

  if (!form.value.name.trim()) {
    errors.value.name = '工作区名称不能为空';
  }

  if (!form.value.path.trim()) {
    errors.value.path = '工作区路径不能为空';
  }

  // 验证路径格式
  const path = form.value.path.trim();
  const isAbsolutePath = /^[a-zA-Z]:[\\\/]/.test(path) || path.startsWith('/');
  const hasTraversal = path.includes('..');

  if (path && !isAbsolutePath) {
    errors.value.path = '路径必须是绝对路径';
  } else if (path && hasTraversal) {
    errors.value.path = '路径不能包含 ..';
  }

  return Object.keys(errors.value).length === 0;
}

async function handleSave() {
  if (!validate()) {
    toast.error('请检查表单填写是否正确');
    return;
  }

  try {
    saving.value = true;

    const data = {
      name: form.value.name.trim(),
      path: form.value.path.trim(),
      shell: form.value.shell,
      description: form.value.description.trim()
    };

    if (isNew.value) {
      await createWorkspace(data);
      toast.success('工作区创建成功');
    } else {
      await updateWorkspace(workspaceId.value, data);
      toast.success('工作区更新成功');
    }

    goBack();
  } catch (e) {
    toast.error(e.message);
  } finally {
    saving.value = false;
  }
}

function goBack() {
  router.push({ name: 'workspace-list' });
}

onMounted(() => {
  loadWorkspace();
});
</script>
```

- [ ] **Step 2: Commit**

```bash
git add web/client/src/components/WorkspaceDetail.vue
git commit -m "feat(client): 实现工作区详情页面"
```

---

## Task 17: 修改 ConfigList 组件，添加工作区管理按钮和终端打开功能

**Files:**
- Modify: `web/client/src/components/ConfigList.vue`

- [ ] **Step 1: 修改配置列表组件**

```vue
<!-- web/client/src/components/ConfigList.vue -->
<template>
  <div class="max-w-7xl mx-auto px-4 py-8">
    <!-- 头部添加管理工作区按钮 -->
    <div class="flex justify-end mb-6">
      <button
        @click="goToWorkspaceManagement"
        class="bg-purple-500 hover:bg-purple-600 text-white px-4 py-2 rounded-lg transition-colors"
      >
        管理工作区
      </button>
    </div>

    <div v-if="loading" class="text-center py-12 text-gray-500">
      加载中...
    </div>

    <div v-else-if="error" class="text-center py-12 text-red-500">
      {{ error }}
    </div>

    <div v-else-if="configs.length === 0" class="text-center py-12 text-gray-500">
      暂无配置，点击上方按钮创建
    </div>

    <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      <ConfigCard
        v-for="config in configs"
        :key="config.name"
        :config="config"
        @set-default="handleSetDefault"
        @edit="handleEdit"
        @delete="handleDelete"
        @open-terminal="handleOpenTerminal"
        @not-registered="handleNotRegistered"
      />
    </div>

    <!-- WorkspaceSelector -->
    <WorkspaceSelector
      :visible="showWorkspaceSelector"
      :config-name="selectedConfigName"
      @select="handleWorkspaceSelected"
      @cancel="showWorkspaceSelector = false"
    />

    <!-- ProtocolRegisterModal -->
    <ProtocolRegisterModal
      :visible="showProtocolRegisterModal"
      @register="handleProtocolRegister"
      @cancel="showProtocolRegisterModal = false"
    />

    <!-- ConfirmModal -->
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
import { ref, onMounted, computed } from 'vue';
import { useRouter } from 'vue-router';
import { getConfigs, setDefaultConfig, deleteConfig, getDefaultConfig } from '@/api/config';
import { useToast } from '@/composables/useToast';
import { generateProtocolUrl } from '@/api/protocol';
import ConfigCard from './ConfigCard.vue';
import WorkspaceSelector from './WorkspaceSelector.vue';
import ProtocolRegisterModal from './ProtocolRegisterModal.vue';
import ConfirmModal from './ConfirmModal.vue';

const router = useRouter();
const toast = useToast();

const configs = ref([]);
const loading = ref(true);
const error = ref('');
const defaultConfig = ref(null);
const showDeleteModal = ref(false);
const configToDelete = ref('');

// 工作区相关状态
const showWorkspaceSelector = ref(false);
const showProtocolRegisterModal = ref(false);
const selectedConfigName = ref('');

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

function handleEdit(name) {
  // 触发编辑事件，由父组件处理
  router.push({ name: 'config-detail', params: { id: name } });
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

// 新增：管理工作区
function goToWorkspaceManagement() {
  router.push({ name: 'workspace-list' });
}

// 新增：打开终端
function handleOpenTerminal(configName) {
  selectedConfigName.value = configName;
  showWorkspaceSelector.value = true;
}

function handleNotRegistered() {
  showProtocolRegisterModal.value = true;
}

async function handleWorkspaceSelected(workspace) {
  try {
    const url = generateProtocolUrl(
      selectedConfigName.value,
      workspace.path,
      workspace.shell
    );

    // 跳转到协议 URL
    window.location.href = url;
  } catch (e) {
    toast.error(`无法打开终端: ${e.message}`);
  }

  showWorkspaceSelector.value = false;
}

function handleProtocolRegister() {
  showProtocolRegisterModal.value = false;
  toast.info('请在终端中以管理员身份运行: gnc register');
}

onMounted(() => {
  loadConfigs();
});
</script>
```

- [ ] **Step 2: 创建 config.js API 文件（如果不存在）**

```bash
mkdir -p ~/.gnc/web/client/src/api
```

```javascript
// web/client/src/api/config.js
const API_BASE = '/api';

export async function getConfigs() {
  const res = await fetch(`${API_BASE}/configs`);
  if (!res.ok) throw new Error(`获取配置列表失败: ${res.status}`);
  return res.json();
}

export async function getConfig(name) {
  const res = await fetch(`${API_BASE}/configs/${name}`);
  if (!res.ok) throw new Error(`获取配置失败: ${res.status}`);
  return res.json();
}

export async function createConfig(name, content) {
  const res = await fetch(`${API_BASE}/configs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, content })
  });
  if (!res.ok) throw new Error(`创建配置失败: ${res.status}`);
  return res.json();
}

export async function updateConfig(name, content) {
  const res = await fetch(`${API_BASE}/configs/${name}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(content)
  });
  if (!res.ok) throw new Error(`更新配置失败: ${res.status}`);
  return res.json();
}

export async function deleteConfig(name) {
  const res = await fetch(`${API_BASE}/configs/${name}`, { method: 'DELETE' });
  if (!res.ok) throw new Error(`删除配置失败: ${res.status}`);
}

export async function getDefaultConfig() {
  const res = await fetch(`${API_BASE}/default`);
  if (!res.ok) throw new Error(`获取默认配置失败: ${res.status}`);
  return res.json();
}

export async function setDefaultConfig(name) {
  const res = await fetch(`${API_BASE}/default`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name })
  });
  if (!res.ok) throw new Error(`设置默认配置失败: ${res.status}`);
  return res.json();
}
```

- [ ] **Step 3: Commit**

```bash
git add web/client/src/components/ConfigList.vue web/client/src/api/config.js
git commit -m "feat(client): 配置列表添加工作区管理和终端打开功能"
```

---

## Task 18: 修改 ConfigCard 组件，添加"在终端中打开"按钮

**Files:**
- Modify: `web/client/src/components/ConfigCard.vue`

- [ ] **Step 1: 修改配置卡片组件**

```vue
<!-- web/client/src/components/ConfigCard.vue -->
<template>
  <div class="bg-gray-100 dark:bg-gray-800 rounded-lg p-4 border border-gray-200 dark:border-gray-700 hover:border-blue-500 dark:hover:border-blue-500 transition-colors">
    <div class="flex justify-between items-start mb-3">
      <div>
        <h3 class="text-lg font-semibold flex items-center gap-2 text-gray-900 dark:text-white">
          {{ config.name }}
          <span v-if="config.isDefault" class="text-yellow-500 text-sm" title="默认配置">⭐ 默认</span>
        </h3>
        <p class="text-sm text-gray-600 dark:text-gray-400 mt-1">{{ config.model }}</p>
      </div>
    </div>

    <div class="flex flex-wrap gap-2 mt-4">
      <button
        @click="$emit('setDefault', config.name)"
        :disabled="config.isDefault"
        class="px-3 py-1.5 text-sm rounded transition-colors"
        :class="config.isDefault ? 'bg-gray-300 dark:bg-gray-700 text-gray-500 dark:text-gray-400 cursor-not-allowed' : 'bg-blue-500 hover:bg-blue-600 text-white'"
      >
        设为默认
      </button>
      <button
        @click="$emit('edit', config.name)"
        class="px-3 py-1.5 text-sm rounded bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-800 dark:text-white transition-colors"
      >
        编辑
      </button>
      <button
        @click="$emit('delete', config.name)"
        class="px-3 py-1.5 text-sm rounded bg-red-500 hover:bg-red-600 text-white transition-colors"
      >
        删除
      </button>
      <OpenTerminalButton
        :config-name="config.name"
        @select-workspace="$emit('openTerminal', config.name)"
        @not-registered="$emit('not-registered')"
      />
    </div>
  </div>
</template>

<script setup>
import OpenTerminalButton from './OpenTerminalButton.vue';

const props = defineProps({
  config: {
    type: Object,
    required: true,
    validator: (v) => v.name && typeof v.model === 'string' && typeof v.isDefault === 'boolean'
  }
});

defineEmits(['setDefault', 'edit', 'delete', 'openTerminal', 'not-registered']);
</script>
```

- [ ] **Step 2: Commit**

```bash
git add web/client/src/components/ConfigCard.vue
git commit -m "feat(client): 配置卡片添加在终端中打开按钮"
```

---

## Task 19: 创建 gnc-protocol-handler.ps1 协议处理器脚本

**Files:**
- Create: `~/.gnc/scripts/gnc-protocol-handler.ps1`

- [ ] **Step 1: 创建脚本目录**

```bash
mkdir -p ~/.gnc/scripts
```

- [ ] **Step 2: 创建协议处理器脚本**

```powershell
# ~/.gnc/scripts/gnc-protocol-handler.ps1
# GNC 协议处理器 - 处理 gnc://claude/ 协议并打开终端

param(
    [Parameter(Mandatory=$true)]
    [string]$ProtocolUrl
)

# 加载 System.Web 模块用于 URL 解码
Add-Type -AssemblyName System.Web

# 获取工作区目录
$workspaceDir = "$env:USERPROFILE\.gnc\workspaces"

# 解析协议 URL
try {
    # 移除协议前缀
    $queryString = $ProtocolUrl -replace '^gnc://claude\?', ''

    # 解析查询参数
    $params = [System.Web.HttpUtility]::ParseQueryString($queryString)

    $configName = [System.Web.HttpUtility]::UrlDecode($params['config'])
    $targetPath = [System.Web.HttpUtility]::UrlDecode($params['dir'])
    $shellType = [System.Web.HttpUtility]::UrlDecode($params['shell'])

    if ([string]::IsNullOrWhiteSpace($shellType)) {
        $shellType = 'powershell'
    }
} catch {
    [System.Windows.Forms.MessageBox]::Show(
        "无效的协议 URL: $ProtocolUrl",
        "GNC 协议错误",
        [System.Windows.Forms.MessageBoxButtons]::OK,
        [System.Windows.Forms.MessageBoxIcon]::Error
    )
    exit 1
}

# 读取所有工作区并验证路径
try {
    $validPaths = @()

    if (Test-Path $workspaceDir) {
        Get-ChildItem $workspaceDir -Filter "*.json" | ForEach-Object {
            try {
                $content = Get-Content $_.FullName -Raw | ConvertFrom-Json
                $validPaths += $content.path
            } catch {}
        }
    }

    # 验证路径是否在工作区列表中
    if ($targetPath -notin $validPaths) {
        [System.Windows.Forms.MessageBox]::Show(
            "无效的工作区路径，该路径不在已配置的工作区列表中。",
            "GNC 协议错误",
            [System.Windows.Forms.MessageBoxButtons]::OK,
            [System.Windows.Forms.MessageBoxIcon]::Error
        )
        exit 1
    }
} catch {
    [System.Windows.Forms.MessageBox]::Show(
        "无法验证工作区路径: $_",
        "GNC 协议错误",
        [System.Windows.Forms.MessageBoxButtons]::OK,
        [System.Windows.Forms.MessageBoxIcon]::Error
    )
    exit 1
}

# 根据 shell 类型生成启动命令
try {
    switch ($shellType) {
        'powershell' {
            # 检测 PowerShell 7+ 是否可用
            $pwshExe = Get-Command pwsh.exe -ErrorAction SilentlyContinue
            $powerShellExe = if ($pwshExe) { $pwshExe.Source } else { "powershell.exe" }

            $command = "cd '$targetPath'; if (`$LASTEXITCODE -eq 0) { gnc '$configName' }"
            Start-Process $powerShellExe -ArgumentList '-NoExit', '-Command', $command
        }

        'powershell-legacy' {
            $command = "cd '$targetPath'; if (`$LASTEXITCODE -eq 0) { gnc '$configName' }"
            Start-Process powershell.exe -ArgumentList '-NoExit', '-Command', $command
        }

        'git-bash' {
            # 检测 Git Bash 路径
            $gitBashPaths = @(
                "$env:ProgramFiles\Git\bin\bash.exe",
                "${env:ProgramFiles(x86)}\Git\bin\bash.exe",
                "$env:LOCALAPPDATA\Programs\Git\bin\bash.exe",
                $env:GIT_BASH_PATH
            )

            $gitBashPath = $gitBashPaths | Where-Object { Test-Path $_ } | Select-Object -First 1

            if (-not $gitBashPath) {
                [System.Windows.Forms.MessageBox]::Show(
                    "未找到 Git Bash，请安装 Git 或选择其他 shell 类型。",
                    "GNC 协议错误",
                    [System.Windows.Forms.MessageBoxButtons]::OK,
                    [System.Windows.Forms.MessageBoxIcon]::Error
                )
                exit 1
            }

            $command = "cd '$targetPath' && gnc '$configName' && exec bash"
            Start-Process $gitBashPath -ArgumentList '-l', '-i', '-c', $command
        }

        'cmd' {
            $command = "cd /d $targetPath && gnc $configName"
            Start-Process cmd.exe -ArgumentList '/k', $command
        }

        default {
            [System.Windows.Forms.MessageBox]::Show(
                "不支持的 shell 类型: $shellType",
                "GNC 协议错误",
                [System.Windows.Forms.MessageBoxButtons]::OK,
                [System.Windows.Forms.MessageBoxIcon]::Error
            )
            exit 1
        }
    }
} catch {
    [System.Windows.Forms.MessageBox]::Show(
        "无法启动终端: $_",
        "GNC 协议错误",
        [System.Windows.Forms.MessageBoxButtons]::OK,
        [System.Windows.Forms.MessageBoxIcon]::Error
    )
    exit 1
}

exit 0
```

- [ ] **Step 3: 创建 .gitkeep 文件**

```bash
touch ~/.gnc/scripts/.gitkeep
```

- [ ] **Step 4: Commit**

```bash
git add ~/.gnc/scripts/
git commit -m "feat(protocols): 创建 GNC 协议处理器脚本"
```

---

## Task 20: 实现 gnc register 命令（PowerShell）

**Files:**
- Modify: `gnc.ps1`

- [ ] **Step 1: 添加注册协议函数**

在 `gnc.ps1` 中的 `Show-Help` 函数后添加：

```powershell
function Register-Protocol {
    # 检查脚本文件是否存在
    $scriptPath = "$env:USERPROFILE\.gnc\scripts\gnc-protocol-handler.ps1"

    if (-not (Test-Path $scriptPath)) {
        Write-Host "错误: 协议处理器脚本不存在: $scriptPath" -ForegroundColor Red
        return $false
    }

    # 注册协议到用户级别（无需管理员权限）
    try {
        # 创建 HKCU\Software\Classes\gnc
        $gncKeyPath = "HKCU:\Software\Classes\gnc"
        New-Item -Path $gncKeyPath -Force | Out-Null
        Set-ItemProperty -Path $gncKeyPath -Name "(Default)" -Value "URL:GNC Protocol" -Force
        Set-ItemProperty -Path $gncKeyPath -Name "URL Protocol" -Value "" -Force

        # 创建 shell\open\command
        $commandKeyPath = "$gncKeyPath\shell\open\command"
        New-Item -Path $commandKeyPath -Force | Out-Null

        $commandValue = "powershell.exe -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$scriptPath`" `"%1`""
        Set-ItemProperty -Path $commandKeyPath -Name "(Default)" -Value $commandValue -Force

        Write-Host "成功注册 GNC 协议" -ForegroundColor Green
        return $true
    } catch {
        Write-Host "注册协议失败: $_" -ForegroundColor Red
        return $false
    }
}

function Unregister-Protocol {
    try {
        # 删除注册表键
        Remove-Item -Path "HKCU:\Software\Classes\gnc" -Recurse -Force -ErrorAction SilentlyContinue

        Write-Host "成功注销 GNC 协议" -ForegroundColor Green
        return $true
    } catch {
        Write-Host "注销协议失败: $_" -ForegroundColor Red
        return $false
    }
}

function Check-ProtocolRegistered {
    try {
        $key = Get-Item "HKCU:\Software\Classes\gnc" -ErrorAction SilentlyContinue
        return $key -ne $null
    } catch {
        return $false
    }
}
```

- [ ] **Step 2: 修改 Show-Help 函数，添加新命令说明**

```powershell
function Show-Help {
    $currentDefault = Get-DefaultConfig
    Write-Host ""
    Write-Host "GNC Configuration Manager" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "Usage: gnc [config-name|command]" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "Commands:" -ForegroundColor Cyan
    Write-Host "  list                List all available configs" -ForegroundColor Cyan
    Write-Host "  use [name]          Set default config" -ForegroundColor Cyan
    Write-Host "  web                 Start web management dashboard" -ForegroundColor Cyan
    Write-Host "  web --port [port]   Start web dashboard on specific port" -ForegroundColor Cyan
    Write-Host "  register            Register GNC protocol" -ForegroundColor Cyan
    Write-Host "  unregister          Unregister GNC protocol" -ForegroundColor Cyan
    Write-Host "  help                Show this help" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "Examples:" -ForegroundColor Cyan
    Write-Host "  gnc glm-pro                Use GLM-Pro config" -ForegroundColor Cyan
    Write-Host "  gnc list                   List all configs" -ForegroundColor Cyan
    Write-Host "  gnc use glm-pro            Set glm-pro as default" -ForegroundColor Cyan
    Write-Host "  gnc                        Use default config (current: $currentDefault)" -ForegroundColor Cyan
    Write-Host ""
}
```

- [ ] **Step 3: 在主函数中添加 register/unregister 命令处理**

```powershell
# 在 if ($ConfigName -eq "help" ...) 块之前添加：

if ($ConfigName -eq "register") {
    $result = Register-Protocol
    exit $(if ($result) { 0 } else { 1 })
}

if ($ConfigName -eq "unregister") {
    $result = Unregister-Protocol
    exit $(if ($result) { 0 } else { 1 })
}
```

- [ ] **Step 4: 在 Start-WebDashboard 函数中添加首次检测逻辑**

```powershell
function Start-WebDashboard {
    param([string]$Port = "3000")

    # 检测协议是否已注册
    if (-not (Check-ProtocolRegistered)) {
        Write-Host ""
        Write-Host "⚠️  首次使用'在终端中打开'功能需要注册协议" -ForegroundColor Yellow
        Write-Host "   请运行: gnc register" -ForegroundColor Yellow
        Write-Host ""
    }

    # ... 现有代码 ...
}
```

- [ ] **Step 5: Commit**

```bash
git add gnc.ps1
git commit -m "feat(cli): 添加 register/unregister 命令（PowerShell）"
```

---

## Task 21: 实现 gnc register 命令（Bash）

**Files:**
- Modify: `gnc.sh`

- [ ] **Step 1: 添加注册协议函数**

在 `gnc.sh` 中的 `show_help` 函数后添加：

```bash
# 注册协议
register_protocol() {
    # 检查是否为 Windows
    if [[ "$OSTYPE" != "msys" && "$OSTYPE" != "win32" ]]; then
        echo "❌ 协议注册功能仅在 Windows 上可用"
        return 1
    fi

    # 提示用户在 PowerShell 中执行
    echo "⚠️  请在 PowerShell 中运行以下命令："
    echo ""
    echo "   & \"$USERPROFILE\\.gnc\\gnc.ps1\" register"
    echo ""
}

# 注销协议
unregister_protocol() {
    # 检查是否为 Windows
    if [[ "$OSTYPE" != "msys" && "$OSTYPE" != "win32" ]]; then
        echo "❌ 协议注册功能仅在 Windows 上可用"
        return 1
    fi

    echo "⚠️  请在 PowerShell 中运行以下命令："
    echo ""
    echo "   & \"$USERPROFILE\\.gnc\\gnc.ps1\" unregister"
    echo ""
}
```

- [ ] **Step 2: 修改 show_help 函数，添加新命令说明**

```bash
show_help() {
    local current_default
    current_default=$(get_default_config)

    cat << EOF
🔧 GNC 配置管理工具

用法: gnc [配置名称|命令]

配置名称:
  glm          使用 GLM 配置
  glm-pro      使用 GLM-Pro 配置
  default      使用默认 Claude 配置
  ...

命令:
  list         列出所有可用配置
  use <配置>   设置默认配置
  web          启动 Web 管理后台
  web --port <端口>  指定端口启动 Web 管理后台
  register     注册 GNC 协议（仅 Windows）
  unregister   注销 GNC 协议（仅 Windows）
  help         显示此帮助信息

示例:
  gnc glm-pro          使用 GLM-Pro 配置启动 Claude
  gnc list             列出所有可用配置
  gnc use glm-pro      设置 glm-pro 为默认配置
  gnc                  使用默认配置 (当前: $current_default) 启动 Claude

EOF
}
```

- [ ] **Step 3: 在 main 函数中添加 register/unregister 命令处理**

```bash
# 在 if [[ "$command" == "help" ... ]] 块之前添加：

# 处理 register 命令
if [[ "$command" == "register" ]]; then
    register_protocol
    exit $?
fi

# 处理 unregister 命令
if [[ "$command" == "unregister" ]]; then
    unregister_protocol
    exit $?
fi
```

- [ ] **Step 4: Commit**

```bash
git add gnc.sh
git commit -m "feat(cli): 添加 register/unregister 命令（Bash）"
```

---

## Task 22: 构建和测试

**Files:**
- Modify: `web/`

- [ ] **Step 1: 构建前端**

```bash
cd ~/.gnc/web/client
npm run build
```

Expected: 构建成功，生成 `dist` 目录

- [ ] **Step 2: 启动 Web 服务**

```bash
cd ~/.gnc/web/server
npm start
```

Expected: 终端显示 "GNC Web 管理后台已启动: http://localhost:3000"

- [ ] **Step 3: 手动测试功能**

**测试步骤：**

1. **测试工作区管理**
   - 访问 http://localhost:3000
   - 点击"管理工作区"按钮
   - 创建一个新工作区（使用实际存在的路径）
   - 编辑工作区
   - 删除工作区
   - 验证所有功能正常

2. **测试协议注册**
   - 在 PowerShell 中运行：`gnc register`
   - 验证注册成功提示
   - 在 PowerShell 中运行：`gnc unregister`
   - 验证注销成功提示

3. **测试终端打开功能**
   - 重新注册协议：`gnc register`
   - 访问 http://localhost:3000
   - 点击配置卡片的"在终端中打开"按钮
   - 选择工作区
   - 验证新终端窗口打开并进入指定目录
   - 验证终端中显示 gnc 命令等待

4. **测试错误处理**
   - 尝试创建不存在的路径工作区
   - 验证错误提示正确
   - 尝试使用无效的 shell 类型
   - 验证错误提示正确

5. **测试协议注册检测**
   - 注销协议：`gnc unregister`
   - 启动 Web 服务：`gnc web`
   - 验证显示首次使用提示
   - 点击"在终端中打开"按钮
   - 验证显示注册提示弹窗

- [ ] **Step 4: Commit**

```bash
git add web/
git commit -m "test(web): 完成集成测试"
```

---

## 完成

所有任务完成后，GNC Web 终端快速打开功能应具备以下能力：

1. ✅ 工作区 CRUD 管理界面
2. ✅ 工作区数据持久化（JSON 文件）
3. ✅ 配置卡片"在终端中打开"按钮
4. ✅ 工作区选择模态框
5. ✅ 协议 URL 生成与跳转
6. ✅ 协议处理器脚本
7. ✅ 协议注册/注销命令
8. ✅ 首次使用检测与提示
9. ✅ PowerShell 版本自动检测
10. ✅ Git Bash 路径自动检测
11. ✅ 完整的错误处理和安全校验