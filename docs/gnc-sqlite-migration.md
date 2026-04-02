# GNC SQLite 存储迁移指南

## 概述

GNC 已将配置和工作区管理从 JSON 文件迁移到 SQLite 数据库。本指南帮助您完成迁移。

## 迁移前准备

1. **备份现有配置**
   ```bash
   # Windows
   xcopy C:\Users\<用户>\.gnc\configs C:\Users\<用户>\.gnc\configs.backup /E /I
   xcopy C:\Users\<用户>\.gnc\workspaces C:\Users\<用户>\.gnc\workspaces.backup /E /I
   
   # Linux/macOS
   cp -r ~/.gnc/configs ~/.gnc/configs.backup
   cp -r ~/.gnc/workspaces ~/.gnc/workspaces.backup
   ```

2. **确认依赖已安装**
   ```bash
   cd cli
   pnpm install
   ```

## 执行迁移

### 自动迁移配置

```bash
# 方式一：使用 npm script
npm run migrate

# 方式二：直接运行脚本
node cli/src/scripts/migrate-configs.mjs
```

### 迁移内容

迁移脚本会：
- ✅ 扫描 `~/.gnc/configs/` 目录
- ✅ 提取 API 配置信息
- ✅ 导入到 SQLite 数据库
- ⏭️ 跳过 `notifications.json`
- ⏭️ 跳过已存在的配置

### 迁移输出示例

```
🔍 扫描配置目录: C:\Users\Administrator\.gnc\configs
⏭️  跳过: notifications.json
✅ 已迁移: glm-pro (智谱 GLM glm-4.7)
✅ 已迁移: glm-lite (智谱 GLM glm-4-flash)
✅ 已迁移: bailian (阿里百炼 qwen-plus)

📊 迁移统计:
   成功: 3
   跳过: 1
   失败: 0

✨ 迁移完成！
```

## 迁移后验证

### 1. 检查配置数量

使用 SQLite 命令行工具：

```bash
# Windows
sqlite3 C:\Users\<用户>\.gnc\data\gnc.db "SELECT name FROM configs;"

# Linux/macOS
sqlite3 ~/.gnc/data/gnc.db "SELECT name FROM configs;"
```

预期输出：
```
glm-pro
glm-lite
bailian
```

### 2. 验证配置内容

```bash
# 查询特定配置的详细信息
sqlite3 C:\Users\<用户>\.gnc\data\gnc.db "SELECT name, display_name, base_url FROM configs WHERE name='glm-pro';"
```

### 3. 启动 Claude Code 验证

在您的工作区运行：

```bash
gnc start
```

如果配置正确，Claude Code 应该能正常启动并使用选定的配置。

## 数据库位置

| 平台 | 数据库路径 |
|------|-----------|
| Windows | `C:\Users\<用户>\.gnc\data\gnc.db` |
| Linux | `~/.gnc/data/gnc.db` |
| macOS | `~/.gnc/data/gnc.db` |

## 数据库结构

### configs 表

存储服务提供商配置：

| 字段 | 说明 |
|------|------|
| id | 服务提供商ID (如 "glm", "openai") |
| name | 配置唯一标识 (如 "glm-pro") |
| display_name | 显示名称 (如 "智谱 GLM-4 Pro") |
| website | 官网链接 |
| auth_token | API 密钥 |
| base_url | API 端点 |
| haiku_model | Haiku 模型名称 |
| opus_model | Opus 模型名称 |
| sonnet_model | Sonnet 模型名称 |
| reasoning_model | 推理模型名称 |
| default_model | 默认模型名称 |

### workspaces 表

存储工作区配置：

| 字段 | 说明 |
|------|------|
| id | UUID 主键 |
| name | 工作区名称 |
| path | 工作区路径（唯一） |
| shell | Shell 类型 (powershell/bash/zsh) |
| description | 描述 |
| config_name | 关联的配置名称 |
| is_active | 是否激活 (0/1) |

### default_config 表

存储当前默认配置：

| 字段 | 说明 |
|------|------|
| id | 固定为 1 |
| config_name | 默认配置名称 |

## 回滚

如需回滚到 JSON 文件：

```bash
# Windows
xcopy C:\Users\<用户>\.gnc\configs.backup\* C:\Users\<用户>\.gnc\configs\ /E /I /Y
xcopy C:\Users\<用户>\.gnc\workspaces.backup\* C:\Users\<用户>\.gnc\workspaces\ /E /I /Y
del C:\Users\<用户>\.gnc\data\gnc.db

# Linux/macOS
cp -r ~/.gnc/configs.backup/* ~/.gnc/configs/
cp -r ~/.gnc/workspaces.backup/* ~/.gnc/workspaces/
rm ~/.gnc/data/gnc.db
```

## 故障排除

### 问题 1：迁移失败 - JSON 格式错误

**错误信息：** `SyntaxError: Unexpected token...`

**解决方案：** 检查并修复 JSON 文件格式

```bash
# 使用 jq 验证 JSON 格式
cat ~/.gnc/configs/your-config.json | jq .
```

### 问题 2：迁移失败 - 配置已存在

**错误信息：** `⚠️ 已存在，跳过: config-name`

**说明：** 该配置已在数据库中，脚本会跳过以避免重复。

### 问题 3：找不到配置

**错误信息：** `配置不存在: xxx`

**解决方案：** 检查数据库中的配置

```bash
sqlite3 ~/.gnc/data/gnc.db "SELECT name FROM configs;"
```

### 问题 4：数据库锁定

**错误信息：** `database is locked`

**解决方案：** 确保没有其他程序正在访问数据库

```bash
# Windows
# 检查是否有 gnc 相关进程正在运行
tasklist | findstr gnc

# Linux/macOS
ps aux | grep gnc
```

## 高级用法

### 直接操作数据库

```bash
# 打开数据库
sqlite3 ~/.gnc/data/gnc.db

# 查看所有配置
SELECT * FROM configs;

# 查看默认配置
SELECT c.* FROM configs c
INNER JOIN default_config d ON c.name = d.config_name;

# 查看所有工作区
SELECT * FROM workspaces;
```

### 手动添加配置

```sql
INSERT INTO configs (
  id, name, display_name, auth_token, base_url, default_model
) VALUES (
  'custom', 'my-config', 'My Custom Config',
  'your-api-token', 'https://api.example.com', 'custom-model'
);
```

### 更新配置

```sql
UPDATE configs SET
  auth_token = 'new-token',
  base_url = 'new-url'
WHERE name = 'my-config';
```

## 技术支持

如遇到问题，请：

1. 检查本文档的故障排除部分
2. 查看 GitHub Issues
3. 提交新的 Issue 并包含：
   - 错误信息
   - 操作系统版本
   - Node.js 版本 (`node --version`)
   - 复现步骤

---

**迁移愉快！** 🎉
