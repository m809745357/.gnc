# GNC 配置管理系统

集中管理 Claude Code 的多个配置文件，支持快速切换不同工作环境。

## 📁 目录结构

```
~/.gnc/
├── configs/              # 配置文件目录
│   ├── notifications.json  # 通知系统配置
│   ├── glm.json         # GLM 模型配置
│   ├── glm-pro.json     # GLM-Pro 模型配置
│   ├── default.json     # 默认 Claude Sonnet 配置
│   └── ...              # 其他配置
├── scripts/              # PowerShell 脚本
│   ├── notify-hook.ps1       # Claude Code Hook Handler
│   ├── system-toast.ps1      # 系统通知脚本
│   ├── desktop-toast.ps1     # 桌面弹窗脚本
│   ├── play-sound.ps1        # 声音播放脚本
│   └── ...                   # 其他脚本
├── sounds/               # 提示音目录（用户数据，不提交到 git）
│   └── README.txt
├── web/                  # Web 管理后台
│   ├── server/             # Express 后端
│   │   ├── src/
│   │   │   ├── routes/
│   │   │   │   ├── config.js       # 配置管理 API
│   │   │   │   ├── workspace.js   # 工作区 API
│   │   │   │   └── notification.js # 通知 API
│   │   │   └── utils/
│   │   │       └── websocket.js   # WebSocket 服务
│   │   └── tests/
│   │       └── notification.test.js
│   └── client/             # Vue 3 前端
│       ├── src/
│       │   ├── views/
│       │   │   └── NotificationSettings.vue  # 通知设置页面
│       │   ├── components/
│       │   │   └── NotificationToast.vue     # 通知 Toast 组件
│       │   ├── composables/
│       │   │   └── useWebSocket.js           # WebSocket 管理
│       │   └── api/
│       │       └── notification.js           # 通知 API
│       └── dist/           # 构建产物
├── gnc.sh              # Bash 脚本
├── gnc.ps1             # PowerShell 脚本
├── default             # 当前默认配置名称
└── README.md           # 说明文档
```

## 🚀 快速开始

### 1. 安装

#### Windows (PowerShell)

```powershell
# 添加到 PowerShell 配置文件（如果还没配置）
Add-Content -Path $PROFILE -Value 'function gnc { & "$env:USERPROFILE\.gnc\gnc.ps1" @args }'

# 重新加载配置
. $PROFILE
```

#### Windows (Git Bash / MSYS)

```bash
# 添加到 ~/.bashrc
echo 'alias gnc="bash ~/.gnc/gnc.sh"' >> ~/.bashrc

# 重新加载配置
source ~/.bashrc
```

### 2. 基本使用

```bash
# 查看所有可用配置
gnc list

# 使用指定配置启动
gnc glm-pro

# 设置默认配置
gnc use glm-pro

# 使用默认配置启动
gnc
```

## 🔔 通知系统

GNC 支持多渠道实时通知，基于 Claude Code hooks 自动推送通知。

### 支持的渠道

| 渠道 | 说明 |
|------|------|
| 系统通知 | Windows 原生 Toast 通知 |
| 桌面弹窗 | 自定义 WPF 弹窗 |
| Web 推送 | Web 界面实时显示 |

### 支持的事件

| 事件 | 说明 |
|------|------|
| 用户发送消息 | `user-prompt-submit` |
| 工具开始执行 | `tool-use-start` |
| 工具执行完成 | `tool-use-end` |
| Claude 通知 | `notification` |
| 任务完成 | `stop` |

### 启动 Web 管理后台

```bash
# 方式一：使用 gnc 命令（推荐）
gnc web

# 方式二：手动启动
cd ~/.gnc/web/server && npm start
```

启动后访问 http://localhost:3000 进入 Web 管理后台，可在"通知设置"页面配置通知行为。

### 配置 Claude Code Hooks

在 Claude Code 配置文件（`~/.claude/settings.json` 或项目级配置）中添加：

```json
{
  "hooks": {
    "user-prompt-submit": "powershell -File \"$USERPROFILE\\.gnc\\scripts\\notify-hook.ps1\" -Event user-prompt-submit -Workspace \"$CLAUDE_WORKSPACE\"",
    "tool-use-start": "powershell -File \"$USERPROFILE\\.gnc\\scripts\\notify-hook.ps1\" -Event tool-use-start -Workspace \"$CLAUDE_WORKSPACE\"",
    "tool-use-end": "powershell -File \"$USERPROFILE\\.gnc\\scripts\\notify-hook.ps1\" -Event tool-use-end -Workspace \"$CLAUDE_WORKSPACE\"",
    "notification": "powershell -File \"$USERPROFILE\\.gnc\\scripts\\notify-hook.ps1\" -Event notification -Workspace \"$CLAUDE_WORKSPACE\" -Message \"$CLAUDE_NOTIFICATION\"",
    "stop": "powershell -File \"$USERPROFILE\\.gnc\\scripts\\notify-hook.ps1\" -Event stop -Workspace \"$CLAUDE_WORKSPACE\""
  }
}
```

### 安装 BurntToast（可选，推荐）

```powershell
Install-Module -Name BurntToast -Scope CurrentUser -Force
```

## 📖 命令详解

| 命令 | 说明 |
|------|------|
| `gnc` | 使用默认配置启动 Claude |
| `gnc <配置名>` | 使用指定配置启动 Claude |
| `gnc list` | 列出所有可用配置 |
| `gnc use <配置名>` | 设置默认配置 |
| `gnc help` | 显示帮助信息 |

## 💡 工作流程

### 配置切换流程
1. 查看可用配置：`gnc list`
2. 临时使用配置：`gnc glm-pro`
3. 设置默认配置：`gnc use glm-pro`
4. 使用默认配置：直接 `gnc`

### 通知系统工作流程
1. 启动 Web 服务：`gnc web`
2. 配置通知行为：在 Web 界面"通知设置"页面
3. 配置 Claude Code hooks：在配置文件中添加 hooks
4. 开始使用：Claude Code 事件触发时自动收到通知

## 🔧 添加自定义配置

在 `~/.gnc/configs/` 目录下创建新的 JSON 文件：

```json
{
  "$schema": "https://json.schemastore.org/claude-code-settings.json",
  "model": "your-model-name",
  "appendSystemPrompt": "Your custom prompt",
  "env": {
    "CLAUDE_CONFIG": "your-config-name"
  }
}
```

然后使用 `gnc your-config-name` 即可。

## 📋 可用配置

### glm (默认)
使用智谱 AI 的 GLM 模型

### glm-pro
使用智谱 AI 的 GLM-Pro 模型

### default
使用 Anthropic 的 Claude Sonnet 模型

## 🎯 最佳实践

- **为不同场景配置不同环境**：如 `glm` 用于日常开发，`glm-pro` 用于复杂任务
- **设置常用配置为默认**：使用 `gnc use` 命令
- **配置命名规范**：使用有意义的名称，如 `backend`, `frontend`, `mobile` 等

## 🔄 默认配置管理

默认配置保存在 `~/.gnc/default` 文件中：

```bash
# 查看当前默认配置
cat ~/.gnc/default

# 修改默认配置
gnc use glm-pro
```
