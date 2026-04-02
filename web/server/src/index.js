const express = require('express');
const path = require('path');
const cors = require('cors');
const errorHandler = require('./middleware/errorHandler');
const { initWebSocket } = require('./utils/websocket');
const { initDB } = require('./db/mysql');

const app = express();
const PORT = process.env.PORT || 3001;

// 中间件
app.use(express.json({ limit: '10mb' }));

// 开发模式 CORS
if (process.env.NODE_ENV === 'development') {
  app.use(cors({ origin: 'http://localhost:5173' }));
}

// API 路由（必须在静态文件之前）
app.use('/api', require('./routes/config'));
app.use('/api', require('./routes/workspace'));
app.use('/api', require('./routes/notification'));
app.use('/api', require('./routes/stats'));
app.use('/api', require('./routes/budget'));
app.use('/api', require('./routes/proxy'));
app.use('/api/dialogue', require('./routes/dialogueStats'));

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

    const server = app.listen(PORT, '127.0.0.1', () => {
      console.log(`GNC Web 管理后台已启动: http://localhost:${PORT}`);
    });

    // 初始化 WebSocket
    initWebSocket(server);
  })();
}

module.exports = app;
