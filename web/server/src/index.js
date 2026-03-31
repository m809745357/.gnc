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
});