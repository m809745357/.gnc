-- Extensions management table
CREATE TABLE IF NOT EXISTS extensions (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL COMMENT '扩展名称',
  type ENUM('command', 'agent', 'skill', 'mcp') NOT NULL COMMENT '扩展类型',
  description TEXT COMMENT '扩展描述',
  content TEXT NOT NULL COMMENT '扩展内容',
  tags JSON COMMENT '标签列表',
  category VARCHAR(50) COMMENT '分类',
  version VARCHAR(20) COMMENT '版本号',
  author VARCHAR(100) COMMENT '作者',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_type (type),
  INDEX idx_name (name),
  UNIQUE KEY uk_name_type (name, type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='Claude 扩展管理表';
