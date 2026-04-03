#!/usr/bin/env node
/**
 * GNC 协议测试脚本
 * 在终端模拟调用 gnc:// 协议
 */

import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 测试用的 gnc:// 协议 URL
const testUrl = 'gnc://claude?config=default&dir=D:\\GenericNodeConsole&shell=powershell';

console.log('='.repeat(60));
console.log('GNC 协议测试');
console.log('='.repeat(60));
console.log('');
console.log('测试 URL:', testUrl);
console.log('');

// 获取 handler 脚本路径
const handlerPath = path.join(process.env.USERPROFILE, '.gnc', 'scripts', 'protocol-handler.js');

console.log('Handler 路径:', handlerPath);
console.log('');

// 检查 handler 是否存在
import { existsSync } from 'fs';
if (!existsSync(handlerPath)) {
  console.error('❌ Handler 脚本不存在！');
  console.log('请先运行: gnc register');
  process.exit(1);
}

console.log('✓ Handler 脚本存在');
console.log('');
console.log('正在调用 handler...');
console.log('-'.repeat(60));

// 调用 handler 脚本
const handler = spawn('node', [handlerPath, testUrl], {
  stdio: 'inherit',
  cwd: __dirname
});

handler.on('error', (err) => {
  console.error('❌ 调用失败:', err.message);
  process.exit(1);
});

handler.on('exit', (code) => {
  console.log('-'.repeat(60));
  if (code === 0) {
    console.log('✓ 测试成功');
  } else {
    console.log(`⚠️  退出代码: ${code}`);
  }
});
