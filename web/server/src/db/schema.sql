-- Token 使用记录表
CREATE TABLE IF NOT EXISTS token_usage (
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
);

-- 索引
CREATE INDEX IF NOT EXISTS idx_timestamp ON token_usage(timestamp);
CREATE INDEX IF NOT EXISTS idx_workspace ON token_usage(workspace_id);
CREATE INDEX IF NOT EXISTS idx_config ON token_usage(config_name);
CREATE INDEX IF NOT EXISTS idx_session ON token_usage(session_id);

-- 每日汇总表
CREATE TABLE IF NOT EXISTS daily_stats (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    config_name TEXT NOT NULL,
    input_tokens INTEGER DEFAULT 0,
    output_tokens INTEGER DEFAULT 0,
    total_tokens INTEGER DEFAULT 0,
    estimated_cost REAL DEFAULT 0,
    sessions_count INTEGER DEFAULT 0,
    PRIMARY KEY (date, config_name)
);

-- 预算设置表
CREATE TABLE IF NOT EXISTS budget_settings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    config_name TEXT NOT NULL UNIQUE,
    period TEXT NOT NULL,
    token_limit INTEGER,
    cost_limit REAL,
    alert_threshold REAL DEFAULT 0.8,
    is_enabled INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);