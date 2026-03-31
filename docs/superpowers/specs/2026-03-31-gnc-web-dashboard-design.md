# GNC Web 管理后台设计文档

## 概述

为 GNC 配置管理系统添加 Web 管理后台，提供可视化界面管理 Claude Code 配置文件。

## 项目结构

```
~/.gnc/
├── web/                    # Web 管理后台（新增）
│   ├── server/             # Express 后端
│   │   ├── package.json
│   │   ├── src/
│   │   │   ├── index.js    # 入口 & API
│   │   │   └── routes/
│   │   │       └── config.js
│   │   └── ...
│   ├── client/             # Vue 3 前端
│   │   ├── package.json
│   │   ├── vite.config.js
│   │   ├── src/
│   │   │   ├── App.vue
│   │   │   ├── views/
│   │   │   │   ├── ConfigList.vue    # 配置列表页
│   │   │   │   ├── ConfigDetail.vue  # 配置详情页
│   │   │   ├── components/
│   │   │   │   ├── ConfigCard.vue    # 配置卡片
│   │   │   │   ├── ConfigEditor.vue  # 编辑器
│   │   │   │   ├── ConfirmModal.vue  # 确认弹窗
│   │   │   ├── api/
│   │   │   │   └── config.js         # API 调用
│   │   ├── dist/           # 构建产物（Express 静态托管）
│   │   └── ...
│   ├── package.json        # 根级（统一安装）
│   └── README.md
│
├── configs/                # 配置文件目录（现有）
├── gnc.sh / gnc.ps1        # 脚本（现有）
├── default                 # 默认配置标记（现有）
└── README.md
```

## API 设计

### 接口列表

| 方法 | 路径 | 说明 | 请求/响应 |
|------|------|------|----------|
| `GET` | `/api/configs` | 获取所有配置列表 | 返回: `[{name, model, isDefault}]` |
| `GET` | `/api/configs/:name` | 获取单个配置详情 | 返回: `{完整配置JSON内容}` |
| `PUT` | `/api/configs/:name` | 更新配置内容 | Body: `{配置JSON}` |
| `POST` | `/api/configs` | 创建新配置 | Body: `{name, content}` |
| `DELETE` | `/api/configs/:name` | 删除配置 | 无 Body |
| `PUT` | `/api/default` | 设置默认配置 | Body: `{name}` |
| `GET` | `/api/default` | 获取当前默认配置 | 返回: `{name}` |

### 示例响应

**获取配置列表：**
```json
[
  {"name": "glm-pro", "model": "glm-4.7", "isDefault": true},
  {"name": "glm-lite", "model": "glm-4-flash", "isDefault": false},
  {"name": "bailian", "model": "qwen-plus", "isDefault": false}
]
```

**获取配置详情：**
```json
{
  "$schema": "...",
  "model": "glm-4.7",
  "env": {...},
  "permissions": {...}
}
```

## 前端界面设计

### 页面布局

采用 Dashboard 风格，深色主题，卡片式布局。

```
┌─────────────────────────────────────────────────────────┐
│  Header: GNC 配置管理后台                    [创建配置]  │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐     │
│  │  glm-pro    │  │  glm-lite   │  │  bailian    │     │
│  │  ⭐ 默认    │  │             │  │             │     │
│  │  glm-4.7    │  │  glm-4-flash│  │  qwen-plus  │     │
│  │             │  │             │  │             │     │
│  │ [设为默认]  │  │ [设为默认]  │  │ [设为默认]  │     │
│  │ [编辑]      │  │ [编辑]      │  │ [编辑]      │     │
│  │ [删除]      │  │ [删除]      │  │ [删除]      │     │
│  └─────────────┘  └─────────────┘  └─────────────┘     │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

### 配置卡片组件

每个卡片包含：
- **配置名称** - 主标题
- **默认标记** - ⭐ 图标 + "默认"文字（仅当前默认配置显示）
- **模型信息** - 显示 `model` 字段值
- **操作按钮** - 设为默认、编辑、删除

### 编辑/创建页面

点击"编辑"或"创建配置"后进入详情页：

```
┌─────────────────────────────────────────────────────────┐
│  编辑配置: glm-pro                          [保存] [返回]│
├─────────────────────────────────────────────────────────┤
│                                                         │
│  配置名称: [glm-pro          ]                          │
│                                                         │
│  ┌─────────────────────────────────────────────────┐   │
│  │  JSON 编辑器                                    │   │
│  │  {                                               │   │
│  │    "$schema": "...",                             │   │
│  │    "model": "glm-4.7",                           │   │
│  │    "env": {...}                                  │   │
│  │  }                                               │   │
│  └─────────────────────────────────────────────────┘   │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

### 视觉风格

- **主题色**：深色背景（#1a1a2e），卡片微亮（#16213e）
- **高亮色**：青色/蓝绿色（#0f4c75）用于按钮和强调
- **默认标记**：金色星星 ⭐
- **响应式**：卡片网格自适应，移动端单列

## 数据流与交互逻辑

### 数据流

```
┌─────────────┐     HTTP API      ┌─────────────┐     文件读写     ┌─────────────┐
│  Vue 前端   │  ───────────────> │  Express    │  ─────────────> │  configs/   │
│             │  <─────────────── │  后端       │  <───────────── │  JSON 文件  │
└─────────────┘     JSON 响应     └─────────────┘     文件内容     └─────────────┘
     用户操作                            API 处理                      配置存储
```

### 交互逻辑

**查看配置列表：**
- 页面加载时自动调用 `GET /api/configs`
- 显示所有配置卡片，标记默认配置

**设为默认：**
- 点击"设为默认"按钮
- 调用 `PUT /api/default` → 更新 `~/.gnc/default` 文件
- 刷新列表，更新 ⭐ 标记位置

**编辑配置：**
- 点击"编辑" → 调用 `GET /api/configs/:name` 获取详情
- 进入编辑页，JSON 内容可编辑
- 点击"保存" → 调用 `PUT /api/configs/:name` 更新文件
- 保存成功后返回列表页

**创建配置：**
- 点击"创建配置" → 进入空编辑页
- 输入名称、编辑 JSON 内容
- 点击"保存" → 调用 `POST /api/configs` 创建文件
- 成功后返回列表，新卡片出现

**删除配置：**
- 点击"删除" → 弹出确认弹窗
- 确认后调用 `DELETE /api/configs/:name`
- 删除成功，卡片从列表消失
- 若删除的是默认配置，自动重置默认为 `glm`

### 错误处理

- API 失败时显示 Toast 提示（如"删除失败：文件不存在"）
- JSON 编辑时实时校验语法，格式错误时禁止保存
- 删除默认配置时提示"当前默认配置，删除后将重置为 glm"

## 启动集成与部署

### 启动方式

**方式一：独立启动**
```bash
cd ~/.gnc/web
npm install        # 首次安装依赖
npm run build      # 构建前端
npm start          # 启动服务，访问 http://localhost:3000
```

**方式二：集成到 gnc 命令**
修改 `gnc.sh` / `gnc.ps1`，添加 `web` 子命令：
```bash
gnc web            # 一键启动 Web 管理后台
gnc web --port 8080  # 指定端口
```

脚本逻辑：
- 检查 `web/` 目录是否存在
- 执行 `cd ~/.gnc/web && npm start`
- 自动打开浏览器访问 `http://localhost:3000`

### Express 服务配置

```javascript
// server/src/index.js
const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// 静态托管前端构建产物
app.use(express.static(path.join(__dirname, '../../client/dist')));

// API 路由
app.use('/api', require('./routes/config'));

// 所有其他请求返回前端页面（SPA 路由支持）
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../../client/dist/index.html'));
});

app.listen(PORT, () => {
  console.log(`GNC Web 管理后台已启动: http://localhost:${PORT}`);
});
```

### package.json 脚本

```json
{
  "scripts": {
    "install:server": "cd server && npm install",
    "install:client": "cd client && npm install",
    "install:all": "npm run install:server && npm run install:client",
    "build": "cd client && npm run build",
    "start": "cd server && npm start",
    "dev": "concurrently \"cd server && npm run dev\" \"cd client && npm run dev\"",
    "open": "npm start && open http://localhost:3000"
  }
}
```

### 端口配置

- 默认端口：`3000`
- 可通过环境变量 `PORT` 自定义
- `gnc web --port 8080` 可指定端口

## 技术栈总结

| 层级 | 技术 | 说明 |
|------|------|------|
| 前端框架 | Vue 3 | 组合式 API |
| 前端构建 | Vite | 快速开发与构建 |
| 前端样式 | Tailwind CSS | CDN 或本地引入 |
| 后端框架 | Express | RESTful API |
| 运行环境 | Node.js | 使用现有 nvmd/node 环境 |
| 数据存储 | JSON 文件 | 现有 configs/ 目录 |

## 约束与假设

- 服务仅本地运行，无身份验证需求
- 配置文件数量较少（< 20），无需分页
- JSON 文件体积小，直接读写无性能问题
- 单用户场景，无并发冲突风险