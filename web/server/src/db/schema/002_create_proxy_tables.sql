-- 代理服务器相关表 Schema (MySQL)

-- 请求缓存表
CREATE TABLE IF NOT EXISTS proxy_cache (
  id INT PRIMARY KEY AUTO_INCREMENT,
  cache_key VARCHAR(255) UNIQUE NOT NULL,
  method VARCHAR(10) NOT NULL,
  url VARCHAR(2000) NOT NULL,
  response_body TEXT NOT NULL,
  headers TEXT NOT NULL,
  status_code INT NOT NULL,
  content_type VARCHAR(100),
  created_at TIMESTAMP NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  hit_count INT DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 限流状态表
CREATE TABLE IF NOT EXISTS proxy_rate_limit (
  id INT PRIMARY KEY AUTO_INCREMENT,
  client_key VARCHAR(255) NOT NULL,
  window_start TIMESTAMP NOT NULL,
  request_count INT NOT NULL,
  UNIQUE KEY unique_client_window (client_key, window_start)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 队列任务表（持久化）
CREATE TABLE IF NOT EXISTS proxy_queue_tasks (
  id INT PRIMARY KEY AUTO_INCREMENT,
  task_type VARCHAR(50) NOT NULL,
  payload TEXT NOT NULL,
  status VARCHAR(20) DEFAULT 'pending',
  created_at TIMESTAMP NOT NULL,
  started_at TIMESTAMP NULL,
  completed_at TIMESTAMP NULL,
  error_message TEXT,
  retry_count INT DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 请求日志表
CREATE TABLE IF NOT EXISTS proxy_logs (
  id INT PRIMARY KEY AUTO_INCREMENT,
  timestamp TIMESTAMP NOT NULL,
  session_id VARCHAR(100),
  method VARCHAR(10) NOT NULL,
  url VARCHAR(2000) NOT NULL,
  status_code INT,
  response_time_ms INT,
  cached TINYINT(1) DEFAULT 0,
  retry_count INT DEFAULT 0,
  error TEXT,
  request_size INT,
  response_size INT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
