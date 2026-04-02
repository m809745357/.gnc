-- Token 统计相关表 Schema (MySQL)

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
  INDEX idx_timestamp (timestamp),
  INDEX idx_workspace (workspace_id),
  INDEX idx_config (config_name),
  INDEX idx_session (session_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 每日汇总表
CREATE TABLE IF NOT EXISTS daily_stats (
  id INT PRIMARY KEY AUTO_INCREMENT,
  date DATE NOT NULL,
  config_name VARCHAR(100) NOT NULL,
  input_tokens INT DEFAULT 0,
  output_tokens INT DEFAULT 0,
  total_tokens INT DEFAULT 0,
  estimated_cost DECIMAL(10, 6) DEFAULT 0,
  sessions_count INT DEFAULT 0,
  UNIQUE KEY unique_date_config (date, config_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 预算设置表
CREATE TABLE IF NOT EXISTS budget_settings (
  id INT PRIMARY KEY AUTO_INCREMENT,
  config_name VARCHAR(100) NOT NULL UNIQUE,
  period VARCHAR(20) NOT NULL,
  token_limit INT,
  cost_limit DECIMAL(10, 6),
  alert_threshold DECIMAL(3, 2) DEFAULT 0.80,
  is_enabled TINYINT(1) DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
