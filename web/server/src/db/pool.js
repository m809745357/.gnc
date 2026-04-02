const mysql = require('mysql2/promise');
const dbConfig = require('../config/database');

let pool = null;

/**
 * 获取连接池实例
 * @returns {Pool} MySQL 连接池
 */
function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      host: dbConfig.host,
      port: dbConfig.port,
      user: dbConfig.user,
      password: dbConfig.password,
      database: dbConfig.database,
      waitForConnections: dbConfig.pool.waitForConnections,
      connectionLimit: dbConfig.pool.connectionLimit,
      queueLimit: dbConfig.pool.queueLimit,
      enableKeepAlive: dbConfig.pool.enableKeepAlive,
      keepAliveInitialDelay: dbConfig.pool.keepAliveInitialDelay
    });
  }
  return pool;
}

/**
 * 关闭连接池
 */
async function closePool() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

/**
 * 获取连接池状态
 * @returns {object} 连接池状态
 */
function getPoolStatus() {
  if (!pool) {
    return { connected: false };
  }
  return {
    connected: true,
    totalConnections: pool.pool._allConnections.length,
    freeConnections: pool.pool._freeConnections.length,
    queueLength: pool.pool._connectionQueue.length
  };
}

module.exports = {
  getPool,
  closePool,
  getPoolStatus
};
