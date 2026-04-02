#!/usr/bin/env node
// GNC Protocol Handler
const url = process.argv[2]; // gnc://...

// 提取协议参数并启动 GNC Web 管理后台
const { spawn } = require('child_process');

// 启动 gnc web 命令
const gnc = spawn('gnc', ['web'], {
  stdio: 'inherit'
});

gnc.on('error', (err) => {
  console.error('Failed to launch GNC:', err.message);
  process.exit(1);
});
