// cli/src/scripts/migrate-mysql.mjs
import { getPool } from '../services/mysql-pool.mjs';

const MIGRATIONS = [
  {
    name: 'fix_timestamp_columns',
    sql: `
      -- 删除代理相关表并重新创建（使用 BIGINT 时间戳）
      DROP TABLE IF EXISTS proxy_logs;
      DROP TABLE IF EXISTS proxy_queue_tasks;
      DROP TABLE IF EXISTS proxy_rate_limit;
      DROP TABLE IF EXISTS proxy_cache;

      -- 请求缓存表
      CREATE TABLE proxy_cache (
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
      CREATE TABLE proxy_rate_limit (
        id INT AUTO_INCREMENT PRIMARY KEY,
        client_key VARCHAR(255) NOT NULL,
        window_start BIGINT NOT NULL,
        request_count INT NOT NULL,
        UNIQUE KEY client_key_window_start (client_key, window_start),
        INDEX idx_proxy_rate_limit_key (client_key)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

      -- 队列任务表
      CREATE TABLE proxy_queue_tasks (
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
      CREATE TABLE proxy_logs (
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
    `
  }
];

export async function runMigrations() {
  const pool = getPool();

  console.log('[Migration] 开始数据库迁移...\n');

  for (const migration of MIGRATIONS) {
    try {
      console.log(`[Migration] 执行: ${migration.name}`);

      const statements = migration.sql.split(';').filter(s => s.trim());

      for (const statement of statements) {
        if (statement.trim()) {
          await pool.execute(statement);
        }
      }

      console.log(`[Migration] ✓ ${migration.name} 完成\n`);
    } catch (error) {
      console.error(`[Migration] ✗ ${migration.name} 失败:`, error.message);
      throw error;
    }
  }

  console.log('[Migration] 所有迁移完成！');
}
