-- web/server/src/db/gnc-schema.sql
-- GNC 统一数据库 Schema

-- 配置表
CREATE TABLE IF NOT EXISTS configs (
  id TEXT NOT NULL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  website TEXT,
  auth_token TEXT NOT NULL,
  base_url TEXT NOT NULL,
  haiku_model TEXT,
  opus_model TEXT,
  sonnet_model TEXT,
  reasoning_model TEXT,
  default_model TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now')),
  updated_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_configs_name ON configs(name);
CREATE INDEX IF NOT EXISTS idx_configs_provider ON configs(id);
CREATE INDEX IF NOT EXISTS idx_configs_updated ON configs(updated_at DESC);

-- 默认配置表
CREATE TABLE IF NOT EXISTS default_config (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  config_name TEXT NOT NULL UNIQUE,
  updated_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now')),
  FOREIGN KEY (config_name) REFERENCES configs(name) ON DELETE SET NULL
);

CREATE TRIGGER IF NOT EXISTS prevent_multiple_defaults
BEFORE INSERT ON default_config
WHEN (SELECT COUNT(*) FROM default_config) >= 1
BEGIN
  SELECT RAISE(ABORT, 'Only one default config allowed');
END;

-- 工作区表
CREATE TABLE IF NOT EXISTS workspaces (
  id TEXT NOT NULL PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT NOT NULL UNIQUE,
  shell TEXT NOT NULL DEFAULT 'powershell',
  description TEXT,
  config_name TEXT,
  is_active INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now')),
  updated_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now')),
  FOREIGN KEY (config_name) REFERENCES configs(name) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_workspaces_path ON workspaces(path);
CREATE INDEX IF NOT EXISTS idx_workspaces_active ON workspaces(is_active);
