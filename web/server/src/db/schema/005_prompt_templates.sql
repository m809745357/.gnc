-- Prompt 模板管理表
CREATE TABLE IF NOT EXISTS prompt_templates (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL COMMENT '模板名称',
    description VARCHAR(500) DEFAULT NULL COMMENT '模板描述',
    category VARCHAR(50) NOT NULL DEFAULT 'custom' COMMENT '分类: coding/review/docs/testing/custom',
    content TEXT NOT NULL COMMENT '模板内容，支持 {{variable}} 插值',
    variables JSON DEFAULT NULL COMMENT '变量定义',
    tags JSON DEFAULT NULL COMMENT '标签列表',
    usage_count INT DEFAULT 0 COMMENT '使用次数',
    is_favorite TINYINT(1) DEFAULT 0 COMMENT '是否收藏',
    workspace_id VARCHAR(100) DEFAULT NULL COMMENT '绑定工作区',
    sort_order INT DEFAULT 0 COMMENT '排序权重',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_category (category),
    INDEX idx_workspace (workspace_id),
    INDEX idx_favorite (is_favorite),
    INDEX idx_usage (usage_count DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
