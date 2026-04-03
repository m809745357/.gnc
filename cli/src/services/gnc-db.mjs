// cli/src/services/gnc-db.mjs
import { getPool } from './mysql-pool.mjs';

// MySQL 版本的数据库 schema
const GNC_SCHEMA = `
-- 配置表
CREATE TABLE IF NOT EXISTS configs (
  id VARCHAR(255) NOT NULL PRIMARY KEY,
  name VARCHAR(255) NOT NULL UNIQUE,
  display_name VARCHAR(255) NOT NULL,
  website VARCHAR(500),
  auth_token TEXT NOT NULL,
  base_url TEXT NOT NULL,
  haiku_model VARCHAR(255),
  opus_model VARCHAR(255),
  sonnet_model VARCHAR(255),
  reasoning_model VARCHAR(255),
  default_model VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_configs_name (name),
  INDEX idx_configs_provider (id),
  INDEX idx_configs_updated (updated_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 默认配置表
CREATE TABLE IF NOT EXISTS default_config (
  id INT PRIMARY KEY,
  config_name VARCHAR(255) NOT NULL UNIQUE,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY fk_default_config_name (config_name) REFERENCES configs(name) ON DELETE SET NULL,
  CONSTRAINT chk_default_config_id CHECK (id = 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 工作区表
CREATE TABLE IF NOT EXISTS workspaces (
  id VARCHAR(255) NOT NULL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  path VARCHAR(500) NOT NULL UNIQUE,
  shell VARCHAR(100) NOT NULL DEFAULT 'powershell',
  description TEXT,
  config_name VARCHAR(255),
  is_active TINYINT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY fk_workspaces_config_name (config_name) REFERENCES configs(name) ON DELETE SET NULL,
  INDEX idx_workspaces_path (path),
  INDEX idx_workspaces_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- 代理服务器相关表
-- ============================================================

-- 请求缓存表
CREATE TABLE IF NOT EXISTS proxy_cache (
  id INT AUTO_INCREMENT PRIMARY KEY,
  cache_key VARCHAR(255) UNIQUE NOT NULL,
  method VARCHAR(10) NOT NULL,
  url TEXT NOT NULL,
  response_body TEXT NOT NULL,
  headers TEXT NOT NULL,
  status_code INT NOT NULL,
  content_type VARCHAR(255),
  created_at BIGINT NOT NULL,
  expires_at BIGINT NOT NULL,
  hit_count INT DEFAULT 0,
  INDEX idx_proxy_cache_key (cache_key),
  INDEX idx_proxy_cache_expires (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 限流状态表
CREATE TABLE IF NOT EXISTS proxy_rate_limit (
  id INT AUTO_INCREMENT PRIMARY KEY,
  client_key VARCHAR(255) NOT NULL,
  window_start BIGINT NOT NULL,
  request_count INT NOT NULL,
  UNIQUE KEY client_key_window_start (client_key, window_start),
  INDEX idx_proxy_rate_limit_key (client_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 队列任务表（持久化）
CREATE TABLE IF NOT EXISTS proxy_queue_tasks (
  id INT AUTO_INCREMENT PRIMARY KEY,
  task_type VARCHAR(100) NOT NULL,
  payload TEXT NOT NULL,
  status VARCHAR(50) DEFAULT 'pending',
  created_at BIGINT NOT NULL,
  started_at BIGINT,
  completed_at BIGINT,
  error_message TEXT,
  retry_count INT DEFAULT 0,
  INDEX idx_proxy_queue_status (status),
  INDEX idx_proxy_queue_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 请求日志表
CREATE TABLE IF NOT EXISTS proxy_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  timestamp BIGINT NOT NULL,
  session_id VARCHAR(255),
  method VARCHAR(10) NOT NULL,
  url TEXT NOT NULL,
  status_code INT,
  response_time_ms INT,
  cached TINYINT DEFAULT 0,
  retry_count INT DEFAULT 0,
  error_message TEXT,
  request_size INT,
  response_size INT,
  INDEX idx_proxy_logs_timestamp (timestamp),
  INDEX idx_proxy_logs_session (session_id),
  INDEX idx_proxy_logs_status_code (status_code),
  INDEX idx_proxy_logs_cached (cached),
  INDEX idx_proxy_logs_error (error_message(255))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Token 使用记录表
CREATE TABLE IF NOT EXISTS token_usage (
  id INT PRIMARY KEY AUTO_INCREMENT,
  timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  workspace_id VARCHAR(100) NOT NULL,
  config_name VARCHAR(100) NOT NULL,
  model_name VARCHAR(100) NOT NULL,
  session_id VARCHAR(100),
  input_tokens INT DEFAULT 0,
  output_tokens INT DEFAULT 0,
  total_tokens INT DEFAULT 0,
  estimated_cost DECIMAL(10, 6),
  event_type VARCHAR(50) NOT NULL,
  INDEX idx_token_timestamp (timestamp),
  INDEX idx_token_workspace (workspace_id),
  INDEX idx_token_config (config_name),
  INDEX idx_token_session (session_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
`;

export class GNCDB {
  constructor() {
    this.db = null;
    this.dbReady = this._init();
  }

  async _init() {
    const pool = getPool();
    this.db = pool;

    try {
      // 首先修复代理表的时间戳列类型（删除旧表重新创建）
      await this.fixProxyTables();

      // 执行 schema 创建所有表
      const statements = GNC_SCHEMA.split(';').filter(s => s.trim());

      for (const statement of statements) {
        if (statement.trim()) {
          try {
            await this.db.execute(statement);
          } catch (error) {
            // 忽略表已存在的错误
            if (!error.message.includes('already exists')) {
              console.warn('[GNCDB] Schema warning:', error.message);
            }
          }
        }
      }

      console.log('[GNCDB] Database initialized with MySQL');
    } catch (error) {
      console.error('[GNCDB] Failed to initialize database:', error);
      throw error;
    }
  }

  /**
   * 修复代理表的时间戳列类型（从 TIMESTAMP 改为 BIGINT）
   */
  async fixProxyTables() {
    const tablesToFix = ['proxy_cache', 'proxy_rate_limit', 'proxy_queue_tasks', 'proxy_logs'];

    for (const table of tablesToFix) {
      try {
        // 检查表是否存在
        const [rows] = await this.db.execute(
          `SELECT COLUMN_NAME, DATA_TYPE FROM INFORMATION_SCHEMA.COLUMNS
           WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = 'created_at'`,
          [table]
        );

        if (rows.length > 0) {
          const columnType = rows[0].DATA_TYPE;

          // 如果是 timestamp 类型，需要修复
          if (columnType === 'timestamp') {
            console.log(`[GNCDB] 修复表 ${table} 的时间戳列类型...`);
            await this.db.execute(`DROP TABLE IF EXISTS ${table}`);
            console.log(`[GNCDB] ✓ 表 ${table} 已删除，将重新创建`);
          }
        }
      } catch (error) {
        // 表不存在，忽略
      }
    }
  }

  async ready() {
    if (!this.db) {
      await this.dbReady;
    }
    return this;
  }

  async save() {
    // MySQL 自动保存，不需要手动保存
  }

  close() {
    // 连接池由外部管理
  }

  // 执行查询的辅助方法
  async execute(query, params = []) {
    const pool = getPool();
    const [results] = await pool.execute(query, params);
    return results;
  }

  // 获取原始连接池（用于兼容旧代码）
  get raw() {
    return this.db;
  }
}
