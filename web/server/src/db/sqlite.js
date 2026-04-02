const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');

const DIALOGUE_STATS_VERSION = 1;

// 获取 GNC 数据目录
const getDataDir = () => {
  const homeDir = process.env.HOME || process.env.USERPROFILE;
  const dataDir = path.join(homeDir, '.gnc', 'data');

  // 确保目录存在
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  return dataDir;
};

// 获取日志目录
const getLogsDir = () => {
  const homeDir = process.env.HOME || process.env.USERPROFILE;
  const logsDir = path.join(homeDir, '.gnc', 'logs');

  // 确保目录存在
  if (!fs.existsSync(logsDir)) {
    fs.mkdirSync(logsDir, { recursive: true });
  }

  return logsDir;
};

let db = null;
let SQL = null;

/**
 * 初始化数据库
 * @param {string} customPath - 自定义数据库路径（用于测试）
 * @returns {object} 数据库实例
 */
async function initDB(customPath = null) {
  if (db) {
    return db;
  }

  SQL = await initSqlJs();
  const dbPath = customPath || path.join(getDataDir(), 'stats.db');

  // 检查数据库文件是否存在
  if (fs.existsSync(dbPath)) {
    const buffer = fs.readFileSync(dbPath);
    db = new SQL.Database(buffer);
  } else {
    db = new SQL.Database();

    // Token 使用记录表
    db.run(`CREATE TABLE token_usage (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
      workspace_id TEXT NOT NULL,
      config_name TEXT NOT NULL,
      model_name TEXT NOT NULL,
      session_id TEXT,
      input_tokens INTEGER DEFAULT 0,
      output_tokens INTEGER DEFAULT 0,
      total_tokens INTEGER DEFAULT 0,
      estimated_cost REAL,
      event_type TEXT NOT NULL
    )`);

    // 索引
    try {
      db.run('CREATE INDEX idx_timestamp ON token_usage(timestamp)');
    } catch (e) { console.log('Index exists or error:', e.message); }
    try {
      db.run('CREATE INDEX idx_workspace ON token_usage(workspace_id)');
    } catch (e) { console.log('Index exists or error:', e.message); }
    try {
      db.run('CREATE INDEX idx_config ON token_usage(config_name)');
    } catch (e) { console.log('Index exists or error:', e.message); }
    try {
      db.run('CREATE INDEX idx_session ON token_usage(session_id)');
    } catch (e) { console.log('Index exists or error:', e.message); }

    // 每日汇总表
    db.run(`CREATE TABLE daily_stats (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      config_name TEXT NOT NULL,
      input_tokens INTEGER DEFAULT 0,
      output_tokens INTEGER DEFAULT 0,
      total_tokens INTEGER DEFAULT 0,
      estimated_cost REAL DEFAULT 0,
      sessions_count INTEGER DEFAULT 0,
      UNIQUE(date, config_name)
    )`);

    // 预算设置表
    db.run(`CREATE TABLE budget_settings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      config_name TEXT NOT NULL UNIQUE,
      period TEXT NOT NULL,
      token_limit INTEGER,
      cost_limit REAL,
      alert_threshold REAL DEFAULT 0.8,
      is_enabled INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // 初始化后保存一次
    saveDB(customPath);
  }

  // 初始化后保存一次
  saveDB(customPath);

  // 确保 db_version 表存在
  try {
    db.run(`CREATE TABLE IF NOT EXISTS db_version (
      key TEXT PRIMARY KEY,
      version INTEGER
    )`);
  } catch (e) { /* ignore */ }

  // 检查对话统计表版本
  const versionResult = await query(
    "SELECT version FROM db_version WHERE key = 'dialogue_stats'"
  );

  const currentVersion = versionResult.length > 0 ? versionResult[0].version : 0;

  if (currentVersion < DIALOGUE_STATS_VERSION) {
    await createDialogueStatsTables();
    await run(
      "INSERT OR REPLACE INTO db_version (key, version) VALUES (?, ?)",
      ['dialogue_stats', DIALOGUE_STATS_VERSION]
    );
  }

  return db;
}

/**
 * 获取数据库实例
 * @returns {object} 数据库实例
 */
async function getDB() {
  if (!db) {
    return await initDB();
  }
  return db;
}

/**
 * 保存数据库到文件
 * @param {string} customPath - 自定义路径
 */
function saveDB(customPath = null) {
  if (!db) return;

  const dbPath = customPath || path.join(getDataDir(), 'stats.db');
  const data = db.export();
  const buffer = Buffer.from(data);
  fs.writeFileSync(dbPath, buffer);
}

/**
 * 关闭数据库
 */
function closeDB() {
  if (db) {
    saveDB();
    db.close();
    db = null;
    SQL = null;
  }
}

/**
 * 获取日志文件路径
 * @param {string} logType - 日志类型 'errors' | 'audit'
 * @returns {string} 日志文件路径
 */
function getLogFilePath(logType) {
  return path.join(getLogsDir(), `stats-${logType}.log`);
}

/**
 * 记录日志
 * @param {string} level - 日志级别 'ERROR' | 'WARN' | 'INFO'
 * @param {string} message - 日志消息
 * @param {object} data - 附加数据
 */
function log(level, message, data = {}) {
  const timestamp = new Date().toISOString();
  const logLine = `[${timestamp}] [${level}] ${message} ${JSON.stringify(data)}\n`;
  const logPath = getLogFilePath(level === 'ERROR' ? 'errors' : 'audit');

  fs.appendFileSync(logPath, logLine, 'utf8');
}

/**
 * 执行查询（带参数绑定）
 * @param {string} sql - SQL 语句
 * @param {array} params - 参数数组
 * @returns {array} 查询结果
 */
async function query(sql, params = []) {
  const database = await getDB();
  const stmt = database.prepare(sql);

  // 如果有参数，先绑定
  if (params && params.length > 0) {
    stmt.bind(params);
  }

  const results = [];
  while (stmt.step()) {
    const row = stmt.getAsObject();
    results.push(row);
  }
  stmt.free();
  return results;
}

/**
 * 执行 SQL 语句（INSERT/UPDATE/DELETE）
 * @param {string} sql - SQL 语句
 * @param {array} params - 参数数组
 * @returns {object} 执行结果 { changes, lastInsertRowid }
 */
async function run(sql, params = []) {
  const database = await getDB();
  // sql.js 的 run 方法直接返回结果对象
  const result = database.run(sql, params);
  // 保存更改
  saveDB();
  return result;
}

/**
 * 执行原生 SQL（复杂查询）
 * @param {string} sql - SQL 语句
 * @returns {array} 查询结果
 */
async function exec(sql) {
  const database = await getDB();
  try {
    database.run(sql);
    saveDB();
    return [];
  } catch {
    // 如果是 SELECT，使用 queryAll
    return await queryAll(sql);
  }
}

/**
 * 查询所有行
 * @param {string} sql - SQL 语句
 * @param {array} params - 参数数组
 * @returns {array} 查询结果
 */
async function queryAll(sql, params = []) {
  const database = await getDB();
  const stmt = database.prepare(sql);

  // 如果有参数，先绑定
  if (params && params.length > 0) {
    stmt.bind(params);
  }

  const results = [];
  while (stmt.step()) {
    const row = stmt.getAsObject();
    results.push(row);
  }
  stmt.free();
  return results;
}

/**
 * 插入 Token 使用记录
 * @param {object} data - Token 数据
 * @returns {object} 执行结果
 */
async function insertTokenUsage(data) {
  const sql = `
    INSERT INTO token_usage (
      workspace_id, config_name, model_name, session_id,
      input_tokens, output_tokens, total_tokens, estimated_cost, event_type
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  const params = [
    data.workspace_id || 'unknown',
    data.config_name || 'default',
    data.model_name || 'unknown',
    data.session_id || null,
    data.input_tokens || 0,
    data.output_tokens || 0,
    data.total_tokens || (data.input_tokens || 0) + (data.output_tokens || 0),
    data.estimated_cost || 0,
    data.event_type || 'response'
  ];

  return await run(sql, params);
}

/**
 * 创建对话统计表
 */
async function createDialogueStatsTables() {
  // 对话记录表
  await run(`CREATE TABLE IF NOT EXISTS dialogues (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    content TEXT NOT NULL,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    workspace TEXT,
    workspace_id TEXT,
    session_id TEXT,
    config_name TEXT
  )`);

  // 词语频率表
  await run(`CREATE TABLE IF NOT EXISTS word_frequency (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    word TEXT NOT NULL UNIQUE,
    frequency INTEGER DEFAULT 1,
    last_seen DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // 关键词表
  await run(`CREATE TABLE IF NOT EXISTS keywords (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    keyword TEXT NOT NULL,
    weight REAL,
    dialogue_id INTEGER,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (dialogue_id) REFERENCES dialogues(id)
  )`);

  // 指令统计表
  await run(`CREATE TABLE IF NOT EXISTS commands (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    command TEXT NOT NULL,
    args TEXT,
    frequency INTEGER DEFAULT 1,
    last_used DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // 创建索引
  try {
    await run('CREATE INDEX IF NOT EXISTS idx_dialogues_timestamp ON dialogues(timestamp)');
  } catch (e) { /* ignore */ }
  try {
    await run('CREATE INDEX IF NOT EXISTS idx_dialogues_session ON dialogues(session_id)');
  } catch (e) { /* ignore */ }
}

module.exports = {
  initDB,
  getDB,
  saveDB,
  closeDB,
  getLogFilePath,
  log,
  getDataDir,
  getLogsDir,
  query,
  run,
  exec,
  queryAll,
  insertTokenUsage,
  createDialogueStatsTables
};