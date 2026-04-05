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
│       │       ├── 006_extensions.sql          # 扩展表
│       │       └── 007_extension_templates.sql  # 扩展模板表
│       ├── routes/
│       │   └── extensions.js                    # 扩展 API 路由
│       └── services/
│           └── extensions.js                    # 扩展服务（统一服务文件，包含 CRUD、模板、安装功能）
│
└── client/
    └── src/
        ├── views/
        │   ├── ExtensionsLibrary.vue            # 扩展库页面
        │   ├── ProjectExtensions.vue            # 项目扩展页面（区别于现有工作区管理）
        │   └── ExtensionEditor.vue              # 扩展编辑器
        ├── router.js                            # 添加扩展相关路由
        └── api/
            └── extensions.js                     # 扩展 API 客户端

cli/
└── src/
    └── commands/
        └── ExtensionsCommands.mjs               # 扩展命令（遵循现有命令模式）
```

### 2.3 与现有系统的关系

| 现有功能 | 新增功能 | 关系说明 |
|---------|---------|---------|
| `WorkspaceList.vue` | `ProjectExtensions.vue` | 新页面专注于扩展管理，复用工作区路径概念 |
| `prompt_templates` 表 | `extension_templates` 表 | 独立的模板系统，互不影响 |
| `ConfigCommands` 类 | `ExtensionsCommands` 类 | 遵循相同命令类模式 |
| 错误格式 `{error, code, details}` | 统一错误格式 | 与现有 API 保持一致 |

---

## 三、数据库设计

### 3.1 扩展表 (extensions)

**文件：** `web/server/src/db/schema/006_extensions.sql`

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

### 3.2 扩展模板表 (extension_templates)

**文件：** `web/server/src/db/schema/007_extension_templates.sql`

**注意：** 使用 `extension_templates` 表名以区别于现有的 `prompt_templates` 表，两者功能独立。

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

### 5.1 命令实现模式

遵循现有 CLI 架构，创建 `ExtensionsCommands` 类：

```javascript
// cli/src/commands/ExtensionsCommands.mjs
export class ExtensionsCommands {
  constructor(apiClient) {
    this.api = apiClient;
  }

  // 扩展库管理
  async list(options) { /* ... */ }
  async show(name) { /* ... */ }
  async create(name, options) { /* ... */ }
  async edit(name) { /* ... */ }
  async delete(name) { /* ... */ }

  // 安装/卸载
  async install(name, options) { /* ... */ }
  async uninstall(name, options) { /* ... */ }

  // 工作区查看
  async listWorkspace(options) { /* ... */ }
  async status(options) { /* ... */ }

  // 模板管理
  async templatesList(options) { /* ... */ }
}
```

在 `cli/src/index.mjs` 中注册：

```javascript
import { ExtensionsCommands } from './commands/ExtensionsCommands.mjs';

// 注册扩展命令
program
  .command('extensions')
  .description('管理 Claude 扩展')
  .action(async (options) => {
    const commands = new ExtensionsCommands(apiClient);
    // 处理子命令
  });
```

### 5.2 命令列表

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

### 5.3 使用示例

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
4. 根据扩展类型确定目标路径和写入策略：
   ┌─────────────────────────────────────────────────────────────┐
   │ command → {workspace}/.claude/commands/{name}.md            │
   │   策略：直接写入文件，已存在则根据 force 参数决定是否覆盖    │
   ├─────────────────────────────────────────────────────────────┤
   │ agent   → {workspace}/.claude/agents/{name}/                │
   │   策略：创建目录，写入 index.md，已存在则根据 force 参数决定  │
   ├─────────────────────────────────────────────────────────────┤
   │ skill   → {workspace}/.claude/skills/{name}.md              │
   │   策略：直接写入文件，已存在则根据 force 参数决定是否覆盖    │
   ├─────────────────────────────────────────────────────────────┤
   │ mcp     → {workspace}/.claude/mcp.json                      │
   │   策略：JSON 合并（详见 6.3 MCP 合并策略）                  │
   └─────────────────────────────────────────────────────────────┘
   ↓
5. 执行写入操作
   ↓
6. 返回成功（包含安装路径信息）
```

### 6.2 卸载流程

```
1. 接收卸载请求（扩展名称 + 类型 + 工作区路径）
   ↓
2. 确定文件路径
   ↓
3. 检查文件是否存在
   ↓
4. 执行删除操作
   - command/skill: 删除文件
   - agent: 删除整个目录
   - mcp: 从 mcp.json 中移除配置
   ↓
5. 清理空目录（可选）
   ↓
6. 返回成功
```

### 6.3 MCP 合并策略

MCP 扩展安装需要合并到项目的 `.claude/mcp.json` 文件中。

#### 文件结构
```json
{
  "mcpServers": {
    "server-name": {
      "command": "path/to/server",
      "args": ["--arg1", "arg2"],
      "env": {
        "KEY": "value"
      }
    }
  }
}
```

#### 合并逻辑

**场景 A：mcp.json 不存在**
- 创建新文件，写入扩展内容

**场景 B：mcp.json 已存在**
1. 读取现有 mcp.json
2. 解析扩展内容（JSON 格式）
3. 检查服务器名称冲突：
   - 无冲突：直接合并到 mcpServers
   - 有冲突：
     - `force=false`：返回错误，提示用户
     - `force=true`：覆盖现有配置

#### 合并示例

**现有 mcp.json：**
```json
{
  "mcpServers": {
    "filesystem": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-filesystem", "/path"]
    }
  }
}
```

**安装新的 "postgres" MCP：**
```json
{
  "mcpServers": {
    "filesystem": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-filesystem", "/path"]
    },
    "postgres": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-postgres"],
      "env": {
        "POSTGRES_CONNECTION_STRING": "postgresql://..."
      }
    }
  }
}
```

#### 卸载逻辑
从 mcp.json 中移除对应的 mcpServers 配置项。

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

**统一使用现有项目错误格式：**

```json
{
  "error": "工作区不存在",
  "code": "WORKSPACE_NOT_FOUND",
  "details": "/invalid/path"
}
```

**成功响应格式：**

```json
{
  "success": true,
  "data": { /* 响应数据 */ }
}
```

### 9.3 与现有错误处理的一致性

遵循 `web/server/src/routes/config.js` 等现有路由的错误处理模式：

```javascript
// 错误示例
if (!workspaceExists) {
  return res.status(404).json({
    error: '工作区不存在',
    code: 'WORKSPACE_NOT_FOUND',
    details: workspacePath
  });
}

// 成功示例
res.json({
  success: true,
  data: result
});
```

---

## 十、实施计划

### 阶段一：数据库和基础服务（优先级：高，依赖：无）

**任务列表：**
1. 创建数据库迁移文件
   - `006_extensions.sql`
   - `007_extension_templates.sql`
2. 实现扩展服务 `web/server/src/services/extensions.js`
   - `createExtension()` - 创建扩展
   - `getExtensions()` - 获取扩展列表（支持筛选）
   - `getExtension()` - 获取单个扩展
   - `updateExtension()` - 更新扩展
   - `deleteExtension()` - 删除扩展
3. 实现模板服务（集成在 extensions.js 中）
   - `getTemplates()` - 获取模板列表
   - `createFromTemplate()` - 基于模板创建扩展
4. 编写单元测试

**完成标准：** 所有单元测试通过，服务可以通过 API 调用进行基本 CRUD 操作

---

### 阶段二：安装/卸载功能（优先级：高，依赖：阶段一）

**任务列表：**
1. 实现安装服务（集成在 extensions.js 中）
   - `installToWorkspace()` - 安装扩展到工作区
   - `uninstallFromWorkspace()` - 从工作区卸载扩展
   - 实现 MCP 合并逻辑
   - 实现路径验证和安全检查
2. 实现工作区服务
   - `getWorkspaceExtensions()` - 读取工作区已安装扩展
3. 编写集成测试（测试文件系统操作）

**完成标准：** 可以成功安装/卸载各类型扩展，MCP 合并正确

---

### 阶段三：API 接口（优先级：高，依赖：阶段一、二）

**任务列表：**
1. 创建路由文件 `web/server/src/routes/extensions.js`
2. 实现扩展管理 API 端点
   - GET /api/extensions
   - POST /api/extensions
   - PUT /api/extensions/:id
   - DELETE /api/extensions/:id
3. 实现安装/卸载 API 端点
   - POST /api/extensions/:id/install
   - DELETE /api/workspaces/extensions
4. 实现工作区 API 端点
   - GET /api/workspaces/extensions
5. 实现模板 API 端点
   - GET /api/templates
   - POST /api/extensions/from-template
6. API 测试

**完成标准：** 所有 API 端点正常工作，错误处理符合项目规范

---

### 阶段四：CLI 命令（优先级：中，依赖：阶段三）

**任务列表：**
1. 创建 `cli/src/commands/ExtensionsCommands.mjs`
2. 实现扩展管理命令
   - list, show, create, edit, delete
3. 实现安装/卸载命令
   - install, uninstall
4. 实现工作区查看命令
   - list --workspace, status --workspace
5. 实现模板命令
   - templates list
6. 在 `cli/src/index.mjs` 中注册命令

**完成标准：** 所有 CLI 命令可用，与 API 正确交互

---

### 阶段五：Web 界面（优先级：中，依赖：阶段三）

**任务列表：**
1. 创建扩展库页面 `ExtensionsLibrary.vue`
   - 扩展列表、搜索、筛选
   - 创建/编辑/删除操作
2. 创建项目扩展页面 `ProjectExtensions.vue`
   - 显示已安装扩展
   - 安装/卸载功能
3. 创建扩展编辑器 `ExtensionEditor.vue`
   - 代码编辑器集成
4. 更新路由配置 `client/src/router.js`
5. API 客户端 `client/src/api/extensions.js`

**完成标准：** Web 界面功能完整，用户体验良好

---

## 十一、非功能性需求

### 11.1 性能

基于以下假设条件：
- 扩展库规模：100-1000 个扩展
- 数据库：本地 MySQL，网络延迟 < 5ms

| 操作 | 性能目标 | 测试条件 |
|------|---------|---------|
| 扩展列表查询 | < 100ms | 1000 个扩展，带筛选 |
| 单个扩展获取 | < 50ms | 按 ID 查询 |
| 创建/更新扩展 | < 100ms | 内容 < 10KB |
| 安装扩展 | < 1s | 本地文件系统，内容 < 10KB |
| 工作区扩展扫描 | < 500ms | 50 个文件 |

### 11.2 安全

| 风险 | 防护措施 |
|------|---------|
| 路径遍历攻击 | 验证工作区路径，禁止 `../`，限制在用户目录 |
| 恶意文件内容 | 限制扩展内容大小（最大 1MB），验证 JSON 格式 |
| MCP 注入 | 验证 MCP 配置，仅允许安全字段 |

### 11.3 可维护性

- 代码遵循现有项目规范（参考 `config.js`、`notification.js`）
- 单元测试覆盖率 > 80%
- 关键流程有日志记录
- API 文档与代码同步更新

---

## 十二、未来扩展

- 远程扩展仓库
- 扩展版本管理
- 扩展依赖管理
- 扩展评分和评论
- 团队扩展共享
