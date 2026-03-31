# GNC Web 终端快速打开功能设计文档

## 概述

为 GNC Web 管理后台添加终端快速打开功能，用户可以在配置列表中点击"在终端中打开"按钮，选择工作区后自动打开新终端并进入指定目录、使用指定配置启动 Claude Code。

---

## 架构概述

功能包括三个主要部分：

1. **工作区管理** - 前端管理界面 + 后端 CRUD API
2. **终端打开功能** - 配置卡片新增按钮 + 工作区选择模态框 + 协议链接生成
3. **协议处理器** - 独立的 PowerShell 脚本，处理协议调用并打开终端

**数据流：**
```
用户点击"在终端中打开" → 弹出工作区列表 → 用户选择工作区 →
生成 gnc://claude/ 链接 → 浏览器跳转 → 协议处理器解析 →
打开终端并执行命令
```

---

## 文件结构规划

### 新增目录和文件

```
~/.gnc/
├── workspaces/              # 新增：工作区目录
│   ├── b8a7f6c2-d1e2-45a3-b6c7-d8e9f0a1b2c3.json
│   └── ...
├── scripts/                 # 新增：脚本目录
│   └── gnc-protocol-handler.ps1
│
├── web/
│   ├── server/src/
│   │   ├── routes/workspace.js      # 新增：工作区 API 路由
│   │   └── utils/protocol.js        # 新增：协议工具
│   │
│   └── client/src/
│       ├── router/
│       │   └── index.js            # 修改：添加工作区路由
│       ├── views/WorkspaceList.vue  # 新增：工作区列表页
│       ├── views/WorkspaceDetail.vue # 新增：工作区详情页
│       └── components/
│           ├── WorkspaceCard.vue    # 新增：工作区卡片组件
│           ├── WorkspaceSelector.vue # 新增：工作区选择模态框
│           └── OpenTerminalButton.vue # 新增：终端打开按钮组件
│
├── gnc.sh                   # 修改：添加 register 命令
└── gnc.ps1                  # 修改：添加 register 命令、首次检测逻辑
```

---

## API 设计

### 工作区 API 接口

| 方法 | 路径 | 说明 | 成功响应 | 错误状态码 |
|------|------|------|----------|-----------|
| `GET` | `/api/workspaces` | 获取所有工作区 | `200: [{id, name, path, shell, description, createdAt, updatedAt}]` | `500` |
| `GET` | `/api/workspaces/:id` | 获取单个工作区 | `200: {完整工作区对象}` | `404, 500` |
| `POST` | `/api/workspaces` | 创建工作区 | `201: {工作区对象}` | `400, 409, 500` |
| `PUT` | `/api/workspaces/:id` | 更新工作区 | `200: {工作区对象}` | `400, 404, 500` |
| `DELETE` | `/api/workspaces/:id` | 删除工作区 | `204: 无内容` | `404, 500` |

### 工作区数据结构

```json
{
  "id": "b8a7f6c2-d1e2-45a3-b6c7-d8e9f0a1b2c3",
  "name": "后端项目",
  "path": "C:/Users/Administrator/backend",
  "shell": "powershell",
  "description": "主后端服务",
  "createdAt": "2026-03-31T10:00:00.000Z",
  "updatedAt": "2026-03-31T12:00:00.000Z"
}
```

**字段说明：**
- `id`：UUID 格式的唯一标识符
- `name`：工作区显示名称
- `path`：工作区绝对路径（使用正斜杠或反斜杠均可）
- `shell`：终端类型，可选值：`powershell`（默认）、`git-bash`、`cmd`
- `description`：可选的描述信息
- `createdAt`：创建时间（ISO 8601 格式）
- `updatedAt`：最后更新时间（ISO 8601 格式）

### Shell 类型映射

| shell 值 | Windows 命令 | 说明 | 版本要求 |
|----------|--------------|------|----------|
| `powershell` | `pwsh.exe -NoExit -Command "cd '{dir}'; if ($LASTEXITCODE -eq 0) { gnc '{config}' }"` | PowerShell 7+ | 需要 pwsh.exe |
| `powershell-legacy` | `powershell.exe -NoExit -Command "cd '{dir}'; if ($LASTEXITCODE -eq 0) { gnc '{config}' }"` | Windows PowerShell 5.1 | 系统默认 |
| `git-bash` | `git-bash -l -i -c "cd '{dir}'; gnc '{config}'; exec bash"` | Git Bash | 需要安装 Git |
| `cmd` | `cmd /k "cd /d {dir} && gnc {config}"` | 命令提示符 | 系统默认 |

**注：** 使用 `powershell` 时，脚本会自动检测是否存在 `pwsh.exe`，不存在则回退到 `powershell.exe`。

### Git Bash 路径检测

脚本会按以下顺序检测 Git Bash 安装路径：
1. `%ProgramFiles%\Git\bin\bash.exe`
2. `%ProgramFiles(x86)%\Git\bin\bash.exe`
3. `%LOCALAPPDATA%\Programs\Git\bin\bash.exe`
4. 用户可通过环境变量 `GIT_BASH_PATH` 自定义

### 错误响应格式

所有 API 错误响应统一格式：

```json
{
  "error": {
    "code": "INVALID_PATH",
    "message": "路径不存在或无法访问",
    "details": {
      "field": "path",
      "value": "D:/nonexistent"
    }
  }
}
```

**错误码枚举：**

| 错误码 | 说明 | HTTP 状态码 |
|--------|------|-------------|
| `INVALID_PATH` | 路径不存在或无法访问 | 400 |
| `INVALID_PATH_FORMAT` | 路径格式错误（非绝对路径） | 400 |
| `DUPLICATE_NAME` | 工作区名称重复 | 409 |
| `DUPLICATE_PATH` | 工作区路径重复 | 409 |
| `INVALID_SHELL` | 无效的 shell 类型 | 400 |
| `SHELL_NOT_FOUND` | 指定 shell 未找到 | 400 |
| `WORKSPACE_NOT_FOUND` | 工作区不存在 | 404 |
| `INTERNAL_ERROR` | 服务器内部错误 | 500 |

---

## 前端界面设计

### 新增菜单项

在配置列表页面的导航栏中，"创建配置"按钮旁边新增"管理工作区"按钮：

```
┌─────────────────────────────────────────────────────────────────────────┐
│  Header: GNC 配置管理后台          [创建配置] [管理工作区]              │
└─────────────────────────────────────────────────────────────────────────┘
```

### 前端路由配置

新增路由：

| 路径 | 组件 | 说明 |
|------|------|------|
| `/workspaces` | WorkspaceList.vue | 工作区列表页 |
| `/workspaces/new` | WorkspaceDetail.vue | 创建工作区页 |
| `/workspaces/:id` | WorkspaceDetail.vue | 编辑工作区页 |

### 配置卡片新增按钮

每个配置卡片新增"在终端中打开"按钮：

```
┌─────────────────────────────────────────────────────────────────────────┐
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │  glm-pro                                                    ⭐ 默认│  │
│  │  glm-4.7                                                         │  │
│  │                                                                  │  │
│  │  [设为默认] [编辑] [删除] [在终端中打开]                           │  │
│  └─────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────┘
```

### 工作区选择模态框

点击"在终端中打开"后弹出：

**正常情况（有工作区）：**
```
┌─────────────────────────────────────────────────────────────────────────┐
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │  选择工作区                                                     │   │
│  ├─────────────────────────────────────────────────────────────────┤   │
│  │                                                                 │   │
│  │  ┌─────────────────────────────────────────────────────────┐   │   │
│  │  │ 📁 后端项目                                           │   │   │
│  │  │    主后端服务 - PowerShell                             │   │   │
│  │  │    C:/Users/Administrator/backend                     │   │   │
│  │  └─────────────────────────────────────────────────────────┘   │   │
│  │                                                                 │   │
│  │  ┌─────────────────────────────────────────────────────────┐   │   │
│  │  │ 📁 前端项目                                           │   │   │
│  │  │    Vue 前端项目 - Git Bash                            │   │   │
│  │  │    C:/Users/Administrator/frontend                    │   │   │
│  │  └─────────────────────────────────────────────────────────┘   │   │
│  │                                                                 │   │
│  │  [取消]                                    [打开终端]           │   │
│  │                                                                 │   │
│  └─────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────┘
```

**空列表情况：**
```
┌─────────────────────────────────────────────────────────────────────────┐
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │  选择工作区                                                     │   │
│  ├─────────────────────────────────────────────────────────────────┤   │
│  │                                                                 │   │
│  │    📋 暂无工作区                                                │   │
│  │    请先创建工作区，然后返回此处使用"在终端中打开"功能              │   │
│  │                                                                 │   │
│  │              [去管理工作区]                                     │   │
│  │                                                                 │   │
│  │                                                                 │   │
│  │  [取消]                                                       │   │
│  │                                                                 │   │
│  └─────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────┘
```

### 工作区管理页面

与配置列表页风格一致，卡片式布局：

```
┌─────────────────────────────────────────────────────────────────────────┐
│  Header: 工作区管理                             [创建工作区]              │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │  后端项目                                                         │   │
│  │  📁 C:/Users/Administrator/backend                               │   │
│  │  🛠 PowerShell | 主后端服务                                       │   │
│  │  🕐 更新于 2026-03-31 12:00                                       │   │
│  │                                                                  │   │
│  │  [编辑] [删除]                                                   │   │
│  └─────────────────────────────────────────────────────────────────┘   │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 协议处理器设计

### 协议格式

使用 URL 编码参数，格式如下：

```
gnc://claude?config={encodedConfig}&dir={encodedDir}&shell={shellType}
```

**参数说明：**
- `config`：配置名称（URL 编码）
- `dir`：工作区路径（URL 编码）
- `shell`：Shell 类型（可选，默认 `powershell`）

**示例：**
```
gnc://claude?config=glm-pro&dir=C%3A%2FUsers%2FAdministrator%2Fbackend&shell=powershell
```

### 协议 URL 编码规范

所有参数值必须使用 `encodeURIComponent()` 进行 URL 编码：

| 原始值 | 编码后值 |
|--------|----------|
| `glm-pro` | `glm-pro` |
| `测试配置` | `%E6%B5%8B%E8%AF%95%E9%85%8D%E7%BD%AE` |
| `C:/Users/Administrator/backend` | `C%3A%2FUsers%2FAdministrator%2Fbackend` |
| `D:/My Projects/app v1.2` | `D%3A%2FMy%20Projects%2Fapp%20v1.2` |

### gnc-protocol-handler.ps1 脚本

**脚本功能：**
1. 解析协议 URL 参数（URL 解码）
2. 验证参数有效性
3. 验证路径是否在工作区列表中（安全校验）
4. 根据 shell 类型生成对应的启动命令
5. 使用 `Start-Process` 打开新终端窗口
6. 执行 `cd {dir} && gnc {config}`

**Shell 启动命令映射：**

| Shell | PowerShell 启动命令 |
|-------|-------------------|
| `powershell` | `Start-Process pwsh.exe -ArgumentList '-NoExit', '-Command', "cd '{dir}'; if ($LASTEXITCODE -eq 0) { gnc '{config}' }"` |
| `powershell-legacy` | `Start-Process powershell.exe -ArgumentList '-NoExit', '-Command', "cd '{dir}'; if ($LASTEXITCODE -eq 0) { gnc '{config}' }"` |
| `git-bash` | 自动检测 Git Bash 路径，然后 `Start-Process $gitBashPath -ArgumentList '-l', '-i', '-c', "cd '{dir}'; gnc '{config}'; exec bash"` |
| `cmd` | `Start-Process cmd.exe -ArgumentList '/k', "cd /d {dir} && gnc {config}"` |

**PowerShell 版本检测逻辑：**
```powershell
# 检测 PowerShell 7+ 是否可用
$pwshExe = Get-Command pwsh.exe -ErrorAction SilentlyContinue
if ($pwshExe) {
    # 使用 pwsh.exe
} else {
    # 回退到 powershell.exe
}
```

**Git Bash 路径检测逻辑：**
```powershell
# 按顺序检测 Git Bash 路径
$gitBashPaths = @(
    "$env:ProgramFiles\Git\bin\bash.exe",
    "${env:ProgramFiles(x86)}\Git\bin\bash.exe",
    "$env:LOCALAPPDATA\Programs\Git\bin\bash.exe",
    $env:GIT_BASH_PATH  # 用户自定义
)

$gitBashPath = $gitBashPaths | Where-Object { Test-Path $_ } | Select-Object -First 1
```

### 安全性校验

为防止路径遍历攻击，协议处理器必须验证目标路径是否在工作区列表中：

```powershell
# 读取所有工作区
$workspaceDir = "$env:USERPROFILE\.gnc\workspaces"
$workspaces = Get-ChildItem $workspaceDir -Filter "*.json" | ForEach-Object {
    $content = Get-Content $_.FullName | ConvertFrom-Json
    $content.path
}

# 验证路径
if ($targetPath -notin $workspaces) {
    Write-Error "无效的工作区路径"
    exit 1
}
```

### 注册表注册

**注册表键路径：**
```
HKEY_CLASSES_ROOT\gnc\shell\open\command
```

**注册表值：**
```
默认值: powershell.exe -ExecutionPolicy Bypass -WindowStyle Hidden -File "C:\Users\Administrator\.gnc\scripts\gnc-protocol-handler.ps1" "%1"
```

**完整注册表结构：**
```
HKEY_CLASSES_ROOT\gnc\
  (Default) = "URL:GNC Protocol"
  URL Protocol = ""

HKEY_CLASSES_ROOT\gnc\shell\open\command\
  (Default) = "powershell.exe -ExecutionPolicy Bypass -WindowStyle Hidden -File \"C:\Users\Administrator\.gnc\scripts\gnc-protocol-handler.ps1\" \"%1\""
```

### 首次检测逻辑

**检测触发时机：**
- `gnc web` 启动时检查注册表键是否存在
- 用户点击"在终端中打开"按钮时检测（前端调用 API 检测）

**未注册时提示：**
```
⚠️ 首次使用"在终端中打开"功能需要注册协议

请以管理员身份运行以下命令：
  gnc register

或者手动运行：
  PowerShell (管理员) > & "$env:USERPROFILE\.gnc\scripts\register-protocol.ps1"
```

**gnc register 命令：**
- 检测是否以管理员权限运行
- 检测脚本文件是否存在
- 写入注册表
- 显示注册成功/失败信息

---

## 错误处理与边界情况

### 路径校验规则

创建工作区时路径必须满足：
- 必须是绝对路径（以 `C:\`、`D:\`、`/`、`~` 开头）
- 路径必须存在且可访问
- 支持正斜杠 `/` 和反斜杠 `\`（后端统一转换为正斜杠存储）
- 不允许包含 `..`（防止路径遍历）

### Shell 类型校验

仅允许：`powershell`、`powershell-legacy`、`git-bash`、`cmd`
- 默认值：`powershell`
- Git Bash 路径检测：如果选择 `git-bash`，验证 Git 是否安装

### 工作区数量限制

- 无硬性数量限制
- 但建议用户不超过 20 个（性能考虑）

### 协议注册失败处理

- 注册失败时提供详细的错误信息
- 提供手动注册的详细步骤
- 提供注册表清理命令（`gnc unregister`）

### 终端打开失败处理

- 路径不存在：协议处理器显示错误对话框
- Shell 未找到：显示错误提示并建议使用其他 shell
- 配置不存在：显示错误提示

### 空工作区列表处理

- 显示引导提示
- 提供"去管理工作区"快捷按钮
- 阻止"打开终端"操作

---

## 开发优先级

建议的开发顺序：

**Phase 1：工作区管理（核心）**
1. 后端工作区 CRUD API
2. 前端工作区管理页面
3. 工作区卡片组件
4. 前端路由配置

**Phase 2：终端打开功能**
1. 配置卡片新增"在终端中打开"按钮
2. 工作区选择模态框组件
3. 协议链接生成与跳转（URL 编码处理）
4. 空工作区列表处理

**Phase 3：协议处理器**
1. 创建 `gnc-protocol-handler.ps1` 脚本
2. 实现 `gnc register` 命令
3. 实现 `gnc unregister` 命令
4. 首次使用检测逻辑
5. API 端点：`GET /api/protocol-registered` 检测是否已注册

**Phase 4：测试与优化**
1. 单元测试（API）
2. E2E 测试（前端交互）
3. 协议处理器测试
4. 跨平台兼容性验证（仅 Windows）

---

## 技术栈总结

| 层级 | 技术 | 说明 |
|------|------|------|
| 前端框架 | Vue 3 | 组合式 API |
| 路由 | Vue Router | 新增工作区管理路由 |
| 组件 | 自定义组件 | WorkspaceCard、WorkspaceSelector、OpenTerminalButton |
| 后端框架 | Express | RESTful API |
| 文件存储 | JSON 文件 | `~/.gnc/workspaces/` 目录 |
| UUID 生成 | crypto.randomUUID() | 生成唯一 ID |
| 协议处理 | PowerShell | 独立脚本 |
| 注册表 | Windows Registry | 协议关联 |
| URL 编码 | encodeURIComponent | 前端参数编码 |
| URL 解码 | [System.Net.WebUtility]::UrlDecode | 后端参数解码 |

---

## 约束与假设

- 功能仅在 Windows 系统上可用
- 协议注册需要管理员权限
- Git Bash 自动检测常见安装路径，也支持环境变量自定义
- PowerShell 优先使用 pwsh.exe（PowerShell 7+），不存在则回退到 powershell.exe
- 配置文件存储在 `~/.gnc/configs/` 目录
- 工作区文件存储在 `~/.gnc/workspaces/` 目录
- 协议处理器会验证路径是否在工作区列表中（安全校验）