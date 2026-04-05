# GNC 扩展管理系统设计文档

**日期：** 2025-01-05
**版本：** 1.0
**状态：** 设计阶段

---

## 一、概述

### 1.1 目标

为 GNC 增加扩展管理功能，支持对 Claude Code 的扩展（commands、agents、skills、mcp）进行统一管理。

### 1.2 核心功能

- **扩展库管理**：在数据库中管理扩展的增删改查
- **安装到工作区**：将扩展安装到指定项目的 `.claude` 目录
- **工作区扩展查看**：查看工作区已安装的扩展（读取文件系统）
- **模板系统**：基于模板快速创建新扩展

---

## 二、系统架构

### 2.1 整体架构

```
┌─────────────────────────────────────────────────────────────┐
│                         GNC 扩展管理系统                      │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐  │
│  │   CLI 命令    │    │  Web 界面     │    │   API 接口    │  │
│  └──────┬───────┘    └──────┬───────┘    └──────┬───────┘  │
│         │                    │                    │          │
│         └────────────────────┼────────────────────┘          │
│                              │                               │
│                    ┌─────────▼─────────┐                     │
│                    │   ExtensionService│                     │
│                    ├───────────────────┤                     │
│                    │   TemplateService │                     │
│                    ├───────────────────┤                     │
│                    │  InstallerService │                     │
│                    └─────────┬─────────┘                     │
│                              │                               │
│         ┌────────────────────┼────────────────────┐         │
│         │                    │                    │         │
│  ┌──────▼──────┐    ┌───────▼───────┐    ┌──────▼──────┐  │
│  │ MySQL 数据库 │    │  文件系统      │    │  模板引擎    │  │
│  │ extensions  │    │  .claude/      │    │ handlebars  │  │
│  │ templates   │    │  commands/     │    │             │  │
│  └─────────────┘    │  agents/       │    └─────────────┘  │
│                     │  skills/       │                      │
│                     │  mcp.json      │                      │
│                     └────────────────┘                      │
└─────────────────────────────────────────────────────────────┘
```

### 2.2 目录结构

```
~/.gnc/
└── (现有结构保持不变)

web/
├── server/
│   └── src/
│       ├── db/
│       │   └── schema/
│       │       ├── extensions.sql       # 扩展表
│       │       └── templates.sql        # 模板表
│       ├── routes/
│       │   └── extensions.js            # 扩展 API 路由
│       └── services/
│           ├── ExtensionService.js      # 扩展服务
│           ├── TemplateService.js       # 模板服务
│           └── InstallerService.js      # 安装服务
│
└── client/
    └── src/
        ├── views/
        │   ├── ExtensionsLibrary.vue    # 扩展库页面
        │   ├── WorkspaceExtensions.vue  # 工作区扩展页面
        │   └── ExtensionEditor.vue      # 扩展编辑器
        └── api/
            └── extensions.js            # 扩展 API 客户端
```

---

## 三、数据库设计

### 3.1 扩展表 (extensions)

```sql
CREATE TABLE IF NOT EXISTS extensions (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  type ENUM('command', 'agent', 'skill', 'mcp') NOT NULL,
  description TEXT,
  content TEXT NOT NULL,
  tags JSON,
  category VARCHAR(50),
  version VARCHAR(20),
  author VARCHAR(100),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_type (type),
  INDEX idx_name (name),
  UNIQUE KEY uk_name_type (name, type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

### 3.2 模板表 (extension_templates)

```sql
CREATE TABLE IF NOT EXISTS extension_templates (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  type ENUM('command', 'agent', 'skill', 'mcp') NOT NULL,
  description TEXT,
  content TEXT NOT NULL,
  parameters JSON,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_type (type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

---

## 四、API 接口设计

### 4.1 扩展管理 API

#### 获取扩展列表
```
GET /api/extensions
Query Parameters:
  - type: string (optional) - 扩展类型筛选
  - tag: string (optional) - 标签筛选
  - search: string (optional) - 搜索关键词

Response:
{
  "success": true,
  "data": [
    {
      "id": 1,
      "name": "commit",
      "type": "command",
      "description": "创建 Git 提交",
      "tags": ["git", "workflow"],
      "category": "development",
      "version": "1.0.0",
      "createdAt": "2025-01-05T00:00:00Z"
    }
  ]
}
```

#### 创建扩展
```
POST /api/extensions
Body:
{
  "name": "commit",
  "type": "command",
  "description": "创建 Git 提交",
  "content": "# Commit\n\n请创建提交...",
  "tags": ["git", "workflow"],
  "category": "development"
}

Response:
{
  "success": true,
  "data": { "id": 1, ... }
}
```

#### 更新扩展
```
PUT /api/extensions/:id
Body: (同创建)

Response:
{
  "success": true,
  "data": { ... }
}
```

#### 删除扩展
```
DELETE /api/extensions/:id

Response:
{
  "success": true
}
```

### 4.2 安装/卸载 API

#### 安装扩展到工作区
```
POST /api/extensions/:id/install
Body:
{
  "workspacePath": "/path/to/project"
}

Response:
{
  "success": true,
  "data": {
    "installedPath": "/path/to/project/.claude/commands/commit.md"
  }
}
```

#### 从工作区卸载扩展
```
DELETE /api/workspaces/extensions
Body:
{
  "workspacePath": "/path/to/project",
  "extensionName": "commit",
  "extensionType": "command"
}

Response:
{
  "success": true
}
```

### 4.3 工作区 API

#### 获取工作区已安装扩展
```
GET /api/workspaces/extensions?workspacePath=/path/to/project

Response:
{
  "success": true,
  "data": {
    "commands": [
      {
        "name": "commit",
        "path": "/path/to/project/.claude/commands/commit.md"
      }
    ],
    "agents": [],
    "skills": [],
    "mcp": []
  }
}
```

### 4.4 模板 API

#### 获取模板列表
```
GET /api/templates?type=command

Response:
{
  "success": true,
  "data": [
    {
      "id": 1,
      "name": "basic-command",
      "type": "command",
      "description": "基础命令模板"
    }
  ]
}
```

#### 基于模板创建扩展
```
POST /api/extensions/from-template
Body:
{
  "templateId": 1,
  "name": "my-commit",
  "parameters": {
    "description": "我的提交命令"
  }
}

Response:
{
  "success": true,
  "data": { "id": 2, ... }
}
```

---

## 五、CLI 命令设计

### 5.1 命令列表

```bash
# 扩展库管理
gnc extensions list [--type <type>] [--tag <tag>] [--search <keyword>]
gnc extensions show <name>
gnc extensions create <name> --type <type> [--from-template <template>]
gnc extensions edit <name>
gnc extensions delete <name>

# 安装/卸载
gnc extensions install <name> --workspace <path>
gnc extensions uninstall <name> --workspace <path>

# 工作区查看
gnc extensions list --workspace <path>
gnc extensions status --workspace <path>

# 模板管理
gnc extensions templates list [--type <type>]
```

### 5.2 使用示例

```bash
# 查看所有 command 类型的扩展
gnc extensions list --type command

# 基于模板创建新扩展
gnc extensions create deploy --type command --from-template basic-command

# 安装到当前项目
gnc extensions install deploy --workspace .

# 查看当前项目的扩展
gnc extensions list --workspace .

# 编辑扩展（打开外部编辑器）
gnc extensions edit deploy
```

---

## 六、安装/卸载流程

### 6.1 安装流程

```
1. 接收安装请求（扩展ID + 工作区路径）
   ↓
2. 从数据库获取扩展信息
   ↓
3. 验证工作区路径存在
   ↓
4. 根据扩展类型确定目标路径：
   - command → {workspace}/.claude/commands/{name}.md
   - agent   → {workspace}/.claude/agents/{name}/
   - skill   → {workspace}/.claude/skills/{name}.md
   - mcp     → {workspace}/.claude/mcp.json (合并)
   ↓
5. 检查目标文件是否已存在
   - 存在且 force=false → 返回错误
   - 存在且 force=true → 覆盖
   ↓
6. 创建目录（如需要）
   ↓
7. 写入文件内容
   ↓
8. 返回成功
```

### 6.2 卸载流程

```
1. 接收卸载请求（扩展名称 + 类型 + 工作区路径）
   ↓
2. 确定文件路径
   ↓
3. 检查文件是否存在
   ↓
4. 删除文件
   ↓
5. 清理空目录（可选）
   ↓
6. 返回成功
```

---

## 七、Web 界面设计

### 7.1 页面结构

| 路径 | 页面 | 功能 |
|------|------|------|
| `/extensions` | 扩展库 | 浏览、搜索、创建扩展 |
| `/extensions/create` | 创建扩展 | 创建新扩展 |
| `/extensions/:id/edit` | 编辑扩展 | 编辑已有扩展 |
| `/workspaces/:path` | 工作区详情 | 查看已安装扩展、安装新扩展 |
| `/templates` | 模板管理 | 管理扩展模板 |

### 7.2 核心组件

#### ExtensionsLibrary.vue
```vue
<template>
  <div class="extensions-library">
    <ExtensionFilter
      v-model:type="filterType"
      v-model:tag="filterTag"
      v-model:search="searchQuery"
    />
    <ExtensionList :extensions="filteredExtensions">
      <ExtensionCard
        v-for="ext in filteredExtensions"
        :key="ext.id"
        :extension="ext"
        @edit="handleEdit"
        @delete="handleDelete"
        @install="handleInstall"
      />
    </ExtensionList>
    <CreateButton @click="goToCreate" />
  </div>
</template>
```

#### WorkspaceExtensions.vue
```vue
<template>
  <div class="workspace-extensions">
    <WorkspaceInfo :path="workspacePath" />
    <InstalledExtensions
      :extensions="installedExtensions"
      @uninstall="handleUninstall"
      @edit="handleEdit"
    />
    <InstallButton @click="showInstallModal" />
  </div>
</template>
```

---

## 八、技术栈

### 8.1 后端

| 技术 | 版本 | 用途 |
|------|------|------|
| Node.js | - | 运行时 |
| Express | - | Web 框架 |
| MySQL | 8.0+ | 数据库 |
| fs-extra | - | 文件操作 |
| handlebars | - | 模板引擎 |

### 8.2 前端

| 技术 | 版本 | 用途 |
|------|------|------|
| Vue | 3 | 框架 |
| Pinia | - | 状态管理 |
| Vue Router | - | 路由 |
| CodeMirror | - | 代码编辑器 |

---

## 九、错误处理

### 9.1 错误码定义

| 错误码 | 说明 |
|--------|------|
| EXTENSION_NOT_FOUND | 扩展不存在 |
| WORKSPACE_NOT_FOUND | 工作区路径不存在 |
| EXTENSION_ALREADY_INSTALLED | 扩展已安装 |
| INVALID_EXTENSION_TYPE | 无效的扩展类型 |
| FILE_WRITE_FAILED | 文件写入失败 |
| TEMPLATE_NOT_FOUND | 模板不存在 |

### 9.2 错误响应格式

```json
{
  "success": false,
  "error": {
    "code": "WORKSPACE_NOT_FOUND",
    "message": "工作区不存在",
    "details": "/invalid/path"
  }
}
```

---

## 十、实施计划

### 阶段一：基础服务（优先级：高）
- [ ] 创建数据库表
- [ ] 实现 ExtensionService（CRUD）
- [ ] 实现 TemplateService
- [ ] 编写单元测试

### 阶段二：安装/卸载功能（优先级：高）
- [ ] 实现 InstallerService
- [ ] 实现 WorkspaceService（文件系统读取）
- [ ] 编写集成测试

### 阶段三：API 接口（优先级：高）
- [ ] 扩展管理 API
- [ ] 安装/卸载 API
- [ ] 工作区 API
- [ ] 模板 API

### 阶段四：CLI 命令（优先级：中）
- [ ] 扩展管理命令
- [ ] 安装/卸载命令
- [ ] 模板相关命令

### 阶段五：Web 界面（优先级：中）
- [ ] 扩展库页面
- [ ] 工作区详情页
- [ ] 扩展编辑器

---

## 十一、非功能性需求

### 11.1 性能
- 扩展列表查询 < 100ms
- 安装操作 < 1s

### 11.2 安全
- 工作区路径验证，防止路径遍历
- 文件内容大小限制

### 11.3 可维护性
- 代码遵循现有项目规范
- 充分的单元测试覆盖

---

## 十二、未来扩展

- 远程扩展仓库
- 扩展版本管理
- 扩展依赖管理
- 扩展评分和评论
- 团队扩展共享
