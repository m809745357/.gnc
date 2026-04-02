-- 额外索引 (MySQL)

-- configs 表索引
CREATE INDEX idx_configs_name ON configs(name);
CREATE INDEX idx_configs_updated ON configs(updated_at DESC);

-- workspaces 表索引
CREATE INDEX idx_workspaces_path ON workspaces(path);
CREATE INDEX idx_workspaces_active ON workspaces(is_active);

-- proxy_cache 表索引
CREATE INDEX idx_proxy_cache_key ON proxy_cache(cache_key);
CREATE INDEX idx_proxy_cache_expires ON proxy_cache(expires_at);

-- proxy_rate_limit 表索引
CREATE INDEX idx_proxy_rate_limit_key ON proxy_rate_limit(client_key);

-- proxy_queue_tasks 表索引
CREATE INDEX idx_proxy_queue_status ON proxy_queue_tasks(status);
CREATE INDEX idx_proxy_queue_created ON proxy_queue_tasks(created_at);

-- proxy_logs 表索引
CREATE INDEX idx_proxy_logs_timestamp ON proxy_logs(timestamp);
CREATE INDEX idx_proxy_logs_session ON proxy_logs(session_id);
CREATE INDEX idx_proxy_logs_status_code ON proxy_logs(status_code);
CREATE INDEX idx_proxy_logs_cached ON proxy_logs(cached);
CREATE INDEX idx_proxy_logs_error ON proxy_logs(error(255));
