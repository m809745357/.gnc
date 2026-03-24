# GNC 配置管理系统

集中管理 Claude Code 的多个配置文件，支持快速切换不同工作环境。

## 📁 目录结构

```
~/.gnc/
├── configs/              # 配置文件目录
│   ├── glm.json         # GLM 模型配置
│   ├── glm-pro.json     # GLM-Pro 模型配置
│   ├── default.json     # 默认 Claude Sonnet 配置
│   └── ...              # 其他配置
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

## 📖 命令详解

| 命令 | 说明 |
|------|------|
| `gnc` | 使用默认配置启动 Claude |
| `gnc <配置名>` | 使用指定配置启动 Claude |
| `gnc list` | 列出所有可用配置 |
| `gnc use <配置名>` | 设置默认配置 |
| `gnc help` | 显示帮助信息 |

## 💡 工作流程

1. **查看可用配置**：`gnc list`
2. **临时使用配置**：`gnc glm-pro`
3. **设置默认配置**：`gnc use glm-pro`
4. **使用默认配置**：直接 `gnc`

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
