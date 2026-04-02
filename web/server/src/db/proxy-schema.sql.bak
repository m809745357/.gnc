-- GNC Proxy Server Database Schema
-- Version: 1.0

-- 请求缓存表
CREATE TABLE IF NOT EXISTS proxy_cache (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cache_key TEXT UNIQUE NOT NULL,
  method TEXT NOT NULL,
  url TEXT NOT NULL,
  response_body TEXT NOT NULL,
  headers TEXT NOT NULL,
  status_code INTEGER NOT NULL,
  content_type TEXT,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  hit_count INTEGER DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_proxy_cache_key ON proxy_cache(cache_key);
CREATE INDEX IF NOT EXISTS idx_proxy_cache_expires ON proxy_cache(expires_at);

-- 限流状态表
CREATE TABLE IF NOT EXISTS proxy_rate_limit (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  client_key TEXT NOT NULL,
  window_start INTEGER NOT NULL,
  request_count INTEGER NOT NULL,
  UNIQUE(client_key, window_start)
);

CREATE INDEX IF NOT EXISTS idx_proxy_rate_limit_key ON proxy_rate_limit(client_key);

-- 队列任务表（持久化）
CREATE TABLE IF NOT EXISTS proxy_queue_tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  task_type TEXT NOT NULL,
  payload TEXT NOT NULL,
  status TEXT DEFAULT 'pending',
  created_at INTEGER NOT NULL,
  started_at INTEGER,
  completed_at INTEGER,
  error_message TEXT,
  retry_count INTEGER DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_proxy_queue_status ON proxy_queue_tasks(status);
CREATE INDEX IF NOT EXISTS idx_proxy_queue_created ON proxy_queue_tasks(created_at);

-- 请求日志表
CREATE TABLE IF NOT EXISTS proxy_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  timestamp INTEGER NOT NULL,
  session_id TEXT,
  method TEXT NOT NULL,
  url TEXT NOT NULL,
  status_code INTEGER,
  response_time_ms INTEGER,
  cached BOOLEAN DEFAULT 0,
  retry_count INTEGER DEFAULT 0,
  error TEXT,
  request_size INTEGER,
  response_size INTEGER
);

CREATE INDEX IF NOT EXISTS idx_proxy_logs_timestamp ON proxy_logs(timestamp);
CREATE INDEX IF NOT EXISTS idx_proxy_logs_session ON proxy_logs(session_id);
CREATE INDEX IF NOT EXISTS idx_proxy_logs_status_code ON proxy_logs(status_code);
CREATE INDEX IF NOT EXISTS idx_proxy_logs_cached ON proxy_logs(cached);
CREATE INDEX IF NOT EXISTS idx_proxy_logs_error ON proxy_logs(error) WHERE error IS NOT NULL;
