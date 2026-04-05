-- Extension templates table
CREATE TABLE IF NOT EXISTS extension_templates (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL COMMENT '模板名称',
  type ENUM('command', 'agent', 'skill', 'mcp') NOT NULL COMMENT '模板类型',
  description TEXT COMMENT '模板描述',
  content TEXT NOT NULL COMMENT '模板内容，支持 {{variable}} 插值',
  parameters JSON COMMENT '参数定义',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_type (type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='扩展模板表';
