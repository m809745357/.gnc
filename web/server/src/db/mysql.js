const { getPool } = require('./pool');
const fs = require('fs');
const path = require('path');

/**
 * 执行查询并返回多行
 * @param {string} sql - SQL 语句
 * @param {array} params - 参数数组
 * @returns {array} 查询结果
 */
async function query(sql, params = []) {
  const pool = getPool();
  const [rows] = await pool.promise().query(sql, params);
  return rows;
}

/**
 * 执行查询并返回单行
 * @param {string} sql - SQL 语句
 * @param {array} params - 参数数组
 * @returns {object|null} 单行结果或 null
 */
async function queryOne(sql, params = []) {
  const rows = await query(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

/**
 * 插入数据并返回插入 ID
 * @param {string} table - 表名
 * @param {object} data - 数据对象
 * @returns {number} 插入 ID
 */
async function insert(table, data) {
  const keys = Object.keys(data);
  const values = Object.values(data);
  const placeholders = keys.map(() => '?').join(', ');

  const sql = `INSERT INTO ${table} (${keys.join(', ')}) VALUES (${placeholders})`;
  const pool = getPool();
  const [result] = await pool.promise().query(sql, values);
  return result.insertId;
}

/**
 * 更新数据
 * @param {string} table - 表名
 * @param {object} data - 要更新的数据
 * @param {object} where - WHERE 条件
 * @returns {number} 影响行数
 */
async function update(table, data, where) {
  const setClause = Object.keys(data).map(key => `${key} = ?`).join(', ');
  const whereClause = Object.keys(where).map(key => `${key} = ?`).join(' AND ');
  const values = [...Object.values(data), ...Object.values(where)];

  const sql = `UPDATE ${table} SET ${setClause} WHERE ${whereClause}`;
  const pool = getPool();
  const [result] = await pool.promise().query(sql, values);
  return result.affectedRows;
}

/**
 * 删除数据
 * @param {string} table - 表名
 * @param {object} where - WHERE 条件
 * @returns {number} 影响行数
 */
async function deleteFrom(table, where) {
  const whereClause = Object.keys(where).map(key => `${key} = ?`).join(' AND ');
  const values = Object.values(where);

  const sql = `DELETE FROM ${table} WHERE ${whereClause}`;
  const pool = getPool();
  const [result] = await pool.promise().query(sql, values);
  return result.affectedRows;
}

/**
 * 执行任意 SQL
 * @param {string} sql - SQL 语句
 * @param {array} params - 参数数组
 * @returns {object} 执行结果
 */
async function execute(sql, params = []) {
  const pool = getPool();
  const [result] = await pool.promise().query(sql, params);
  return result;
}

/**
 * 事务执行
 * @param {function} callback - 事务回调函数
 * @returns {any} 回调函数返回值
 */
async function transaction(callback) {
  const pool = getPool();
  const conn = await pool.promise().getConnection();

  try {
    await conn.beginTransaction();
    const result = await callback(conn);
    await conn.commit();
    return result;
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}

/**
 * 获取数据库信息
 * @returns {object} 数据库信息
 */
async function getInfo() {
  const pool = getPool();
  const [rows] = await pool.promise().query('SELECT VERSION() as version');
  return {
    version: rows[0].version,
    pool: {
      totalConnections: pool.pool._allConnections.length,
      freeConnections: pool.pool._freeConnections.length,
      queueLength: pool.pool._connectionQueue.length
    }
  };
}

/**
 * 初始化数据库（创建表）
 */
async function initDB() {
  const pool = getPool();
  const schemaDir = path.join(__dirname, 'schema');
  const schemaFiles = fs.readdirSync(schemaDir).sort();

  for (const file of schemaFiles) {
    const filePath = path.join(schemaDir, file);
    const sql = fs.readFileSync(filePath, 'utf8');

    // 分割多个语句（简单实现，假设语句以分号分隔）
    const statements = sql.split(';').filter(s => s.trim());

    for (const statement of statements) {
      try {
        await pool.promise().query(statement);
      } catch (e) {
        // 忽略 "already exists" 错误
        if (!e.message.includes('already exists')) {
          console.error(`Error executing statement from ${file}:`, e.message);
        }
      }
    }
    console.log(`Executed ${file}`);
  }

  console.log('MySQL database initialized');
}

module.exports = {
  query,
  queryOne,
  insert,
  update,
  delete: deleteFrom,
  execute,
  transaction,
  getInfo,
  initDB,
  closePool: require('./pool').closePool
};
