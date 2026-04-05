# Prompt 模板管理器 — 设计文档

**日期**: 2026-04-05
**状态**: Draft
**范围**: MVP — 个人 Prompt 模板的创建、管理、搜索与复用

---

## 1. 背景与动机

GNC 用户频繁与 Claude Code 交互，许多 Prompt 存在重复模式（代码审查、Bug 分析、文档生成等）。目前没有系统化的方式来存储、检索和复用这些 Prompt。

**目标**: 让用户能够将常用 Prompt 存为模板，按需填充变量后一键复用，减少重复输入。

---

## 2. 功能范围

### MVP 包含

- 模板的 CRUD 操作（创建、读取、更新、删除）
- 模板分类与标签
- 变量插值（`{{variable}}` 语法）
- 使用次数统计
- 模板搜索（名称 + 内容全文搜索）
- Web 管理界面
- CLI 查看与列表命令

### MVP 不包含

- 向量语义搜索（后续版本）
- 模板分享与导入导出
- AI 自动推荐模板
- 模板版本历史

---

## 3. 数据模型

### 3.1 MySQL 表结构

```sql
CREATE TABLE prompt_templates (
    id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
    name VARCHAR(100) NOT NULL COMMENT '模板名称',
    description VARCHAR(500) DEFAULT NULL COMMENT '模板描述',
    category VARCHAR(50) NOT NULL DEFAULT 'custom' COMMENT '分类: coding/review/docs/testing/custom',
    content TEXT NOT NULL COMMENT '模板内容，支持 {{variable}} 插值',
    variables JSON DEFAULT NULL COMMENT '变量定义: [{"name":"file","type":"text","default":"","required":true}]',
    tags JSON DEFAULT NULL COMMENT '标签: ["review","security"]',
    usage_count INT DEFAULT 0 COMMENT '使用次数',
    is_favorite TINYINT(1) DEFAULT 0 COMMENT '是否收藏',
    workspace_id VARCHAR(100) DEFAULT NULL COMMENT '绑定工作区，NULL=全局',
    sort_order INT DEFAULT 0 COMMENT '排序权重',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_category (category),
    INDEX idx_workspace (workspace_id),
    INDEX idx_favorite (is_favorite),
    INDEX idx_usage (usage_count DESC),
    FULLTEXT INDEX ft_search (name, description, content)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

### 3.2 变量定义格式

```json
[
  {
    "name": "file_path",
    "type": "text",
    "default": "",
    "required": true,
    "label": "文件路径"
  },
  {
    "name": "severity",
    "type": "select",
    "options": ["low", "medium", "high", "critical"],
    "default": "medium",
    "required": false,
    "label": "严重程度"
  }
]
```

支持的变量类型：`text`、`select`、`textarea`

---

## 4. API 设计

### 4.1 REST 端点

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/prompts` | 获取模板列表（支持分页、筛选） |
| GET | `/api/prompts/:id` | 获取单个模板详情 |
| POST | `/api/prompts` | 创建模板 |
| PUT | `/api/prompts/:id` | 更新模板 |
| DELETE | `/api/prompts/:id` | 删除模板 |
| POST | `/api/prompts/:id/use` | 使用模板（渲染变量、增加计数） |
| GET | `/api/prompts/search?q=keyword` | 搜索模板 |
| GET | `/api/prompts/categories` | 获取分类统计 |
| PATCH | `/api/prompts/:id/favorite` | 切换收藏状态 |

### 4.2 请求/响应示例

**创建模板**:
```json
// POST /api/prompts
{
  "name": "代码审查",
  "description": "对指定文件进行全面的代码审查",
  "category": "review",
  "content": "请对以下文件进行代码审查，重点关注：\n1. 代码质量和可读性\n2. 潜在的 Bug 和安全问题\n3. 性能优化建议\n4. 最佳实践遵循情况\n\n文件: {{file_path}}\n审查重点: {{focus_area}}",
  "variables": [
    {"name": "file_path", "type": "text", "required": true, "label": "文件路径"},
    {"name": "focus_area", "type": "select", "options": ["全面审查", "安全性", "性能", "可维护性"], "default": "全面审查", "label": "审查重点"}
  ],
  "tags": ["review", "quality"]
}
```

**使用模板**:
```json
// POST /api/prompts/:id/use
{
  "variables": {
    "file_path": "src/auth/login.js",
    "focus_area": "安全性"
  }
}
// 响应: 渲染后的完整 Prompt 文本
{
  "rendered": "请对以下文件进行代码审查，重点关注：\n1. 代码质量和可读性\n2. 潜在的 Bug 和安全问题\n3. 性能优化建议\n4. 最佳实践遵循情况\n\n文件: src/auth/login.js\n审查重点: 安全性",
  "usage_count": 15
}
```

---

## 5. 前端设计

### 5.1 页面结构

**路由**: `/prompts`

**布局**:
```
┌─────────────────────────────────────────────────────────┐
│ PageHeader: PROMPT_TEMPLATES  [搜索栏]  [+ 新建模板]    │
├──────────┬──────────────────────────────────────────────┤
│ 侧边栏   │  主内容区                                    │
│          │                                              │
│ [全部]    │  ┌──────────────────────────────────────┐   │
│ [收藏]    │  │ 代码审查                    ★ review │   │
│ ──────── │  │ 对指定文件进行全面的代码审查            │   │
│ coding   │  │ 使用 15 次 · 2个变量                   │   │
│ review   │  │ [使用] [编辑] [删除]                   │   │
│ docs     │  └──────────────────────────────────────┘   │
│ testing  │                                              │
│ custom   │  ┌──────────────────────────────────────┐   │
│          │  │ Bug 分析                    ★ coding │   │
│ ──────── │  │ 分析指定 Bug 的根因和修复方案          │   │
│ 标签云    │  │ 使用 8 次 · 3个变量                   │   │
│ review   │  │ [使用] [编辑] [删除]                   │   │
│ security │  └──────────────────────────────────────┘   │
│ quality  │                                              │
│ ...      │  [加载更多...]                               │
└──────────┴──────────────────────────────────────────────┘
```

### 5.2 核心组件

| 组件 | 说明 |
|------|------|
| `PromptList.vue` | 模板列表页，含侧边栏和搜索 |
| `PromptCard.vue` | 模板卡片，显示名称/描述/统计 |
| `PromptForm.vue` | 创建/编辑表单，含变量编辑器 |
| `PromptPreview.vue` | 实时预览渲染后的 Prompt |
| `VariableFillForm.vue` | 使用模板时的变量填充表单 |
| `CategorySidebar.vue` | 分类过滤侧边栏 |

### 5.3 交互细节

**创建模板流程**:
1. 点击"新建模板"按钮
2. 弹出 Modal，左侧编辑内容，右侧实时预览
3. 在内容中输入 `{{variable}}` 时自动识别并创建变量定义
4. 支持手动配置变量类型和默认值
5. 保存后跳转到列表页

**使用模板流程**:
1. 点击模板卡片的"使用"按钮
2. 弹出变量填充表单
3. 填写变量后实时预览最终 Prompt
4. 点击"复制到剪贴板"或"在终端中打开"

---

## 6. CLI 集成

```bash
# 列出所有模板
gnc prompt list
gnc prompt list --category review
gnc prompt list --favorite

# 查看模板详情
gnc prompt show <name>

# 搜索模板
gnc prompt search "代码审查"

# 使用模板（交互式变量填充）
gnc prompt use <name>

# 快速使用（带参数）
gnc prompt use <name> --var file_path=src/auth.js --var focus_area=安全性

# 创建模板
gnc prompt create --name "新模板" --category coding

# 管理收藏
gnc prompt favorite <name>
```

---

## 7. 技术实现要点

### 7.1 变量插值引擎

```javascript
function renderTemplate(content, variables) {
  return content.replace(/\{\{(\w+)\}\}/g, (match, varName) => {
    return variables[varName] !== undefined ? variables[varName] : match;
  });
}

function extractVariables(content) {
  const regex = /\{\{(\w+)\}\}/g;
  const vars = new Set();
  let match;
  while ((match = regex.exec(content)) !== null) {
    vars.add(match[1]);
  }
  return [...vars];
}
```

### 7.2 自动变量识别

当用户在模板内容中输入 `{{xxx}}` 时，前端自动：
1. 提取变量名
2. 与已有变量定义合并
3. 新增变量默认配置为 `type: text, required: true`
4. 在变量编辑面板中高亮显示新变量

### 7.3 搜索实现

MySQL FULLTEXT 索引支持中文搜索（需 `ngram` parser）：

```sql
FULLTEXT INDEX ft_search (name, description, content) WITH PARSER ngram
```

---

## 8. 文件结构

```
web/server/src/
├── routes/
│   └── prompt.js              # API 路由
├── services/
│   └── prompt.js              # 业务逻辑
└── db/
    └── schema/
        └── prompt_templates.sql  # 表结构

web/client/src/
├── views/
│   └── PromptTemplates.vue    # 主页面
├── components/
│   └── business/
│       ├── PromptCard.vue
│       ├── PromptForm.vue
│       ├── PromptPreview.vue
│       ├── VariableFillForm.vue
│       └── CategorySidebar.vue
└── api/
    └── prompt.js              # API 封装

cli/src/commands/
└── prompt.mjs                 # CLI 命令
```

---

## 9. 实施阶段

### Phase 1: 核心功能 (MVP)
1. 数据库表创建
2. 后端 CRUD API
3. 前端列表页 + 创建/编辑表单
4. 变量插值引擎
5. 使用模板（复制到剪贴板）

### Phase 2: 增强功能
6. CLI 命令集成
7. 搜索功能
8. 收藏和标签
9. 分类统计

### Phase 3: 高级功能（后续版本）
10. Hook 集成（对话结束后建议保存）
11. AI 自动生成模板摘要
12. 模板导入导出
13. 使用频率分析

---

## 10. 测试要点

- 变量插值：边界情况（未定义变量、空值、特殊字符）
- 搜索：中文分词、特殊字符处理
- 并发：同时使用/编辑模板
- 性能：大量模板下的列表加载速度
