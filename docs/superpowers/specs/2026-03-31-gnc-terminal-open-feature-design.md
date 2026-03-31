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
| `GET` | `/api/workspaces` | 获取所有工作区 | `200: [{id, name, path, shell, description, createdAt}]` | `500` |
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
  "createdAt": "2026-03-31T10:00:00.000Z"
}
```

### Shell 类型映射

| shell 值 | Windows 命令 | 说明 |
|----------|--------------|------|
| `powershell` | `pwsh.exe -NoExit -Command "cd {dir}; gnc {config}"` | PowerShell |
| `git-bash` | `"C:\Program Files\Git\bin\bash.exe" -l -i -c "cd {dir}; gnc {config}; exec bash"` | Git Bash |
| `cmd` | `cmd /k "cd /d {dir} && gnc {config}"` | 命令提示符 |

---

## 前端界面设计

### 新增菜单项

在配置列表页面的导航栏中，"创建配置"按钮旁边新增"管理工作区"按钮：

```
┌─────────────────────────────────────────────────────────────────────────┐
│  Header: GNC 配置管理后台          [创建配置] [管理工作区]              │
└─────────────────────────────────────────────────────────────────────────┘
```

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
│  │                                                                  │   │
│  │  [编辑] [删除]                                                   │   │
│  └─────────────────────────────────────────────────────────────────┘   │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 协议处理器设计

### 协议格式

```
gnc://claude/config={configName}/dir={workspacePath}/shell={shellType}
```

示例：
```
gnc://claude/config=glm-pro/dir=C:/Users/Administrator/backend/shell=powershell
```

### gnc-protocol-handler.ps1 脚本

**脚本功能：**
1. 解析协议 URL 参数
2. 根据 shell 类型生成对应的启动命令
3. 使用 `Start-Process` 打开新终端窗口
4. 执行 `cd {dir} && gnc {config}`

**Shell 启动命令映射：**

| Shell | PowerShell 启动命令 |
|-------|-------------------|
| `powershell` | `Start-Process pwsh.exe -ArgumentList '-NoExit', '-Command', "cd '{dir}'; gnc {config}"` |
| `git-bash` | `Start-Process "C:\Program Files\Git\bin\bash.exe" -ArgumentList '-l', '-i', '-c', "cd '{dir}'; gnc {config}; exec bash"` |
| `cmd` | `Start-Process cmd.exe -ArgumentList '/k', "cd /d {dir} && gnc {config}"` |

### 注册表注册

**注册表键路径：**
```
HKEY_CLASSES_ROOT\gnc\shell\open\command
```

**注册表值：**
```
默认值: powershell.exe -ExecutionPolicy Bypass -File "C:\Users\Administrator\.gnc\scripts\gnc-protocol-handler.ps1" "%1"
```

**首次检测逻辑：**
- `gnc web` 启动时检查注册表键是否存在
- 不存在则显示提示：**"首次使用'在终端中打开'功能需要注册协议，请以管理员身份运行: gnc register"**
- 提供 `gnc register` 命令自动执行注册

---

## 错误处理与边界情况

### 路径校验规则

创建工作区时路径必须满足：
- 必须是绝对路径
- 路径必须存在且可访问
- 支持正斜杠 `/` 和反斜杠 `\`

### Shell 类型校验

仅允许：`powershell`、`git-bash`、`cmd`
- 默认值：`powershell`
- Git Bash 路径检测：如果选择 `git-bash`，验证 Git 是否安装在默认路径

### 工作区数量限制

- 无硬性数量限制
- 但建议用户不超过 20 个（性能考虑）

### 协议注册失败处理

- 注册失败时提供详细的错误信息
- 提供手动注册的详细步骤

### 终端打开失败处理

- 路径不存在：显示错误提示
- Shell 未找到：显示错误提示并建议使用其他 shell
- 配置不存在：显示错误提示

---

## 开发优先级

建议的开发顺序：

**Phase 1：工作区管理（核心）**
1. 后端工作区 CRUD API
2. 前端工作区管理页面
3. 工作区卡片组件

**Phase 2：终端打开功能**
1. 配置卡片新增"在终端中打开"按钮
2. 工作区选择模态框组件
3. 协议链接生成与跳转

**Phase 3：协议处理器**
1. 创建 `gnc-protocol-handler.ps1` 脚本
2. 实现 `gnc register` 命令
3. 首次使用检测逻辑

**Phase 4：测试与优化**
1. 单元测试（API）
2. E2E 测试（前端交互）
3. 协议处理器测试
4. 跨平台兼容性验证

---

## 技术栈总结

| 层级 | 技术 | 说明 |
|------|------|------|
| 前端框架 | Vue 3 | 组合式 API |
| 路由 | Vue Router | 新增工作区管理路由 |
| 组件 | 自定义组件 | WorkspaceCard、WorkspaceSelector、OpenTerminalButton |
| 后端框架 | Express | RESTful API |
| 文件存储 | JSON 文件 | `~/.gnc/workspaces/` 目录 |
| 协议处理 | PowerShell | 独立脚本 |
| 注册表 | Windows Registry | 协议关联 |

---

## 约束与假设

- 功能仅在 Windows 系统上可用
- 协议注册需要管理员权限
- Git Bash 必须安装在默认路径 `C:\Program Files\Git\bin\bash.exe`
- PowerShell 使用系统默认的 `pwsh.exe`（PowerShell 7+）或 `powershell.exe`（Windows PowerShell）
- 配置文件存储在 `~/.gnc/configs/` 目录