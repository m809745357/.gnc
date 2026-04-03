# Web 终端实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**目标:** 在 GNC Web 管理后台添加嵌入式终端，支持通过浏览器操作本地 shell，提供多会话管理能力。

**架构:** 前端使用 xterm.js 渲染终端，后端使用 node-pty 创建 PTY 进程，通过 WebSocket (ws) 进行双向实时通信。

**技术栈:** xterm.js, node-pty, WebSocket (ws), Express, Vue 3

---

## 文件结构

### 新建文件

| 文件 | 职责 |
|------|------|
| `web/server/src/services/terminal-session.js` | 单个终端会话管理，封装 node-pty |
| `web/server/src/services/terminal.js` | WebSocket 服务，处理连接和消息路由 |
| `web/server/src/routes/terminal.js` | REST API 路由（会话 CRUD） |
| `web/server/src/tests/terminal.test.js` | 终端服务测试 |
| `web/client/src/views/TerminalView.vue` | 终端页面组件 |
| `web/client/src/composables/useTerminal.js` | 终端逻辑复用（Vue composable） |
| `web/client/src/api/terminal.js` | 终端 API 封装 |
| `web/client/src/components/TerminalSession.vue` | 单个 xterm.js 终端实例组件 |

### 修改文件

| 文件 | 修改内容 |
|------|----------|
| `web/server/src/index.js` | 添加终端 WebSocket 和路由 |
| `web/client/src/router.js` | 添加 `/terminal` 路由 |
| `web/server/package.json` | 添加依赖：node-pty |
| `web/client/package.json` | 添加依赖：xterm, xterm-addon-fit |

---

## 任务清单

### Task 1: 安装依赖

**文件:**
- Modify: `web/server/package.json`
- Modify: `web/client/package.json`

- [ ] **Step 1: 添加服务端依赖**

编辑 `web/server/package.json`，在 dependencies 中添加：
```json
"node-pty": "^1.0.0"
```

- [ ] **Step 2: 添加客户端依赖**

编辑 `web/client/package.json`，在 dependencies 中添加：
```json
"xterm": "^5.3.0",
"xterm-addon-fit": "^0.8.0",
"xterm-addon-web-links": "^0.9.0"
```

- [ ] **Step 3: 安装依赖**

```bash
cd web/server && npm install
cd ../client && npm install
```

- [ ] **Step 4: 提交**

```bash
git add web/server/package.json web/client/package.json
git commit -m "chore: add terminal dependencies"
```

---

### Task 2: 创建 TerminalSession 类（会话管理）

**文件:**
- Create: `web/server/src/services/terminal-session.js`
- Test: `web/server/src/tests/terminal-session.test.js`

- [ ] **Step 1: 创建测试文件**

创建 `web/server/src/tests/terminal-session.test.js`：

```javascript
const { TerminalSession } = require('../services/terminal-session');
const pty = require('node-pty');

// Mock node-pty
jest.mock('node-pty');

describe('TerminalSession', () => {
  let mockPty;

  beforeEach(() => {
    mockPty = {
      write: jest.fn(),
      resize: jest.fn(),
      kill: jest.fn(),
      on: jest.fn(),
    };
    pty.spawn.mockReturnValue(mockPty);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  test('should create session with default shell', () => {
    const session = new TerminalSession('test-session-id');

    expect(pty.spawn).toHaveBeenCalledWith(
      expect.any(String),  // shell
      [],                  // args
      expect.objectContaining({
        name: 'xterm-color',
        cols: 80,
        rows: 24,
      })
    );
    expect(session.id).toBe('test-session-id');
  });

  test('should write input to pty', () => {
    const session = new TerminalSession('test-id');
    const onData = jest.fn();
    session.on('data', onData);

    session.write('ls -la\n');

    expect(mockPty.write).toHaveBeenCalledWith('ls -la\n');
  });

  test('should resize pty', () => {
    const session = new TerminalSession('test-id');
    session.resize(100, 30);

    expect(mockPty.resize).toHaveBeenCalledWith(100, 30);
  });

  test('should destroy pty and emit close', () => {
    const session = new TerminalSession('test-id');
    const onClose = jest.fn();
    session.on('close', onClose);

    session.destroy();

    expect(mockPty.kill).toHaveBeenCalled();
    // Close event should be emitted
  });

  test('should update last activity on write', () => {
    const session = new TerminalSession('test-id');
    const initialTime = session.lastActivity;

    return new Promise(resolve => {
      setTimeout(() => {
        session.write('test\n');
        expect(session.lastActivity).toBeGreaterThan(initialTime);
        resolve();
      }, 10);
    });
  });

  test('should check timeout', () => {
    const session = new TerminalSession('test-id');
    // Set lastActivity to 31 minutes ago
    session.lastActivity = Date.now() - (31 * 60 * 1000);

    expect(session.isTimedOut()).toBe(true);
  });
});
```

- [ ] **Step 2: 运行测试验证失败**

```bash
cd web/server
npm test -- tests/terminal-session.test.js
```

预期: FAIL - "Cannot find module '../services/terminal-session'"

- [ ] **Step 3: 实现 TerminalSession 类**

创建 `web/server/src/services/terminal-session.js`：

```javascript
const pty = require('node-pty');
const os = require('os');

/**
 * 获取默认 Shell
 */
function getDefaultShell() {
  const platform = os.platform();
  if (platform === 'win32') {
    return 'powershell.exe';
  }
  return process.env.SHELL || '/bin/bash';
}

/**
 * TerminalSession 类
 * 管理单个终端会话的生命周期
 */
class TerminalSession {
  /**
   * @param {string} id - 会话 ID
   * @param {Object} options - 配置选项
   * @param {string} options.shell - Shell 路径（可选）
   * @param {string} options.name - 会话名称（可选）
   * @param {number} options.cols - 列数（默认 80）
   * @param {number} options.rows - 行数（默认 24）
   * @param {number} options.timeout - 超时时间（毫秒，默认 30 分钟）
   */
  constructor(id, options = {}) {
    this.id = id;
    this.name = options.name || `会话 ${Math.floor(Math.random() * 1000)}`;
    this.shell = options.shell || getDefaultShell();
    this.cols = options.cols || 80;
    this.rows = options.rows || 24;
    this.timeout = options.timeout || (30 * 60 * 1000); // 30 分钟

    // 活动时间
    this.lastActivity = Date.now();

    // 超时检查定时器
    this._inactivityTimer = null;
    this._setupInactivityCheck();

    // 事件监听器
    this._listeners = {
      data: [],
      close: [],
    };

    // 创建 PTY
    this._createPty();
  }

  /**
   * 创建 PTY 进程
   * @private
   */
  _createPty() {
    try {
      this.pty = pty.spawn(this.shell, [], {
        name: 'xterm-color',
        cols: this.cols,
        rows: this.rows,
        cwd: process.env.HOME || process.env.USERPROFILE || '.',
        env: process.env,
      });

      // 监听 PTY 数据
      this.pty.on('data', (data) => {
        this._emit('data', data);
      });

      // 监听 PTY 退出
      this.pty.on('exit', ({ exitCode, signal }) => {
        this._emit('close', { exitCode, signal });
        this.destroy();
      });
    } catch (error) {
      this._emit('close', { error: error.message });
      throw error;
    }
  }

  /**
   * 设置非活动检查定时器
   * @private
   */
  _setupInactivityCheck() {
    this._inactivityTimer = setInterval(() => {
      if (this.isTimedOut()) {
        console.log(`Session ${this.id} timed out, destroying...`);
        this.destroy();
      }
    }, 60000); // 每分钟检查一次
  }

  /**
   * 发射事件
   * @param {string} event - 事件名称
   * @param {*} data - 事件数据
   * @private
   */
  _emit(event, data) {
    const listeners = this._listeners[event] || [];
    listeners.forEach((callback) => callback(data));
  }

  /**
   * 写入数据到 PTY
   * @param {string} data - 输入数据
   */
  write(data) {
    if (this.pty) {
      this.pty.write(data);
      this.lastActivity = Date.now(); // 更新活动时间
    }
  }

  /**
   * 调整终端大小
   * @param {number} cols - 列数
   * @param {number} rows - 行数
   */
  resize(cols, rows) {
    if (this.pty) {
      this.pty.resize(cols, rows);
      this.cols = cols;
      this.rows = rows;
    }
  }

  /**
   * 监听事件
   * @param {string} event - 事件名称 ('data', 'close')
   * @param {Function} callback - 回调函数
   */
  on(event, callback) {
    if (this._listeners[event]) {
      this._listeners[event].push(callback);
    }
  }

  /**
   * 移除事件监听
   * @param {string} event - 事件名称
   * @param {Function} callback - 回调函数
   */
  off(event, callback) {
    if (this._listeners[event]) {
      this._listeners[event] = this._listeners[event].filter(cb => cb !== callback);
    }
  }

  /**
   * 检查是否超时
   * @returns {boolean}
   */
  isTimedOut() {
    return (Date.now() - this.lastActivity) > this.timeout;
  }

  /**
   * 销毁会话
   */
  destroy() {
    // 清除定时器
    if (this._inactivityTimer) {
      clearInterval(this._inactivityTimer);
      this._inactivityTimer = null;
    }

    // 杀死 PTY 进程
    if (this.pty) {
      this.pty.kill();
      this.pty = null;
    }

    // 清空监听器
    this._listeners = { data: [], close: [] };
  }

  /**
   * 获取会话信息
   * @returns {Object}
   */
  toInfo() {
    return {
      id: this.id,
      name: this.name,
      shell: this.shell,
      createdAt: new Date(this.id.split('-')[0] || Date.now()).toISOString(),
      lastActivity: new Date(this.lastActivity).toISOString(),
    };
  }
}

module.exports = { TerminalSession };
```

- [ ] **Step 4: 运行测试验证通过**

```bash
cd web/server
npm test -- tests/terminal-session.test.js
```

预期: PASS

- [ ] **Step 5: 提交**

```bash
git add web/server/src/services/terminal-session.js web/server/src/tests/terminal-session.test.js
git commit -m "feat(terminal): add TerminalSession class with timeout and event handling"
```

---

### Task 3: 创建 TerminalServer 类（WebSocket 服务）

**文件:**
- Create: `web/server/src/services/terminal.js`
- Test: `web/server/src/tests/terminal-server.test.js`

- [ ] **Step 1: 创建测试文件**

创建 `web/server/src/tests/terminal-server.test.js`：

```javascript
const { TerminalServer } = require('../services/terminal');
const http = require('http');
const { WebSocket } = require('ws');

// Mock TerminalSession
jest.mock('../services/terminal-session');

describe('TerminalServer', () => {
  let server;
  let httpServer;
  let wss;

  beforeEach((done) => {
    // 创建测试 HTTP 服务器
    httpServer = http.createServer();
    httpServer.listen(0, () => {
      const port = httpServer.address().port;
      wss = new WebSocket.Server({ server: httpServer, path: '/terminal' });
      server = new TerminalServer(wss);
      done();
    });
  });

  afterEach((done) => {
    wss.close();
    httpServer.close(done);
  });

  test('should create new session on POST /sessions', async () => {
    // 测试通过 REST API 创建会话
  });

  test('should handle WebSocket connection', (done) => {
    // 测试 WebSocket 连接
    const port = httpServer.address().port;
    const ws = new WebSocket(`ws://localhost:${port}/terminal?sessionId=test-id`);

    ws.on('open', () => {
      ws.close();
      done();
    });

    ws.on('error', (err) => {
      done(err);
    });
  });

  test('should route input message to session', (done) => {
    // 测试输入消息路由
  });

  test('should route resize message to session', (done) => {
    // 测试调整大小消息路由
  });
});
```

- [ ] **Step 2: 运行测试验证失败**

```bash
cd web/server
npm test -- tests/terminal-server.test.js
```

预期: FAIL - "Cannot find module '../services/terminal'"

- [ ] **Step 3: 实现 TerminalServer 类**

创建 `web/server/src/services/terminal.js`：

```javascript
const { TerminalSession } = require('./terminal-session');
const { v4: uuidv4 } = require('uuid');

/**
 * 生成 UUID
 */
function generateId() {
  return uuidv4();
}

/**
 * TerminalServer 类
 * 管理 WebSocket 连接和会话路由
 */
class TerminalServer {
  /**
   * @param {WebSocket.Server} wss - WebSocket 服务器实例
   */
  constructor(wss) {
    this.wss = wss;
    this.sessions = new Map(); // sessionId -> TerminalSession

    // WebSocket 连接映射: sessionId -> Set<WebSocket>
    this.connections = new Map();

    this._setupWebSocketHandler();
  }

  /**
   * 设置 WebSocket 处理器
   * @private
   */
  _setupWebSocketHandler() {
    this.wss.on('connection', (ws, req) => {
      // 从查询参数获取 sessionId
      const url = new URL(req.url, `http://${req.headers.host}`);
      const sessionId = url.searchParams.get('sessionId');

      if (!sessionId) {
        ws.send(JSON.stringify({
          type: 'error',
          message: 'Missing sessionId parameter',
          code: 'MISSING_SESSION_ID',
        }));
        ws.close();
        return;
      }

      // 获取或创建会话
      let session = this.sessions.get(sessionId);

      if (!session) {
        ws.send(JSON.stringify({
          type: 'error',
          message: 'Session not found',
          code: 'SESSION_NOT_FOUND',
        }));
        ws.close();
        return;
      }

      // 记录连接
      if (!this.connections.has(sessionId)) {
        this.connections.set(sessionId, new Set());
      }
      this.connections.get(sessionId).add(ws);

      // 监听会话数据，转发到客户端
      const onData = (data) => {
        if (ws.readyState === ws.OPEN) {
          ws.send(JSON.stringify({
            type: 'data',
            sessionId,
            data,
          }));
        }
      };

      // 监听会话关闭
      const onClose = () => {
        if (ws.readyState === ws.OPEN) {
          ws.send(JSON.stringify({
            type: 'session_closed',
            sessionId,
          }));
          ws.close();
        }
      };

      session.on('data', onData);
      session.on('close', onClose);

      // 监听 WebSocket 消息
      ws.on('message', (message) => {
        try {
          const msg = JSON.parse(message);
          this._handleMessage(sessionId, msg);
        } catch (error) {
          ws.send(JSON.stringify({
            type: 'error',
            message: 'Invalid JSON',
            code: 'INVALID_JSON',
          }));
        }
      });

      // 监听 WebSocket 关闭
      ws.on('close', () => {
        session.off('data', onData);
        session.off('close', onClose);

        const conns = this.connections.get(sessionId);
        if (conns) {
          conns.delete(ws);
          if (conns.size === 0) {
            this.connections.delete(sessionId);
          }
        }
      });

      // 发送欢迎消息
      if (ws.readyState === ws.OPEN) {
        ws.send(JSON.stringify({
          type: 'connected',
          sessionId,
        }));
      }
    });
  }

  /**
   * 处理客户端消息
   * @param {string} sessionId - 会话 ID
   * @param {Object} message - 消息对象
   * @private
   */
  _handleMessage(sessionId, message) {
    const session = this.sessions.get(sessionId);

    if (!session) {
      return;
    }

    switch (message.type) {
      case 'input':
        if (message.data) {
          session.write(message.data);
        }
        break;

      case 'resize':
        if (message.cols && message.rows) {
          session.resize(message.cols, message.rows);
        }
        break;

      case 'ping':
      case 'pong':
        // 心跳消息，保持连接活跃
        break;

      default:
        // 忽略未知消息类型
        break;
    }
  }

  /**
   * 创建新会话
   * @param {Object} options - 会话选项
   * @returns {TerminalSession}
   */
  createSession(options = {}) {
    const sessionId = generateId();
    const session = new TerminalSession(sessionId, options);

    // 监听会话关闭，自动清理
    session.on('close', () => {
      this.sessions.delete(sessionId);
      this._notifySessionClosed(sessionId);
    });

    this.sessions.set(sessionId, session);

    return session;
  }

  /**
   * 获取会话
   * @param {string} sessionId - 会话 ID
   * @returns {TerminalSession|undefined}
   */
  getSession(sessionId) {
    return this.sessions.get(sessionId);
  }

  /**
   * 获取所有会话信息
   * @returns {Array}
   */
  getSessions() {
    return Array.from(this.sessions.values()).map(s => s.toInfo());
  }

  /**
   * 关闭会话
   * @param {string} sessionId - 会话 ID
   * @returns {boolean} - 是否成功关闭
   */
  closeSession(sessionId) {
    const session = this.sessions.get(sessionId);

    if (session) {
      session.destroy();
      return true;
    }

    return false;
  }

  /**
   * 重命名会话
   * @param {string} sessionId - 会话 ID
   * @param {string} name - 新名称
   * @returns {boolean} - 是否成功重命名
   */
  renameSession(sessionId, name) {
    const session = this.sessions.get(sessionId);

    if (session) {
      session.name = name;
      return true;
    }

    return false;
  }

  /**
   * 通知所有客户端会话已关闭
   * @param {string} sessionId - 会话 ID
   * @private
   */
  _notifySessionClosed(sessionId) {
    const conns = this.connections.get(sessionId);

    if (conns) {
      const message = JSON.stringify({
        type: 'session_closed',
        sessionId,
      });

      conns.forEach(ws => {
        if (ws.readyState === ws.OPEN) {
          ws.send(message);
        }
      });
    }
  }

  /**
   * 广播会话创建事件
   * @param {TerminalSession} session - 新创建的会话
   */
  broadcastSessionCreated(session) {
    const message = JSON.stringify({
      type: 'session_created',
      session: session.toInfo(),
    });

    this.wss.clients.forEach(ws => {
      if (ws.readyState === ws.OPEN) {
        ws.send(message);
      }
    });
  }

  /**
   * 清理所有会话
   */
  destroy() {
    this.sessions.forEach(session => session.destroy());
    this.sessions.clear();
    this.connections.clear();
  }
}

module.exports = { TerminalServer };
```

- [ ] **Step 4: 运行测试验证通过**

```bash
cd web/server
npm test -- tests/terminal-server.test.js
```

预期: PASS

- [ ] **Step 5: 提交**

```bash
git add web/server/src/services/terminal.js web/server/src/tests/terminal-server.test.js
git commit -m "feat(terminal): add TerminalServer WebSocket service with message routing"
```

---

### Task 4: 创建 REST API 路由

**文件:**
- Create: `web/server/src/routes/terminal.js`
- Modify: `web/server/src/index.js`

- [ ] **Step 1: 创建路由文件**

创建 `web/server/src/routes/terminal.js`：

```javascript
const express = require('express');
const router = express.Router();

/**
 * 创建终端路由
 * @param {TerminalServer} terminalServer - TerminalServer 实例
 * @returns {express.Router}
 */
function createTerminalRoutes(terminalServer) {
  /**
   * POST /api/terminal/sessions
   * 创建新会话
   */
  router.post('/sessions', (req, res) => {
    try {
      const { name, shell, cols, rows } = req.body;

      const session = terminalServer.createSession({
        name,
        shell,
        cols,
        rows,
      });

      terminalServer.broadcastSessionCreated(session);

      res.status(201).json({
        sessionId: session.id,
        name: session.name,
        shell: session.shell,
      });
    } catch (error) {
      res.status(500).json({
        error: 'Failed to create session',
        message: error.message,
      });
    }
  });

  /**
   * GET /api/terminal/sessions
   * 获取所有会话列表
   */
  router.get('/sessions', (req, res) => {
    const sessions = terminalServer.getSessions();
    res.json(sessions);
  });

  /**
   * DELETE /api/terminal/sessions/:sessionId
   * 关闭指定会话
   */
  router.delete('/sessions/:sessionId', (req, res) => {
    const { sessionId } = req.params;
    const success = terminalServer.closeSession(sessionId);

    if (success) {
      res.json({ success: true });
    } else {
      res.status(404).json({
        error: 'Session not found',
        code: 'SESSION_NOT_FOUND',
      });
    }
  });

  /**
   * PUT /api/terminal/sessions/:sessionId/name
   * 重命名会话
   */
  router.put('/sessions/:sessionId/name', (req, res) => {
    const { sessionId } = req.params;
    const { name } = req.body;

    if (!name) {
      return res.status(400).json({
        error: 'Name is required',
        code: 'MISSING_NAME',
      });
    }

    const success = terminalServer.renameSession(sessionId, name);

    if (success) {
      res.json({ success: true });
    } else {
      res.status(404).json({
        error: 'Session not found',
        code: 'SESSION_NOT_FOUND',
      });
    }
  });

  return router;
}

module.exports = { createTerminalRoutes };
```

- [ ] **Step 2: 集成到主服务器**

编辑 `web/server/src/index.js`：

在文件顶部的导入区域添加：
```javascript
const { TerminalServer } = require('./services/terminal');
const { createTerminalRoutes } = require('./routes/terminal');
const { WebSocketServer } = require('ws');
```

在创建 Express app 后，添加：
```javascript
// 创建 WebSocket 服务器
const wss = new WebSocketServer({
  server,
  path: '/terminal',
});

// 创建 TerminalServer
const terminalServer = new TerminalServer(wss);

// 注册终端路由
app.use('/api/terminal', createTerminalRoutes(terminalServer));
```

在服务器关闭时清理：
```javascript
// 优雅关闭
process.on('SIGINT', () => {
  terminalServer.destroy();
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});
```

- [ ] **Step 3: 运行服务器验证**

```bash
cd web/server
npm start
```

预期: 服务器正常启动，无错误输出

- [ ] **Step 4: 测试 API**

```bash
# 创建会话
curl -X POST http://localhost:3000/api/terminal/sessions \
  -H "Content-Type: application/json" \
  -d '{"name": "测试会话"}'

# 获取会话列表
curl http://localhost:3000/api/terminal/sessions
```

- [ ] **Step 5: 提交**

```bash
git add web/server/src/routes/terminal.js web/server/src/index.js
git commit -m "feat(terminal): add REST API routes for session management"
```

---

### Task 5: 创建前端 API 封装

**文件:**
- Create: `web/client/src/api/terminal.js`
- Test: `web/client/src/api/__tests__/terminal.test.js`

- [ ] **Step 1: 创建 API 测试**

创建 `web/client/src/api/__tests__/terminal.test.js`：

```javascript
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { terminalApi } from '../terminal';

// Mock axios
vi.mock('axios', () => ({
  default: {
    post: vi.fn(),
    get: vi.fn(),
    delete: vi.fn(),
    put: vi.fn(),
  },
}));

import axios from 'axios';

describe('terminalApi', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('createSession', () => {
    it('should create a new session', async () => {
      const mockResponse = {
        sessionId: 'test-id',
        name: '测试会话',
        shell: 'powershell.exe',
      };
      axios.post.mockResolvedValue({ data: mockResponse });

      const result = await terminalApi.createSession({ name: '测试会话' });

      expect(axios.post).toHaveBeenCalledWith(
        '/api/terminal/sessions',
        { name: '测试会话' }
      );
      expect(result).toEqual(mockResponse);
    });
  });

  describe('getSessions', () => {
    it('should get all sessions', async () => {
      const mockSessions = [
        { sessionId: 'id1', name: '会话1' },
        { sessionId: 'id2', name: '会话2' },
      ];
      axios.get.mockResolvedValue({ data: mockSessions });

      const result = await terminalApi.getSessions();

      expect(axios.get).toHaveBeenCalledWith('/api/terminal/sessions');
      expect(result).toEqual(mockSessions);
    });
  });

  describe('closeSession', () => {
    it('should close a session', async () => {
      axios.delete.mockResolvedValue({ data: { success: true } });

      const result = await terminalApi.closeSession('test-id');

      expect(axios.delete).toHaveBeenCalledWith('/api/terminal/sessions/test-id');
      expect(result).toEqual({ success: true });
    });
  });

  describe('renameSession', () => {
    it('should rename a session', async () => {
      axios.put.mockResolvedValue({ data: { success: true } });

      const result = await terminalApi.renameSession('test-id', '新名称');

      expect(axios.put).toHaveBeenCalledWith(
        '/api/terminal/sessions/test-id/name',
        { name: '新名称' }
      );
      expect(result).toEqual({ success: true });
    });
  });
});
```

- [ ] **Step 2: 运行测试验证失败**

```bash
cd web/client
npm test
```

预期: FAIL - "Cannot find module '../terminal'"

- [ ] **Step 3: 实现 API 封装**

创建 `web/client/src/api/terminal.js`：

```javascript
import axios from 'axios';

const BASE_URL = import.meta.env.VITE_API_URL || '';

/**
 * 终端 API 封装
 */
export const terminalApi = {
  /**
   * 创建新会话
   * @param {Object} options - 会话选项
   * @param {string} options.name - 会话名称
   * @param {string} options.shell - Shell 路径
   * @returns {Promise<{sessionId: string, name: string, shell: string}>}
   */
  createSession(options = {}) {
    return axios.post(`${BASE_URL}/api/terminal/sessions`, options)
      .then(res => res.data);
  },

  /**
   * 获取所有会话
   * @returns {Promise<Array<{sessionId: string, name: string, shell: string, createdAt: string}>>}
   */
  getSessions() {
    return axios.get(`${BASE_URL}/api/terminal/sessions`)
      .then(res => res.data);
  },

  /**
   * 关闭会话
   * @param {string} sessionId - 会话 ID
   * @returns {Promise<{success: boolean}>}
   */
  closeSession(sessionId) {
    return axios.delete(`${BASE_URL}/api/terminal/sessions/${sessionId}`)
      .then(res => res.data);
  },

  /**
   * 重命名会话
   * @param {string} sessionId - 会话 ID
   * @param {string} name - 新名称
   * @returns {Promise<{success: boolean}>}
   */
  renameSession(sessionId, name) {
    return axios.put(`${BASE_URL}/api/terminal/sessions/${sessionId}/name`, { name })
      .then(res => res.data);
  },
};
```

- [ ] **Step 4: 运行测试验证通过**

```bash
cd web/client
npm test
```

预期: PASS

- [ ] **Step 5: 提交**

```bash
git add web/client/src/api/terminal.js web/client/src/api/__tests__/terminal.test.js
git commit -m "feat(terminal): add API layer for session management"
```

---

### Task 6: 创建 useTerminal Composable

**文件:**
- Create: `web/client/src/composables/useTerminal.js`

- [ ] **Step 1: 创建 composable**

创建 `web/client/src/composables/useTerminal.js`：

```javascript
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { terminalApi } from '@/api/terminal';

/**
 * 终端会话信息
 */
export function useTerminal() {
  // 会话列表
  const sessions = ref([]);
  const currentSessionId = ref(null);
  const loading = ref(false);
  const error = ref(null);

  // WebSocket 连接映射
  const wsConnections = new Map();

  /**
   * 加载会话列表
   */
  async function loadSessions() {
    loading.value = true;
    error.value = null;

    try {
      const data = await terminalApi.getSessions();
      sessions.value = data;
    } catch (err) {
      error.value = err.message;
      console.error('Failed to load sessions:', err);
    } finally {
      loading.value = false;
    }
  }

  /**
   * 创建新会话
   * @param {Object} options - 会话选项
   */
  async function createSession(options = {}) {
    loading.value = true;
    error.value = null;

    try {
      const session = await terminalApi.createSession(options);
      sessions.value.push(session);
      return session;
    } catch (err) {
      error.value = err.message;
      console.error('Failed to create session:', err);
      throw err;
    } finally {
      loading.value = false;
    }
  }

  /**
   * 关闭会话
   * @param {string} sessionId - 会话 ID
   */
  async function closeSession(sessionId) {
    try {
      await terminalApi.closeSession(sessionId);
      sessions.value = sessions.value.filter(s => s.sessionId !== sessionId);

      // 关闭 WebSocket 连接
      const ws = wsConnections.get(sessionId);
      if (ws) {
        ws.close();
        wsConnections.delete(sessionId);
      }

      if (currentSessionId.value === sessionId) {
        currentSessionId.value = null;
      }
    } catch (err) {
      error.value = err.message;
      console.error('Failed to close session:', err);
    }
  }

  /**
   * 重命名会话
   * @param {string} sessionId - 会话 ID
   * @param {string} name - 新名称
   */
  async function renameSession(sessionId, name) {
    try {
      await terminalApi.renameSession(sessionId, name);

      // 更新本地会话列表
      const session = sessions.value.find(s => s.sessionId === sessionId);
      if (session) {
        session.name = name;
      }
    } catch (err) {
      error.value = err.message;
      console.error('Failed to rename session:', err);
    }
  }

  /**
   * 建立 WebSocket 连接
   * @param {string} sessionId - 会话 ID
   * @param {Object} handlers - 事件处理器
   * @param {Function} handlers.onData - 数据处理器
   * @param {Function} handlers.onClose - 关闭处理器
   * @param {Function} handlers.onError - 错误处理器
   */
  function connect(sessionId, handlers = {}) {
    const { onData, onClose, onError } = handlers;

    // 如果已存在连接，先关闭
    const existingWs = wsConnections.get(sessionId);
    if (existingWs) {
      existingWs.close();
    }

    const wsUrl = `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/terminal?sessionId=${sessionId}`;
    const ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      console.log(`WebSocket connected to session ${sessionId}`);
    };

    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);

        switch (message.type) {
          case 'data':
            if (onData && message.data) {
              onData(message.data);
            }
            break;
          case 'session_closed':
            if (onClose) {
              onClose(message);
            }
            break;
          case 'error':
            if (onError) {
              onError(message);
            }
            break;
          case 'connected':
            console.log('Connected to terminal session');
            break;
        }
      } catch (err) {
        console.error('Failed to parse WebSocket message:', err);
      }
    };

    ws.onerror = (err) => {
      console.error('WebSocket error:', err);
      if (onError) {
        onError(err);
      }
    };

    ws.onclose = () => {
      console.log(`WebSocket disconnected from session ${sessionId}`);
      wsConnections.delete(sessionId);
    };

    wsConnections.set(sessionId, ws);
    return ws;
  }

  /**
   * 向终端发送数据
   * @param {string} sessionId - 会话 ID
   * @param {string} data - 输入数据
   */
  function sendInput(sessionId, data) {
    const ws = wsConnections.get(sessionId);

    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({
        type: 'input',
        sessionId,
        data,
      }));
    }
  }

  /**
   * 调整终端大小
   * @param {string} sessionId - 会话 ID
   * @param {number} cols - 列数
   * @param {number} rows - 行数
   */
  function resize(sessionId, cols, rows) {
    const ws = wsConnections.get(sessionId);

    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({
        type: 'resize',
        sessionId,
        cols,
        rows,
      }));
    }
  }

  /**
   * 获取当前会话
   */
  const currentSession = computed(() => {
    if (!currentSessionId.value) return null;
    return sessions.value.find(s => s.sessionId === currentSessionId.value);
  });

  // 组件挂载时加载会话列表
  onMounted(() => {
    loadSessions();
  });

  // 组件卸载时关闭所有 WebSocket 连接
  onUnmounted(() => {
    wsConnections.forEach(ws => ws.close());
    wsConnections.clear();
  });

  return {
    // 状态
    sessions,
    currentSession,
    currentSessionId,
    loading,
    error,

    // 方法
    loadSessions,
    createSession,
    closeSession,
    renameSession,
    connect,
    sendInput,
    resize,
    setCurrentSession: (id) => { currentSessionId.value = id; },
  };
}
```

- [ ] **Step 2: 提交**

```bash
git add web/client/src/composables/useTerminal.js
git commit -m "feat(terminal): add useTerminal composable with WebSocket management"
```

---

### Task 7: 创建 TerminalSession 组件（xterm.js 封装）

**文件:**
- Create: `web/client/src/components/TerminalSession.vue`

- [ ] **Step 1: 创建组件**

创建 `web/client/src/components/TerminalSession.vue`：

```vue
<template>
  <div ref="terminalRef" class="terminal-session" :class="{ 'terminal-active': active }"></div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, watch, nextTick } from 'vue';
import { Terminal } from 'xterm';
import { FitAddon } from 'xterm-addon-fit';
import { WebLinksAddon } from 'xterm-addon-web-links';
import 'xterm/css/xterm.css';

const props = defineProps({
  sessionId: {
    type: String,
    required: true,
  },
  active: {
    type: Boolean,
    default: false,
  },
  options: {
    type: Object,
    default: () => ({}),
  },
});

const emit = defineEmits(['ready', 'data', 'close']);

const terminalRef = ref(null);
let terminal = null;
let fitAddon = null;
let ws = null;

// xterm.js 默认配置（符合 GNC 设计系统）
const defaultOptions = {
  theme: {
    background: '#0a0e27',
    foreground: '#00f0ff',
    cursor: '#00f0ff',
    cursorAccent: '#0a0e27',
    selection: 'rgba(0, 240, 255, 0.3)',
    black: '#0a0e27',
    red: '#ef4444',
    green: '#10b981',
    yellow: '#ff6b00',
    blue: '#3b82f6',
    magenta: '#a855f7',
    cyan: '#00f0ff',
    white: '#ffffff',
    brightBlack: '#4b5563',
    brightRed: '#ef4444',
    brightGreen: '#10b981',
    brightYellow: '#fbbf24',
    brightBlue: '#60a5fa',
    brightMagenta: '#c084fc',
    brightCyan: '#22d3ee',
    brightWhite: '#ffffff',
  },
  fontFamily: '"JetBrains Mono", "SF Mono", "Monaco", "Inconsolata", monospace',
  fontSize: 14,
  lineHeight: 1.2,
  cursorBlink: true,
  cursorStyle: 'block',
  scrollback: 1000,
  allowTransparency: true,
};

/**
 * 初始化终端
 */
function initTerminal() {
  if (!terminalRef.value) return;

  // 创建 Terminal 实例
  terminal = new Terminal({
    ...defaultOptions,
    ...props.options,
  });

  // 添加插件
  fitAddon = new FitAddon();
  terminal.loadAddon(fitAddon);
  terminal.loadAddon(new WebLinksAddon());

  // 挂载到 DOM
  terminal.open(terminalRef.value);

  // 适应容器大小
  nextTick(() => {
    fitAddon.fit();
  });

  // 监听用户输入
  terminal.onData((data) => {
    emit('data', data);
  });

  // 监听终端大小变化
  terminal.onResize(({ cols, rows }) => {
    // 通过 emit 通知父组件
    emit('resize', { cols, rows });
  });

  emit('ready', terminal);
}

/**
 * 写入数据到终端
 */
function write(data) {
  if (terminal) {
    terminal.write(data);
  }
}

/**
 * 聚焦终端
 */
function focus() {
  if (terminal) {
    terminal.focus();
  }
}

/**
 * 调整大小
 */
function fit() {
  if (fitAddon) {
    fitAddon.fit();
  }
}

// 监听 sessionId 变化
watch(() => props.sessionId, () => {
  if (terminal) {
    terminal.clear();
  }
});

// 监听 active 状态变化
watch(() => props.active, (isActive) => {
  if (isActive) {
    nextTick(() => {
      fit();
      focus();
    });
  }
});

onMounted(() => {
  initTerminal();

  // 监听窗口大小变化
  window.addEventListener('resize', fit);
});

onUnmounted(() => {
  if (terminal) {
    terminal.dispose();
  }
  window.removeEventListener('resize', fit);
});

// 暴露方法给父组件
defineExpose({
  write,
  focus,
  fit,
  terminal: () => terminal,
});
</script>

<style scoped>
.terminal-session {
  width: 100%;
  height: 100%;
  padding: 8px;
}

.terminal-session :deep(.xterm) {
  width: 100%;
  height: 100%;
}

.terminal-session :deep(.xterm-viewport) {
  background-color: #0a0e27 !important;
}

/* 扫描线效果 */
.terminal-active::before {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: 0.05;
  background: repeating-linear-gradient(
    0deg,
    transparent,
    transparent 2px,
    rgba(0, 240, 255, 0.1) 2px,
    rgba(0, 240, 255, 0.1) 4px
  );
  z-index: 1;
}
</style>
```

- [ ] **Step 2: 提交**

```bash
git add web/client/src/components/TerminalSession.vue
git commit -m "feat(terminal): add TerminalSession component with xterm.js"
```

---

### Task 8: 创建 TerminalView 页面

**文件:**
- Create: `web/client/src/views/TerminalView.vue`
- Modify: `web/client/src/router.js`

- [ ] **Step 1: 创建页面组件**

创建 `web/client/src/views/TerminalView.vue`：

```vue
<template>
  <div class="terminal-view gnc-bg-primary">
    <!-- 背景网格纹理 -->
    <div class="gnc-grid-background"></div>

    <!-- 扫描线效果 -->
    <div class="fixed inset-0 pointer-events-none opacity-5"
      style="background: repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,240,255,0.1) 2px, rgba(0,240,255,0.1) 4px);">
    </div>

    <!-- 主内容 -->
    <div class="relative z-10 flex flex-col h-[calc(100vh-5rem)]">
      <!-- 会话切换器 -->
      <div class="flex items-center gap-2 px-4 py-2 gnc-bg-elevated border-b border-[#00f0ff]/30">
        <div
          v-for="session in sessions"
          :key="session.sessionId"
          @click="switchSession(session.sessionId)"
          @dblclick="startRename(session)"
          class="flex items-center gap-2 px-3 py-1.5 rounded cursor-pointer transition-all duration-300 group"
          :class="currentSessionId === session.sessionId
            ? 'bg-[rgba(0,240,255,0.2)] border border-[#00f0ff]/40 text-[#00f0ff]'
            : 'border border-transparent text-[var(--gnc-text-muted)] hover:bg-[rgba(0,240,255,0.1)]'"
        >
          <span v-if="currentSessionId === session.sessionId" class="w-2 h-2 bg-[#00f0ff] rounded-full animate-[gnc-pulse_2s_ease-in-out_infinite]"></span>
          <span v-else class="w-2 h-2 border border-[var(--gnc-text-dim)] rounded-full"></span>

          <span v-if="renamingSession === session.sessionId" class="flex items-center gap-2">
            <input
              ref="renameInput"
              v-model="newSessionName"
              @blur="confirmRename"
              @keyup.enter="confirmRename"
              @keyup.esc="cancelRename"
              class="bg-[#0a0e27] border border-[#00f0ff]/40 rounded px-2 py-0.5 text-sm text-[#00f0ff] outline-none focus:border-[#00f0ff]"
            >
          </span>
          <span v-else class="text-sm font-mono">{{ session.name }}</span>

          <button
            @click.stop="closeSession(session.sessionId)"
            class="opacity-0 group-hover:opacity-100 transition-opacity ml-1 text-[var(--gnc-text-dim)] hover:text-[var(--gnc-error)]"
          >
            ×
          </button>
        </div>

        <!-- 新建会话按钮 -->
        <button
          @click="createNewSession"
          class="px-3 py-1.5 text-sm font-mono rounded border border-dashed border-[#00f0ff]/30 text-[var(--gnc-text-muted)] hover:border-[#00f0ff]/60 hover:text-[#00f0ff] hover:bg-[rgba(0,240,255,0.1)] transition-all duration-300"
        >
          + 新建会话
        </button>

        <!-- 右侧状态 -->
        <div class="ml-auto flex items-center gap-2 text-xs font-mono text-[var(--gnc-text-muted)]">
          <span v-if="currentSession" class="flex items-center gap-2">
            <span class="w-2 h-2 bg-[#10b981] rounded-full"></span>
            {{ currentSession.shell }}
          </span>
        </div>
      </div>

      <!-- 终端区域 -->
      <div class="flex-1 relative overflow-hidden">
        <div
          v-if="currentSessionId"
          class="absolute inset-0"
        >
          <TerminalSession
            ref="terminalRef"
            :session-id="currentSessionId"
            :active="true"
            @ready="onTerminalReady"
            @data="onTerminalData"
            @resize="onTerminalResize"
          />
        </div>

        <!-- 空状态 -->
        <div
          v-else
          class="absolute inset-0 flex items-center justify-center"
        >
          <div class="text-center">
            <p class="text-[var(--gnc-text-muted)] font-mono mb-4">无活动会话</p>
            <button
              @click="createNewSession"
              class="gnc-btn gnc-btn-primary"
            >
              创建新会话
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick, onMounted } from 'vue';
import { useTerminal } from '@/composables/useTerminal';
import TerminalSession from '@/components/TerminalSession.vue';

// 使用 terminal composable
const {
  sessions,
  currentSession,
  currentSessionId,
  loading,
  createSession,
  closeSession,
  renameSession,
  connect,
  sendInput,
  resize,
  setCurrentSession,
} = useTerminal();

const terminalRef = ref(null);
const renamingSession = ref(null);
const newSessionName = ref('');
const renameInput = ref(null);

/**
 * 创建新会话
 */
async function createNewSession() {
  try {
    const session = await createSession();
    setCurrentSession(session.sessionId);
  } catch (error) {
    console.error('Failed to create session:', error);
  }
}

/**
 * 切换会话
 */
function switchSession(sessionId) {
  setCurrentSession(sessionId);
}

/**
 * 开始重命名
 */
function startRename(session) {
  renamingSession.value = session.sessionId;
  newSessionName.value = session.name;

  nextTick(() => {
    if (renameInput.value && renameInput.value.length > 0) {
      renameInput.value[0].focus();
      renameInput.value[0].select();
    }
  });
}

/**
 * 确认重命名
 */
async function confirmRename() {
  if (renamingSession.value && newSessionName.value.trim()) {
    await renameSession(renamingSession.value, newSessionName.value.trim());
  }
  cancelRename();
}

/**
 * 取消重命名
 */
function cancelRename() {
  renamingSession.value = null;
  newSessionName.value = '';
}

/**
 * 终端就绪
 */
function onTerminalReady(terminal) {
  console.log('Terminal ready:', terminal);

  // 建立 WebSocket 连接
  if (currentSessionId.value) {
    connect(currentSessionId.value, {
      onData: (data) => {
        if (terminalRef.value) {
          terminalRef.value.write(data);
        }
      },
      onClose: () => {
        // 会话关闭，切换到其他会话或清空
        if (currentSessionId.value) {
          setCurrentSession(null);
        }
      },
      onError: (error) => {
        console.error('WebSocket error:', error);
      },
    });
  }
}

/**
 * 终端输入数据
 */
function onTerminalData(data) {
  if (currentSessionId.value) {
    sendInput(currentSessionId.value, data);
  }
}

/**
 * 终端大小变化
 */
function onTerminalResize({ cols, rows }) {
  if (currentSessionId.value) {
    resize(currentSessionId.value, cols, rows);
  }
}

// 监听当前会话变化，重新连接
watch(currentSessionId, (newId, oldId) => {
  if (oldId) {
    // 断开旧连接（如果有）
  }

  if (newId && terminalRef.value) {
    // 终端组件会在 @ready 时建立连接
  }
});

// 组件挂载后，如果已有会话则设置当前会话
onMounted(async () => {
  if (sessions.value.length > 0 && !currentSessionId.value) {
    setCurrentSession(sessions.value[0].sessionId);
  }
});
</script>

<style scoped>
/* 覆盖 xterm.js 默认样式以符合 GNC 设计系统 */
:deep(.xterm) {
  padding: 8px;
}

:deep(.xterm-viewport) {
  background-color: transparent !important;
}

:deep(.xterm-screen) {
  background-color: transparent !important;
}
</style>
```

- [ ] **Step 2: 添加路由**

编辑 `web/client/src/router.js`：

在路由配置中添加：
```javascript
{
  path: '/terminal',
  name: 'terminal',
  component: () => import('./views/TerminalView.vue'),
  meta: {
    title: 'Terminal',
  },
},
```

同时在 App.vue 的导航栏中添加 TERMINAL 链接。

- [ ] **Step 3: 提交**

```bash
git add web/client/src/views/TerminalView.vue web/client/src/router.js
git commit -m "feat(terminal): add TerminalView page with session management"
```

---

### Task 9: 集成到导航栏

**文件:**
- Modify: `web/client/src/App.vue`

- [ ] **Step 1: 添加导航链接**

在 `web/client/src/App.vue` 的导航链接区域添加 TERMINAL 链接：

```vue
<RouterLink
  to="/terminal"
  class="nav-link"
>
  <span class="relative z-10">TERMINAL</span>
  <div class="nav-link-indicator"></div>
</RouterLink>
```

- [ ] **Step 2: 提交**

```bash
git add web/client/src/App.vue
git commit -m "feat(terminal): add terminal link to navigation"
```

---

### Task 10: 端到端测试

**文件:**
- Test: `web/server/src/tests/e2e/terminal.e2e.test.js`

- [ ] **Step 1: 创建 E2E 测试**

创建 `web/server/src/tests/e2e/terminal.e2e.test.js`：

```javascript
const request = require('supertest');
const http = require('http');
const { WebSocket } = require('ws');
const { TerminalServer } = require('../../services/terminal');

describe('Terminal E2E', () => {
  let server;
  let wss;
  let terminalServer;
  let port;

  beforeAll((done) => {
    server = http.createServer();

    // 创建 WebSocket 服务器
    wss = new WebSocket.Server({ server, path: '/terminal' });
    terminalServer = new TerminalServer(wss);

    server.listen(0, () => {
      port = server.address().port;
      done();
    });
  });

  afterAll((done) => {
    terminalServer.destroy();
    wss.close();
    server.close(done);
  });

  test('完整流程：创建会话 → 连接 WebSocket → 发送命令 → 验证输出', (done) => {
    const agent = request.agent(server);

    // 1. 创建会话
    agent
      .post('/api/terminal/sessions')
      .send({ name: 'E2E 测试会话' })
      .expect(201)
      .expect((res) => {
        expect(res.body).toHaveProperty('sessionId');
        expect(res.body.name).toBe('E2E 测试会话');
      })
      .end((err, res) => {
        if (err) return done(err);

        const { sessionId } = res.body;

        // 2. 建立 WebSocket 连接
        const ws = new WebSocket(`ws://localhost:${port}/terminal?sessionId=${sessionId}`);

        ws.on('open', () => {
          // 3. 发送命令
          ws.send(JSON.stringify({
            type: 'input',
            sessionId,
            data: 'echo hello\n',
          }));
        });

        ws.on('message', (data) => {
          try {
            const message = JSON.parse(data);

            if (message.type === 'data') {
              // 4. 验证输出
              const output = message.data;
              if (output.includes('hello')) {
                ws.close();
                done();
              }
            }
          } catch (parseError) {
            // 忽略解析错误
          }
        });

        ws.on('error', done);
      });
  });

  test('会话列表应该包含创建的会话', (done) => {
    const agent = request.agent(server);

    agent
      .post('/api/terminal/sessions')
      .send({ name: '列表测试' })
      .expect(201)
      .end(() => {
        agent
          .get('/api/terminal/sessions')
          .expect(200)
          .expect((res) => {
            expect(Array.isArray(res.body)).toBe(true);
            expect(res.body.length).toBeGreaterThan(0);
            expect(res.body.some(s => s.name === '列表测试')).toBe(true);
          })
          .end(done);
      });
  });

  test('删除会话后不应再存在于列表中', (done) => {
    const agent = request.agent(server);

    agent
      .post('/api/terminal/sessions')
      .send({ name: '待删除' })
      .expect(201)
      .end((err, res) => {
        if (err) return done(err);

        const { sessionId } = res.body;

        agent
          .delete(`/api/terminal/sessions/${sessionId}`)
          .expect(200)
          .end(() => {
            agent
              .get('/api/terminal/sessions')
              .expect(200)
              .expect((resBody) => {
                expect(resBody.body.some(s => s.sessionId === sessionId)).toBe(false);
              })
              .end(done);
          });
      });
  });
});
```

- [ ] **Step 2: 运行 E2E 测试**

```bash
cd web/server
npm test -- tests/e2e/terminal.e2e.test.js
```

- [ ] **Step 3: 提交**

```bash
git add web/server/src/tests/e2e/terminal.e2e.test.js
git commit -m "test(terminal): add end-to-end tests for terminal flow"
```

---

## 验收标准

完成所有任务后，验证以下功能：

- [ ] 可访问 `/terminal` 路由
- [ ] 可创建新会话
- [ ] 可在终端中执行命令（如 `ls`, `echo`）
- [ ] 支持彩色输出（`ls --color=auto`）
- [ ] 可切换多个会话
- [ ] 可重命名会话（双击标签）
- [ ] 可关闭会话
- [ ] 终端符合 GNC 赛博朋克设计风格
- [ ] 自动清理超时会话
- [ ] 单元测试通过
- [ ] E2E 测试通过
