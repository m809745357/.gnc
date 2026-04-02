const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

/**
 * 读取 SQLite 数据库
 * @param {string} dbPath - 数据库路径
 * @returns {object} 数据对象
 */
async function readSQLite(dbPath) {
  if (!fs.existsSync(dbPath)) {
    throw new Error(`Database file not found: ${dbPath}`);
  }

  const SQL = await initSqlJs();
  const buffer = fs.readFileSync(dbPath);
  const db = new SQL.Database(buffer);

  const data = {};

  // 读取所有表
  const tables = [
    'configs', 'default_config', 'workspaces',
    'proxy_cache', 'proxy_rate_limit', 'proxy_queue_tasks', 'proxy_logs',
    'token_usage', 'daily_stats', 'budget_settings',
    'dialogues', 'word_frequency', 'keywords', 'commands'
  ];

  for (const table of tables) {
    try {
      const stmt = db.exec(`SELECT * FROM ${table}`);
      if (stmt.length > 0) {
        const columns = stmt[0].columns;
        const values = stmt[0].values;
        data[table] = values.map(row => {
          const obj = {};
          columns.forEach((col, i) => {
            obj[col] = row[i];
          });
          return obj;
        });
      } else {
        data[table] = [];
      }
    } catch (e) {
      // 表可能不存在
      data[table] = [];
    }
  }

  db.close();

  return data;
}

module.exports = { readSQLite };
