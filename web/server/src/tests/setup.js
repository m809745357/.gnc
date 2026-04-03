// Jest 测试环境配置
const { getPool } = require('../db/pool');

let testPool = null;

// 测试前设置测试数据库
beforeAll(async () => {
  // 创建测试专用的连接池
  const mysql = require('mysql2/promise');
  const dotenv = require('dotenv');

  // 尝试加载测试环境变量
  dotenv.config({ path: '.env.test' });

  testPool = mysql.createPool({
    host: process.env.MYSQL_HOST || 'localhost',
    port: parseInt(process.env.MYSQL_PORT) || 3306,
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD || '',
    database: process.env.MYSQL_DATABASE || 'gnc_test',
    waitForConnections: true,
    connectionLimit: 5
  });

  // 创建测试数据库（如果不存在）
  await testPool.query(
    `CREATE DATABASE IF NOT EXISTS ${process.env.MYSQL_DATABASE || 'gnc_test'} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
  );
});

// 测试后清理
afterAll(async () => {
  if (testPool) {
    await testPool.end();
  }
});

// 每个测试前清空测试表
beforeEach(async () => {
  const tables = ['token_usage', 'daily_stats', 'budget_settings', 'configs', 'workspaces', 'dialogues', 'word_frequency', 'commands', 'keywords'];

  for (const table of tables) {
    try {
      await testPool.query(`DELETE FROM ${table}`);
    } catch (e) {
      // 表可能不存在，忽略
    }
  }
});

module.exports = { testPool };
