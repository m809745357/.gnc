const express = require('express');
const path = require('path');
const cors = require('cors');
const errorHandler = require('./middleware/errorHandler');
const { initDB } = require('./db/mysql');
const { TerminalServer } = require('./services/terminal');
const { createTerminalRoutes } = require('./routes/terminal');
const { WebSocketServer } = require('ws');
const fs = require('fs');
const os = require('os');
const net = require('net');

const app = express();
// 强制使用 3001 端口，忽略环境变量
const DEFAULT_PORT = 3001;

// PID 文件路径
// 检测端口是否可用
function isPortAvailable(port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once('error', () => resolve(false));
    server.once('listening', () => {
      server.close();
      resolve(true);
    });
    server.listen(port, '127.0.0.1');
  });
}

// 查找可用端口
async function findAvailablePort(startPort) {
  let port = startPort;
  const maxAttempts = 10;

  for (let i = 0; i < maxAttempts; i++) {
    if (await isPortAvailable(port)) {
      return port;
    }
    console.log(`[警告] 端口 ${port} 被占用，尝试下一个端口...`);
    port++;
  }

  throw new Error(`无法找到可用端口（尝试了 ${startPort} 到 ${port - 1}）`);
}

// 启动时动态分配端口
let PORT = DEFAULT_PORT;
const pidDir = path.join(os.homedir(), '.gnc', 'pids');

// 清理 PID 文件
let pidFilePath = null; // 运行时动态设置
function cleanupPidFile() {
  if (!pidFilePath) return;
  try {
    if (fs.existsSync(pidFilePath)) {
      fs.unlinkSync(pidFilePath);
      console.log('PID 文件已清理');
    }
  } catch (err) {
    console.error('清理 PID 文件失败:', err.message);
  }
}

// 注册信号处理器（只处理 SIGINT 和 SIGTERM，不处理 'exit'）
['SIGINT', 'SIGTERM'].forEach(signal => {
  process.on(signal, () => {
    console.log(`\n收到 ${signal} 信号，正在关闭服务器...`);
    cleanupPidFile();
    process.exit(0);
  });
});

// 添加全局错误处理器，防止进程意外退出
process.on('uncaughtException', (err) => {
  console.error('未捕获的异常:', err);
  console.error('堆栈:', err.stack);
  cleanupPidFile();
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('未处理的 Promise rejection:', reason);
  console.error('Promise:', promise);
  // 不退出进程，只记录错误
});

// 中间件
app.use(express.json({ limit: '10mb' }));

// 开发模式 CORS
if (process.env.NODE_ENV === 'development') {
  app.use(cors({
    origin: ['http://localhost:5173', 'http://localhost:5174', 'http://localhost:5175'],
    credentials: true
  }));
}

// API 路由（必须在静态文件之前）
app.use('/api', require('./routes/config'));
app.use('/api', require('./routes/workspace'));
app.use('/api', require('./routes/notification'));
app.use('/api', require('./routes/stats'));
app.use('/api', require('./routes/budget'));
app.use('/api', require('./routes/proxy'));
app.use('/api', require('./routes/dialogue'));
app.use('/api', require('./routes/prompt'));
app.use('/api', require('./routes/extensions'));

// 仅在非测试环境下启动服务器
if (process.env.NODE_ENV !== 'test') {
  let terminalServer = null;

  (async () => {
    console.log('[启动] 正在初始化数据库...');
    // 初始化数据库
    await initDB();

    // 查找可用端口
    console.log(`[启动] 检查端口 ${DEFAULT_PORT} 是否可用...`);
    PORT = await findAvailablePort(DEFAULT_PORT);

    // 设置 PID 文件路径
    pidFilePath = path.join(pidDir, `web-server-${PORT}.pid`);

    // 确保PID目录存在
    if (!fs.existsSync(pidDir)) {
      fs.mkdirSync(pidDir, { recursive: true });
    }

    // 写入 PID 文件
    fs.writeFileSync(pidFilePath, String(process.pid), 'utf-8');

    const server = app.listen(PORT, '0.0.0.0', () => {
      console.log(`GNC Web 管理后台已启动: http://localhost:${PORT}`);
    });

    // 创建 WebSocket 服务器（使用 noServer 模式）
    const notificationWss = new WebSocketServer({ noServer: true });
    const terminalWss = new WebSocketServer({ noServer: true });

    // 手动处理 HTTP 升级请求
    server.on('upgrade', (request, socket, head) => {
      const pathname = new URL(request.url, `http://${request.headers.host}`).pathname;

      if (pathname === '/ws/notify') {
        // 通知 WebSocket
        notificationWss.handleUpgrade(request, socket, head, (ws) => {
          notificationWss.emit('connection', ws, request);
        });
      } else if (pathname === '/ws/terminal') {
        // 终端 WebSocket
        terminalWss.handleUpgrade(request, socket, head, (ws) => {
          terminalWss.emit('connection', ws, request);
        });
      } else {
        // 未知路径，销毁套接字
        socket.destroy();
      }
    });

    // 设置通知 WebSocket 服务器
    notificationWss.on('connection', (ws) => {
      ws.isAlive = true;
      ws.on('pong', () => { ws.isAlive = true; });
      ws.on('close', () => {
        // 连接关闭时无需额外处理，心跳检测会自动清理
      });
      // 发送连接确认
      ws.send(JSON.stringify({ type: 'connected', message: 'WebSocket 连接成功' }));
    });

    // 心跳检测（30秒间隔）
    const heartbeatInterval = setInterval(() => {
      notificationWss.clients.forEach(ws => {
        if (!ws.isAlive) {
          return ws.terminate();
        }
        ws.isAlive = false;
        ws.ping();
      });
    }, 30000);

    // WebSocket 服务器错误处理
    terminalWss.on('error', (error) => {
      console.error('[WebSocket Server] 错误:', error);
    });

    // 创建 TerminalServer
    terminalServer = new TerminalServer(terminalWss);

    // 注册终端 REST API 路由
    app.use('/api/terminal', createTerminalRoutes(terminalServer));

    // WebSocket 测试端点
    app.get('/ws/terminal/test', (req, res) => {
      res.json({
        message: '终端 WebSocket 服务器运行中',
        path: '/ws/terminal',
        sessions: Array.from(terminalServer.sessions.keys())
      });
    });

    console.log('[启动] 终端服务已启动');
    console.log('[启动] 服务器初始化完成，等待请求...');
  })().catch((error) => {
    console.error('[启动] 服务器初始化失败:', error);
    console.error('堆栈:', error.stack);
    cleanupPidFile();
    process.exit(1);
  });

  // 清理时也销毁终端会话
  const originalCleanup = cleanupPidFile;
  cleanupPidFile = function() {
    if (terminalServer) {
      terminalServer.destroy();
    }
    originalCleanup();
  };
}

// 终端路由（将在服务器启动后注册）

// 静态文件托管（构建后的前端）
const clientDistPath = path.join(__dirname, '../../client/dist');

// 注意：不要用 app.get('*') 拦截所有请求，这会干扰 WebSocket
// SPA 路由支持（仅处理非 API、非 WebSocket 请求）
app.use((req, res, next) => {
  // 跳过 API 和 WebSocket 请求
  if (req.path.startsWith('/api') || req.path.startsWith('/ws/')) {
    return next();
  }
  // 对于其他请求，如果是 GET 请求且没有扩展名，返回 index.html
  if (req.method === 'GET' && !path.extname(req.path)) {
    res.sendFile(path.join(clientDistPath, 'index.html'));
  } else {
    next();
  }
});

app.use(express.static(clientDistPath));

// 错误处理
app.use(errorHandler);

module.exports = app;
