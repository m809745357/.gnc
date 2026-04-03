const express = require('express');
const path = require('path');
const cors = require('cors');
const errorHandler = require('./middleware/errorHandler');
const { initWebSocket } = require('./utils/websocket');
const { initDB } = require('./db/mysql');
const { TerminalServer } = require('./services/terminal');
const { createTerminalRoutes } = require('./routes/terminal');
const { WebSocketServer } = require('ws');
const fs = require('fs');
const os = require('os');

const app = express();
const PORT = process.env.PORT || 3001;

// PID 文件路径
const pidDir = path.join(os.homedir(), '.gnc', 'pids');
const pidFile = path.join(pidDir, `web-server-${PORT}.pid`);

// 清理 PID 文件
function cleanupPidFile() {
  try {
    if (fs.existsSync(pidFile)) {
      fs.unlinkSync(pidFile);
      console.log('PID 文件已清理');
    }
  } catch (err) {
    console.error('清理 PID 文件失败:', err.message);
  }
}

// 注册信号处理器
['SIGINT', 'SIGTERM', 'exit'].forEach(signal => {
  process.on(signal, () => {
    console.log(`\n收到 ${signal} 信号，正在关闭服务器...`);
    cleanupPidFile();
    process.exit(0);
  });
});

// 中间件
app.use(express.json({ limit: '10mb' }));

// 开发模式 CORS
if (process.env.NODE_ENV === 'development') {
  app.use(cors({ origin: 'http://localhost:5173' }));
}

// 全局变量存储 terminalServer
global.terminalServer = null;

// API 路由（必须在静态文件之前）
app.use('/api', require('./routes/config'));
app.use('/api', require('./routes/workspace'));
app.use('/api', require('./routes/notification'));
app.use('/api', require('./routes/stats'));
app.use('/api', require('./routes/budget'));
app.use('/api', require('./routes/proxy'));
app.use('/api/dialogue', require('./routes/dialogueStats'));

// 终端路由 - 使用中间件来处理
app.use('/api/terminal', (req, res, next) => {
  if (global.terminalServer) {
    // 如果 terminalServer 已就绪，使用路由
    return createTerminalRoutes(global.terminalServer)(req, res, next);
  } else {
    // 如果未就绪，返回 503
    res.status(503).json({
      error: 'Terminal service initializing',
      message: 'Please try again in a moment'
    });
  }
});

// 静态文件托管（构建后的前端）
const clientDistPath = path.join(__dirname, '../../client/dist');
app.use(express.static(clientDistPath));

// SPA 路由支持
app.get('*', (req, res) => {
  res.sendFile(path.join(clientDistPath, 'index.html'));
});

// 错误处理
app.use(errorHandler);

// 仅在非测试环境下启动服务器
if (process.env.NODE_ENV !== 'test') {
  (async () => {
    // 初始化数据库
    await initDB();

    // 确保PID目录存在
    if (!fs.existsSync(pidDir)) {
      fs.mkdirSync(pidDir, { recursive: true });
    }

    // 写入 PID 文件
    fs.writeFileSync(pidFile, String(process.pid), 'utf-8');

    const server = app.listen(PORT, '127.0.0.1', () => {
      console.log(`GNC Web 管理后台已启动: http://localhost:${PORT}`);
    });

    // 初始化 WebSocket (原有)
    initWebSocket(server);

    // 创建终端 WebSocket 服务器
    const terminalWss = new WebSocketServer({
      server,
      path: '/terminal',
    });

    // 创建 TerminalServer 并存储到全局变量
    global.terminalServer = new TerminalServer(terminalWss);

    console.log('终端服务已启动');
  })();

  // 清理时也销毁终端会话
  const originalCleanup = cleanupPidFile;
  cleanupPidFile = function() {
    if (global.terminalServer) {
      global.terminalServer.destroy();
      global.terminalServer = null;
    }
    originalCleanup();
  };
}

module.exports = app;
