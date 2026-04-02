# GNC CLI 跨平台迁移设计文档

**日期**: 2026-04-02
**作者**: AI Assistant
**状态**: 已批准

---

## 1. 概述

### 1.1 目标

将 GNC 配置管理工具从 PowerShell 脚本迁移到 Node.js (ES Modules)，实现跨平台支持（Windows/Linux/macOS 同等重要）。

### 1.2 范围

- 迁移所有核心功能：配置管理、Web 启动、代理服务器、协议注册、通知系统
- 使用 pnpm workspace 管理 monorepo（CLI + Web）
- 采用平台抽象层架构，确保三平台同等支持
- 保留原有 ps1/sh 脚本作为后备方案

### 1.3 约束

- 不使用表情符号
- 无表情符号，保持专业输出
- 必须完全跨平台
- 必须与现有 Web 项目集成

---

## 2. 技术栈

| 层级 | 技术 | 说明 |
|------|------|------|
| 运行时 | Node.js 18+ | ES Modules 支持 |
| 包管理 | pnpm | Workspace monorepo |
| 构建工具 | Vite | 库模式打包 |
| CLI 框架 | Commander | 参数解析 |
| 终端输出 | Chalk | 彩色输出 |
| 系统通知 | node-notifier | 跨平台通知 |
| 声音播放 | play-sound | 跨平台声音 |

---

## 3. 架构设计

### 3.1 Monorepo 结构

```
~/.gnc/
├── package.json                 # workspace 根配置
├── pnpm-workspace.yaml          # packages: ['cli', 'web/*']
├── tsconfig.json                # TypeScript 配置（可选）
│
├── cli/                         # @gnc/cli 包（新）
│   ├── package.json             # "bin": { "gnc": "./dist/gnc.mjs" }
│   ├── vite.config.js           # 库模式打包配置
│   ├── src/
│   │   ├── index.mjs            # CLI 入口（参数解析）
│   │   ├── commands/            # 命令实现
│   │   │   ├── config.mjs       # 配置管理命令
│   │   │   ├── web.mjs          # Web 启动命令
│   │   │   ├── proxy.mjs        # 代理管理命令
│   │   │   └── protocol.mjs     # 协议注册命令
│   │   ├── platform/            # 平台抽象层
│   │   │   ├── index.mjs        # 平台选择器
│   │   │   ├── interface.mjs    # 平台接口定义
│   │   │   ├── base.mjs         # 基础实现（共享逻辑）
│   │   │   ├── windows.mjs      # Windows 实现
│   │   │   ├── linux.mjs        # Linux 实现
│   │   │   └── macos.mjs        # macOS 实现
│   │   ├── services/            # 业务服务
│   │   │   ├── config-store.mjs # 配置存储服务
│   │   │   ├── proxy-server.mjs # 代理服务器
│   │   │   └── notifier.mjs     # 通知服务
│   │   └── utils/               # 工具函数
│   │       ├── logger.mjs       # 日志工具
│   │       ├── path.mjs         # 路径处理
│   │       └── process.mjs      # 进程管理
│   └── dist/                    # 构建输出
│       └── gnc.mjs              # 可执行入口
│
├── web/                         # @gnc/web 包（保持现有）
│   ├── package.json
│   ├── server/
│   └── client/
│
├── scripts/                     # 保留原脚本（后备）
│   ├── gnc.ps1
│   ├── gnc.sh
│   └── ...
│
├── configs/                     # 配置文件目录
└── docs/
    └── superpowers/specs/       # 设计文档
```

### 3.2 依赖关系

```
CLI 入口
    |
    +-- commands (命令层)
    |       |
    |       +-- services (服务层)
    |       |
    |       +-- platform (平台抽象层)
    |               |
    |               +-- windows / linux / macos
    |
    +-- utils (工具函数)
```

### 3.3 平台抽象层

#### 接口定义

```javascript
export class PlatformInterface {
  // 协议注册
  async registerProtocol({ handlerPath })
  async unregisterProtocol()

  // 系统通知
  async notify({ title, message, type, sound })

  // 声音播放
  async playSound(soundPath)

  // 终端管理
  getDefaultShell()
  async launchTerminal({ cwd, shell, command })

  // 路径处理
  normalizePath(path)
  getConfigDir()

  // 平台信息
  getName()
  supports(feature)
}
```

#### 平台选择器

```javascript
export function createPlatform() {
  const platform = process.platform;
  switch (platform) {
    case 'win32': return new WindowsPlatform();
    case 'darwin': return new MacOSPlatform();
    default: return new LinuxPlatform();
  }
}
```

---

## 4. 核心模块设计

### 4.1 配置存储服务 (ConfigStore)

```javascript
class ConfigStore {
  async getAll()           // 获取所有配置
  async get(name)          // 获取单个配置
  async exists(name)       // 检查配置是否存在
  async getDefault()       // 获取默认配置
  async setDefault(name)   // 设置默认配置
  async writeTempConfig(config)  // 写入临时配置
}
```

### 4.2 代理服务器服务 (ProxyServer)

```javascript
class ProxyServer {
  async start()                    // 启动服务器
  async stop()                     // 停止服务器
  async handleRequest(req, res)    // 处理请求
  parseProxyUrl(url)               // 解析代理URL
  async forwardRequest(req, url)   // 转发请求
  enqueueTokenExtraction(response, url)  // 加入队列
  async processQueue()             // 处理队列
  async extractAndRecordTokens(job)      // 提取token
}
```

### 4.3 命令实现

#### ConfigCommands

- `list()` - 列出所有配置
- `use(configName)` - 设置默认配置
- `launch(configName, extraArgs)` - 启动 Claude

#### WebCommands

- `start(options)` - 启动 Web 管理后台
- `buildClient()` - 构建前端

#### ProxyCommands

- `start(options)` - 启动代理服务器
- `stop()` - 停止代理服务器

#### ProtocolCommands

- `register()` - 注册 gnc:// 协议
- `unregister()` - 注销协议

---

## 5. 跨平台协议注册

### 5.1 Windows

- **机制**: 注册表 `HKCU\Software\Classes\gnc`
- **实现**: PowerShell 命令或 Node.js `windows-shortcuts-ps`
- **命令**: `reg add` 或 `New-Item`

### 5.2 Linux

- **机制**: `.desktop` 文件 + MIME 类型关联
- **位置**: `~/.local/share/applications/gnc-handler.desktop`
- **MIME**: `~/.config/mimeapps.list`

### 5.3 macOS

- **机制**: `.app` bundle + URL scheme
- **位置**: `/Applications/GNC Terminal.app/`
- **配置**: `Info.plist` 中的 `CFBundleURLTypes`

---

## 6. 构建配置

### 6.1 Vite 配置

```javascript
// cli/vite.config.js
export default defineConfig({
  build: {
    lib: {
      entry: 'src/index.mjs',
      fileName: 'gnc',
      formats: ['es']
    },
    rollupOptions: {
      external: ['commander', 'chalk', 'node-notifier', 'play-sound', ...],
      output: {
        banner: '#!/usr/bin/env node'
      }
    },
    target: 'node18',
    minify: false,
    sourcemap: true
  }
});
```

### 6.2 package.json

```json
{
  "name": "@gnc/cli",
  "type": "module",
  "bin": { "gnc": "./dist/gnc.mjs" },
  "scripts": {
    "dev": "node src/index.mjs",
    "build": "vite build",
    "link": "pnpm build && pnpm link --global"
  },
  "dependencies": {
    "commander": "^12.0.0",
    "chalk": "^5.3.0",
    "node-notifier": "^10.0.1",
    "play-sound": "^1.1.6"
  },
  "devDependencies": {
    "vite": "^5.0.0"
  }
}
```

### 6.3 Workspace 配置

```yaml
# pnpm-workspace.yaml
packages:
  - 'cli'
  - 'web/*'
```

---

## 7. 迁移策略

### 7.1 分阶段迁移

```
阶段 1: 核心功能
- 配置管理 (list/use/launch)
- Web 启动命令
- 基础工具函数

阶段 2: 平台特定功能
- 协议注册 (三平台)
- 通知系统
- 声音播放

阶段 3: 复杂功能
- 代理服务器
- Token 跟踪

阶段 4: 测试与稳定
- 单元测试
- 集成测试
- 文档完善
```

### 7.2 并行运行策略

```
[当前阶段]
PS1/SH 脚本 - 主要使用
CLI (mjs) - 开发中

[测试阶段]
PS1/SH 脚本 - 后备
CLI (mjs) - 主要使用

[稳定阶段]
PS1/SH 脚本 - 归档到 scripts/legacy/
CLI (mjs) - 唯一入口
```

---

## 8. 测试策略

### 8.1 测试结构

```
cli/tests/
├── unit/              # 单元测试
│   ├── platform/      # 平台层测试
│   ├── services/      # 服务层测试
│   └── utils/         # 工具测试
├── integration/       # 集成测试
│   └── commands.test.mjs
└── fixtures/          # 测试数据
```

### 8.2 测试覆盖

- 平台接口实现测试（mock 系统 API）
- 服务层单元测试
- 命令集成测试
- 端到端测试（可选）

---

## 9. 部署流程

### 9.1 开发环境

```bash
cd ~/.gnc
pnpm install
cd cli
pnpm dev              # 直接运行
pnpm watch            # 监听模式
```

### 9.2 全局安装

```bash
cd ~/.gnc/cli
pnpm build
pnpm link --global
gnc --version
```

### 9.3 卸载

```bash
pnpm unlink --global
```

---

## 10. 风险与缓解

| 风险 | 缓解措施 |
|------|---------|
| 平台特定功能复杂 | 使用平台抽象层，独立实现 |
| 原脚本依赖保留 | scripts/ 目录完全保留 |
| 构建配置问题 | 使用成熟工具（Vite） |
| 跨平台测试困难 | CI/CD 覆盖三平台 |
| 性能问题 | 代理服务器使用异步队列 |

---

## 11. 后续工作

- [ ] 实现平台抽象层基础
- [ ] 迁移配置管理命令
- [ ] 实现 Windows 协议注册
- [ ] 实现 Linux/macOS 协议注册
- [ ] 迁移代理服务器
- [ ] 添加测试覆盖
- [ ] 文档完善
- [ ] 原脚本归档

---

**文档版本**: 1.0
**最后更新**: 2026-04-02
