#!/usr/bin/env node
/**
 * 调试脚本：查看数据库中的配置
 */
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { readFileSync } from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function debugConfigs() {
  try {
    // 使用绝对路径动态导入
    const mysqlPath = 'file:///' + join(__dirname, '../web/server/src/db/mysql.js').replace(/\\/g, '/');
    const { getPool } = await import(mysqlPath);

    const pool = await getPool();
    console.log('=== 数据库连接成功 ===\n');

    // 查看所有配置
    const [configs] = await pool.execute('SELECT * FROM configs');
    console.log(`找到 ${configs.length} 个配置:`);

    if (configs.length === 0) {
      console.log('  (无配置)');
    } else {
      configs.forEach((cfg, i) => {
        console.log(`\n${i + 1}. ${cfg.display_name || cfg.name}`);
        console.log(`   名称: ${cfg.name}`);
        console.log(`   网站: ${cfg.website || '未设置'}`);
        console.log(`   默认模型: ${cfg.default_model || '未设置'}`);
        console.log(`   创建时间: ${cfg.created_at}`);
      });
    }

    // 查看默认设置
    console.log('\n=== 默认配置 ===');
    try {
      const [defaults] = await pool.execute(`
        SELECT c.* FROM configs c
        INNER JOIN default_config d ON c.name = d.config_name
      `);
      if (defaults.length > 0) {
        console.log('默认配置:', defaults[0].display_name || defaults[0].name);
      } else {
        console.log('未设置默认配置');
      }
    } catch (e) {
      console.log('查询默认配置失败:', e.message);
    }

    await pool.end();
  } catch (error) {
    console.error('数据库错误:', error.message);
    console.error('\n可能的原因:');
    console.error('1. MySQL 服务未启动');
    console.error('2. 数据库配置不正确');
    console.error('3. 数据库表未创建');
    console.error('\n建议运行: gnc system migrate');
  }
}

debugConfigs();
