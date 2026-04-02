# GNC CLI 核心功能实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 实现跨平台 GNC CLI 工具的核心功能，包括配置管理、Web 启动和平台抽象层

**Architecture:** 使用平台抽象层模式，定义统一的平台接口，各平台（Windows/Linux/macOS）独立实现。CLI 入口使用 Commander 框架解析参数，分派到对应的命令处理类。配置存储服务负责读取和管理 JSON 配置文件。

**Tech Stack:** Node.js 18+, pnpm workspace, Vite (库模式), Commander, Chalk, ES Modules

---

## 文件结构

```
~/.gnc/
├── package.json                 # workspace 根配置（修改）
├── pnpm-workspace.yaml          # workspace 配置（新建）
│
├── cli/                         # CLI 包（新建）
│   ├── package.json             # CLI 包配置（新建）
│   ├── vite.config.js           # Vite 构建配置（新建）
│   ├── src/
│   │   ├── index.mjs            # CLI 入口（新建）
│   │   ├── commands/
│   │   │   ├── config.mjs       # 配置管理命令（新建）
│   │   │   └── web.mjs          # Web 启动命令（新建）
│   │   ├── platform/
│   │   │   ├── index.mjs        # 平台选择器（新建）
│   │   │   ├── interface.mjs    # 平台接口定义（新建）
│   │   │   ├── base.mjs         # 基础实现（新建）
│   │   │   ├── windows.mjs      # Windows 实现（新建）
│   │   │   ├── linux.mjs        # Linux 实现（新建）
│   │   │   └── macos.mjs        # macOS 实现（新建）
│   │   ├── services/
│   │   │   └── config-store.mjs # 配置存储服务（新建）
│   │   └── utils/
│   │       ├── logger.mjs       # 日志工具（新建）
│   │       └── path.mjs         # 路径工具（新建）
│   └── dist/                    # 构建输出（自动生成）
│
└── web/                         # 保持现有，不修改
```

---

## 任务列表

### Task 1: 设置 Workspace 基础结构

**Files:**
- Create: `pnpm-workspace.yaml`
- Modify: `package.json` (根目录)

**目的:** 建立 pnpm workspace，允许 CLI 和 Web 包共享依赖和管理。

---

- [ ] **Step 1: 创建 pnpm-workspace.yaml**

```yaml
# ~/.gnc/pnpm-workspace.yaml
packages:
  - 'cli'
  - 'web/*'
```

创建文件: `C:\Users\Administrator\.gnc\pnpm-workspace.yaml`

---

- [ ] **Step 2: 修改根目录 package.json 添加 workspace 配置**

```json
{
  "name": "gnc-workspace",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "install:all": "pnpm install",
    "install:cli": "cd cli && pnpm install",
    "install:web": "cd web && pnpm install"
  }
}
```

修改文件: `C:\Users\Administrator\.gnc\package.json`

---

- [ ] **Step 3: 验证 workspace 配置**

运行: `cd C:\Users\Administrator\.gnc && pnpm install`

预期输出:
```
Progress: resolved 1, reused 0, downloaded 0, added 0
Done in 0.5s
```

---

- [ ] **Step 4: 提交 workspace 基础配置**

```bash
cd C:\Users\Administrator\.gnc
git add pnpm-workspace.yaml package.json
git commit -m "feat: setup pnpm workspace structure"
```

---

### Task 2: 创建 CLI 包基础结构

**Files:**
- Create: `cli/package.json`
- Create: `cli/vite.config.js`
- Create: `cli/src/.gitkeep`

---

- [ ] **Step 1: 创建 CLI package.json**

```json
{
  "name": "@gnc/cli",
  "version": "1.0.0",
  "description": "GNC 配置管理 CLI 工具",
  "type": "module",
  "bin": {
    "gnc": "./dist/gnc.mjs"
  },
  "scripts": {
    "dev": "node src/index.mjs",
    "build": "vite build",
    "watch": "vite build --watch",
    "link": "pnpm build && pnpm link --global",
    "unlink": "pnpm unlink --global",
    "test": "echo \"TODO: add tests\""
  },
  "dependencies": {
    "commander": "^12.0.0",
    "chalk": "^5.3.0"
  },
  "devDependencies": {
    "vite": "^5.0.0"
  },
  "engines": {
    "node": ">=18.0.0"
  }
}
```

创建文件: `C:\Users\Administrator\.gnc\cli\package.json`

---

- [ ] **Step 2: 创建 Vite 构建配置**

```javascript
// cli/vite.config.js
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';
import { defineConfig } from 'vite';

// ES Modules 中获取 __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export default defineConfig({
  build: {
    lib: {
      entry: resolve(__dirname, 'src/index.mjs'),
      fileName: 'gnc',
      formats: ['es']
    },
    rollupOptions: {
      // 外部依赖，不打包进 bundle
      external: [
        'commander',
        'chalk',
        'fs',
        'fs/promises',
        'path',
        'os',
        'child_process',
        'url'
      ],
      output: {
        // 确保 shebang 在第一行
        banner: '#!/usr/bin/env node'
      }
    },
    target: 'node18',
    minify: false,
    sourcemap: true
  },
  // 不需要 CSS 处理
  css: false
});
```

创建文件: `C:\Users\Administrator\.gnc\cli\vite.config.js`

---

- [ ] **Step 3: 创建 src 目录占位文件**

运行: `cmd /c "type nul > C:\Users\Administrator\.gnc\cli\src\.gitkeep"`

或创建空文件: `C:\Users\Administrator\.gnc\cli\src\.gitkeep`

---

- [ ] **Step 4: 安装 CLI 依赖**

运行: `cd C:\Users\Administrator\.gnc\cli && pnpm install`

预期输出:
```
Packages: +5
...
Done in 2s
```

---

- [ ] **Step 5: 提交 CLI 包基础结构**

```bash
cd C:\Users\Administrator\.gnc
git add cli/
git commit -m "feat: create CLI package base structure with vite config"
```

---

### Task 3: 实现平台抽象接口

**Files:**
- Create: `cli/src/platform/interface.mjs`

**目的:** 定义统一的平台接口，所有平台实现必须遵循。

---

- [ ] **Step 1: 创建平台接口定义**

```javascript
// cli/src/platform/interface.mjs

/**
 * 平台抽象接口
 * 所有平台实现必须实现这些方法
 */
export class PlatformInterface {

  // ============ 协议注册 ============

  /**
   * 注册 gnc:// 协议
   * @param {Object} options - 注册选项
   * @param {string} options.handlerPath - 处理器脚本路径
   * @returns {Promise<boolean>} 是否成功
   */
  async registerProtocol({ handlerPath }) {
    throw new Error('Must implement registerProtocol');
  }

  /**
   * 注销 gnc:// 协议
   * @returns {Promise<boolean>} 是否成功
   */
  async unregisterProtocol() {
    throw new Error('Must implement unregisterProtocol');
  }

  /**
   * 检查协议是否已注册
   * @returns {Promise<boolean>} 是否已注册
   */
  async isProtocolRegistered() {
    throw new Error('Must implement isProtocolRegistered');
  }

  // ============ 系统通知 ============

  /**
   * 显示系统通知
   * @param {Object} options - 通知选项
   * @param {string} options.title - 标题
   * @param {string} options.message - 消息内容
   * @param {string} options.type - 类型: info|warning|error
   * @param {boolean} options.sound - 是否播放声音
   * @returns {Promise<boolean>} 是否成功
   */
  async notify({ title, message, type = 'info', sound = false }) {
    throw new Error('Must implement notify');
  }

  // ============ 声音播放 ============

  /**
   * 播放声音文件
   * @param {string} soundPath - 声音文件路径
   * @returns {Promise<boolean>} 是否成功
   */
  async playSound(soundPath) {
    throw new Error('Must implement playSound');
  }

  // ============ 终端管理 ============

  /**
   * 在指定目录启动终端
   * @param {Object} options - 启动选项
   * @param {string} options.cwd - 工作目录
   * @param {string} options.shell - shell 类型
   * @param {string} options.command - 要执行的命令
   * @returns {Promise<boolean>} 是否成功
   */
  async launchTerminal({ cwd, shell, command }) {
    throw new Error('Must implement launchTerminal');
  }

  // ============ 路径处理 ============

  /**
   * 获取平台名称
   * @returns {string} platform: windows|linux|macos
   */
  getName() {
    throw new Error('Must implement getName');
  }

  /**
   * 获取配置目录路径
   * @returns {string} 配置目录绝对路径
   */
  getConfigDir() {
    throw new Error('Must implement getConfigDir');
  }

  /**
   * 规范化路径（转换为平台标准格式）
   * @param {string} path - 原始路径
   * @returns {string} 规范化后的路径
   */
  normalizePath(path) {
    throw new Error('Must implement normalizePath');
  }

  /**
   * 解析波浪号路径
   * @param {string} path - 可能包含 ~ 的路径
   * @returns {string} 解析后的绝对路径
   */
  resolveHomePath(path) {
    throw new Error('Must implement resolveHomePath');
  }

  // ============ 终端信息 ============

  /**
   * 获取默认 shell 类型
   * @returns {string} shell 类型: powershell|pwsh|bash|zsh|cmd
   */
  getDefaultShell() {
    throw new Error('Must implement getDefaultShell');
  }

  /**
   * 检查是否支持某功能
   * @param {string} feature - 功能名称: protocol|notify|sound|config
   * @returns {boolean} 是否支持
   */
  supports(feature) {
    throw new Error('Must implement supports');
  }

  /**
   * 获取用户主目录
   * @returns {string} 用户主目录路径
   */
  getHomeDir() {
    throw new Error('Must implement getHomeDir');
  }
}
```

创建文件: `C:\Users\Administrator\.gnc\cli\src\platform\interface.mjs`

---

- [ ] **Step 2: 提交平台接口定义**

```bash
cd C:\Users\Administrator\.gnc
git add cli/src/platform/interface.mjs
git commit -m "feat: define platform abstraction interface"
```

---

### Task 4: 实现平台基础类

**Files:**
- Create: `cli/src/platform/base.mjs`

**目的:** 提供各平台共享的基础实现，减少重复代码。

---

- [ ] **Step 1: 创建平台基础类**

```javascript
// cli/src/platform/base.mjs

import { PlatformInterface } from './interface.mjs';
import { homedir } from 'os';

/**
 * 平台基础实现类
 * 提供跨平台共享的逻辑
 */
export class BasePlatform extends PlatformInterface {

  /**
   * 获取用户主目录
   * @returns {string} 用户主目录路径
   */
  getHomeDir() {
    return homedir();
  }

  /**
   * 解析波浪号路径
   * @param {string} path - 可能包含 ~ 的路径
   * @returns {string} 解析后的绝对路径
   */
  resolveHomePath(path) {
    if (path.startsWith('~')) {
      return this.getHomeDir() + path.slice(1);
    }
    return path;
  }

  /**
   * 检查协议是否已注册
   * @returns {Promise<boolean>}
   */
  async isProtocolRegistered() {
    // 默认实现：子类可以覆盖
    return false;
  }

  /**
   * 默认 supports 实现
   * @param {string} feature - 功能名称
   * @returns {boolean}
   */
  supports(feature) {
    const supportedFeatures = ['config'];
    return supportedFeatures.includes(feature);
  }
}
```

创建文件: `C:\Users\Administrator\.gnc\cli\src\platform\base.mjs`

---

- [ ] **Step 2: 提交平台基础类**

```bash
cd C:\Users\Administrator\.gnc
git add cli/src/platform/base.mjs
git commit -m "feat: add base platform implementation"
```

---

### Task 5: 实现 Windows 平台

**Files:**
- Create: `cli/src/platform/windows.mjs`

---

- [ ] **Step 1: 创建 Windows 平台实现**

```javascript
// cli/src/platform/windows.mjs

import { BasePlatform } from './base.mjs';
import { resolve } from 'path';

export class WindowsPlatform extends BasePlatform {

  getName() {
    return 'windows';
  }

  getConfigDir() {
    // Windows: C:\Users\<user>\.gnc
    return resolve(process.env.USERPROFILE || this.getHomeDir(), '.gnc');
  }

  normalizePath(path) {
    // 使用 path.win32.normalize 进行安全的路径规范化
    const { win32 } = await import('path');
    return win32.normalize(path);
  }

  getDefaultShell() {
    // 优先使用 PowerShell Core，否则用 Windows PowerShell
    return 'powershell';
  }

  supports(feature) {
    // Windows 支持所有功能（需要后续实现）
    const features = ['config', 'protocol', 'notify', 'sound'];
    return features.includes(feature);
  }

  async isProtocolRegistered() {
    // TODO: 实现注册表检查
    return false;
  }
}
```

创建文件: `C:\Users\Administrator\.gnc\cli\src\platform\windows.mjs`

---

- [ ] **Step 2: 提交 Windows 平台实现**

```bash
cd C:\Users\Administrator\.gnc
git add cli/src/platform/windows.mjs
git commit -m "feat: add Windows platform implementation"
```

---

### Task 6: 实现 Linux 平台

**Files:**
- Create: `cli/src/platform/linux.mjs`

---

- [ ] **Step 1: 创建 Linux 平台实现**

```javascript
// cli/src/platform/linux.mjs

import { BasePlatform } from './base.mjs';
import { resolve } from 'path';

export class LinuxPlatform extends BasePlatform {

  getName() {
    return 'linux';
  }

  getConfigDir() {
    // Linux: ~/.gnc
    return resolve(this.getHomeDir(), '.gnc');
  }

  normalizePath(path) {
    // Linux 使用正斜杠
    return path.replace(/\\/g, '/');
  }

  getDefaultShell() {
    // 检查可用的 shell，优先 zsh，其次 bash
    const shells = ['zsh', 'bash'];
    // 简化实现，默认 bash
    return 'bash';
  }

  supports(feature) {
    // Linux 支持所有功能
    const features = ['config', 'protocol', 'notify', 'sound'];
    return features.includes(feature);
  }

  async isProtocolRegistered() {
    // TODO: 实现 .desktop 文件检查
    return false;
  }
}
```

创建文件: `C:\Users\Administrator\.gnc\cli\src\platform\linux.mjs`

---

- [ ] **Step 2: 提交 Linux 平台实现**

```bash
cd C:\Users\Administrator\.gnc
git add cli/src/platform/linux.mjs
git commit -m "feat: add Linux platform implementation"
```

---

### Task 7: 实现 macOS 平台

**Files:**
- Create: `cli/src/platform/macos.mjs`

---

- [ ] **Step 1: 创建 macOS 平台实现**

```javascript
// cli/src/platform/macos.mjs

import { BasePlatform } from './base.mjs';
import { resolve } from 'path';

export class MacOSPlatform extends BasePlatform {

  getName() {
    return 'macos';
  }

  getConfigDir() {
    // macOS: ~/.gnc
    return resolve(this.getHomeDir(), '.gnc');
  }

  normalizePath(path) {
    // macOS 使用正斜杠
    return path.replace(/\\/g, '/');
  }

  getDefaultShell() {
    // macOS 默认 zsh（Catalina 及以后）
    return 'zsh';
  }

  supports(feature) {
    // macOS 支持所有功能
    const features = ['config', 'protocol', 'notify', 'sound'];
    return features.includes(feature);
  }

  async isProtocolRegistered() {
    // TODO: 实现 .app bundle 检查
    return false;
  }
}
```

创建文件: `C:\Users\Administrator\.gnc\cli\src\platform\macos.mjs`

---

- [ ] **Step 2: 提交 macOS 平台实现**

```bash
cd C:\Users\Administrator\.gnc
git add cli/src/platform/macos.mjs
git commit -m "feat: add macOS platform implementation"
```

---

### Task 8: 实现平台选择器

**Files:**
- Create: `cli/src/platform/index.mjs`

**目的:** 自动检测当前平台并返回对应的实例。

---

- [ ] **Step 1: 创建平台选择器**

```javascript
// cli/src/platform/index.mjs

import { WindowsPlatform } from './windows.mjs';
import { LinuxPlatform } from './linux.mjs';
import { MacOSPlatform } from './macos.mjs';

/**
 * 自动检测并创建平台实例
 * @returns {BasePlatform} 平台实例
 */
export function createPlatform() {
  const platform = process.platform;

  switch (platform) {
    case 'win32':
      return new WindowsPlatform();
    case 'darwin':
      return new MacOSPlatform();
    default:
      return new LinuxPlatform();
  }
}

// 导出单例，供整个应用使用
export const platform = createPlatform();
```

创建文件: `C:\Users\Administrator\.gnc\cli\src\platform\index.mjs`

---

- [ ] **Step 2: 提交平台选择器**

```bash
cd C:\Users\Administrator\.gnc
git add cli/src/platform/index.mjs
git commit -m "feat: add platform selector with singleton"
```

---

### Task 9: 实现日志工具

**Files:**
- Create: `cli/src/utils/logger.mjs`

---

- [ ] **Step 1: 创建日志工具**

```javascript
// cli/src/utils/logger.mjs

import chalk from 'chalk';

/**
 * 日志工具
 * 提供统一的日志输出格式
 */
export const logger = {
  /**
   * 输出信息日志
   * @param {string} message - 日志消息
   */
  info(message) {
    console.log(chalk.gray(`[信息] ${message}`));
  },

  /**
   * 输出成功日志
   * @param {string} message - 日志消息
   */
  success(message) {
    console.log(chalk.green(`[成功] ${message}`));
  },

  /**
   * 输出警告日志
   * @param {string} message - 日志消息
   */
  warning(message) {
    console.log(chalk.yellow(`[警告] ${message}`));
  },

  /**
   * 输出错误日志
   * @param {string} message - 日志消息
   */
  error(message) {
    console.error(chalk.red(`[错误] ${message}`));
  },

  /**
   * 输出调试日志（仅在 DEBUG 模式下）
   * @param {string} message - 日志消息
   */
  debug(message) {
    if (process.env.DEBUG) {
      console.log(chalk.gray(`[调试] ${message}`));
    }
  }
};
```

创建文件: `C:\Users\Administrator\.gnc\cli\src\utils\logger.mjs`

---

- [ ] **Step 2: 提交日志工具**

```bash
cd C:\Users\Administrator\.gnc
git add cli/src/utils/logger.mjs
git commit -m "feat: add logger utility"
```

---

### Task 10: 实现路径工具

**Files:**
- Create: `cli/src/utils/path.mjs`

---

- [ ] **Step 1: 创建路径工具**

```javascript
// cli/src/utils/path.mjs

import { join, resolve } from 'path';

/**
 * 解析配置文件路径
 * @param {string} name - 配置名称
 * @param {string} configDir - 配置目录（从外部传入避免循环导入）
 * @returns {string} 配置文件绝对路径
 */
export function resolveConfigPath(name, configDir) {
  return join(configDir, 'configs', `${name}.json`);
}

/**
 * 确保目录存在
 * @param {string} dir - 目录路径
 * @returns {Promise<void>}
 */
export async function ensureDir(dir) {
  const { mkdir } = await import('fs/promises');
  await mkdir(dir, { recursive: true });
}
```

创建文件: `C:\Users\Administrator\.gnc\cli\src\utils\path.mjs`

---

- [ ] **Step 2: 提交路径工具**

```bash
cd C:\Users\Administrator\.gnc
git add cli/src/utils/path.mjs
git commit -m "feat: add path utility functions"
```

---

### Task 11: 实现配置存储服务

**Files:**
- Create: `cli/src/services/config-store.mjs`

**目的:** 封装配置文件的读取、写入、列表等操作。

---

- [ ] **Step 1: 创建配置存储服务**

```javascript
// cli/src/services/config-store.mjs

import { readFile, writeFile, readdir, access } from 'fs/promises';
import { join, dirname } from 'path';
import { platform } from '../platform/index.mjs';
import { ensureDir } from '../utils/path.mjs';

/**
 * 配置存储服务
 */
export class ConfigStore {

  constructor() {
    this.configsDir = join(platform.getConfigDir(), 'configs');
    this.defaultFile = join(platform.getConfigDir(), 'default');
  }

  /**
   * 获取所有配置列表
   * @returns {Promise<Array<{name: string, model: string|null}>>}
   */
  async getAll() {
    try {
      await ensureDir(this.configsDir);
      const files = await readdir(this.configsDir);
      const configs = [];

      for (const file of files) {
        if (!file.endsWith('.json')) continue;

        try {
          const content = await readFile(join(this.configsDir, file), 'utf-8');
          const config = JSON.parse(content);
          configs.push({
            name: file.replace('.json', ''),
            model: config.model || null
          });
        } catch (err) {
          // 跳过无效配置文件
          continue;
        }
      }

      return configs;
    } catch (err) {
      return [];
    }
  }

  /**
   * 获取单个配置内容
   * @param {string} name - 配置名称
   * @returns {Promise<Object>} 配置对象
   */
  async get(name) {
    const configFile = join(this.configsDir, `${name}.json`);

    try {
      const content = await readFile(configFile, 'utf-8');
      return JSON.parse(content);
    } catch (err) {
      throw new Error(`配置读取失败: ${name}`);
    }
  }

  /**
   * 检查配置是否存在
   * @param {string} name - 配置名称
   * @returns {Promise<boolean>}
   */
  async exists(name) {
    const configFile = join(this.configsDir, `${name}.json`);

    try {
      await access(configFile);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 获取默认配置名称
   * @returns {Promise<string>}
   */
  async getDefault() {
    try {
      const content = await readFile(this.defaultFile, 'utf-8');
      return content.trim();
    } catch {
      return 'glm';
    }
  }

  /**
   * 设置默认配置
   * @param {string} name - 配置名称
   * @returns {Promise<void>}
   */
  async setDefault(name) {
    await ensureDir(dirname(this.defaultFile));
    await writeFile(this.defaultFile, name.trim(), 'utf-8');
  }

  /**
   * 写入临时配置文件（用于代理模式）
   * @param {Object} config - 配置对象
   * @returns {Promise<string>} 临时文件路径
   */
  async writeTempConfig(config) {
    const { tmpdir } = await import('os');
    const tmpFile = join(tmpdir(), `gnc-settings-${process.pid}.json`);

    await writeFile(tmpFile, JSON.stringify(config, null, 2), 'utf-8');
    return tmpFile;
  }
}
```

创建文件: `C:\Users\Administrator\.gnc\cli\src\services\config-store.mjs`

---

- [ ] **Step 2: 提交配置存储服务**

```bash
cd C:\Users\Administrator\.gnc
git add cli/src/services/config-store.mjs
git commit -m "feat: add config store service"
```

---

### Task 12: 实现配置管理命令

**Files:**
- Create: `cli/src/commands/config.mjs`

---

- [ ] **Step 1: 创建配置管理命令**

```javascript
// cli/src/commands/config.mjs

import chalk from 'chalk';
import { spawn } from 'child_process';
import { unlink } from 'fs/promises';
import { platform } from '../platform/index.mjs';
import { ConfigStore } from '../services/config-store.mjs';
import { logger } from '../utils/logger.mjs';

/**
 * 配置管理命令
 */
export class ConfigCommands {
  constructor() {
    this.store = new ConfigStore();
  }

  /**
   * 列出所有配置
   */
  async list() {
    const configs = await this.store.getAll();
    const currentDefault = await this.store.getDefault();

    console.log(chalk.yellow.bold('\n[可用配置列表]\n'));

    if (configs.length === 0) {
      console.log(chalk.gray('   (没有找到配置文件)'));
      return;
    }

    for (const config of configs) {
      const isDefault = config.name === currentDefault;
      const marker = isDefault ? chalk.yellow(' * (默认)') : '';
      const model = config.model ? chalk.cyan(` -> ${config.model}`) : '';

      console.log(`   ${chalk.green(config.name)}${marker}${model}`);
    }
    console.log('');
  }

  /**
   * 设置默认配置
   * @param {string} configName - 配置名称
   */
  async use(configName) {
    const exists = await this.store.exists(configName);

    if (!exists) {
      logger.error(`配置不存在: ${configName}`);
      console.log(chalk.gray(`   使用 'gnc list' 查看可用配置`));
      process.exit(1);
    }

    await this.store.setDefault(configName);
    logger.success(`默认配置已设置为: ${configName}`);
  }

  /**
   * 启动 Claude（默认命令）
   * @param {string} configName - 配置名称
   * @param {string[]} extraArgs - 额外参数
   */
  async launch(configName, extraArgs = []) {
    const config = await this.store.get(configName);

    // TODO: 代理逻辑（后续实现）
    // const proxyEnabled = await this.isProxyRunning();

    // 写入临时配置文件
    const tempConfigPath = await this.store.writeTempConfig(config);

    // 启动 Claude
    let claude;
    try {
      claude = spawn('claude', ['--settings', tempConfigPath, ...extraArgs], {
        stdio: 'inherit'
      });
    } catch (err) {
      // 清理临时文件
      unlink(tempConfigPath).catch(() => {});
      
      if (err.code === 'ENOENT') {
        logger.error('未找到 claude 命令');
        console.log(chalk.yellow('   请确保 Claude Code CLI 已安装'));
        process.exit(1);
      }
      throw err;
    }

    claude.on('exit', (code) => {
      // 清理临时文件
      unlink(tempConfigPath).catch(() => {});
      process.exit(code);
    });
  }

  /**
   * 获取默认配置名称
   * @returns {Promise<string>}
   */
  async getDefaultConfigName() {
    return await this.store.getDefault();
  }
}
```

创建文件: `C:\Users\Administrator\.gnc\cli\src\commands\config.mjs`

---

- [ ] **Step 2: 提交配置管理命令**

```bash
cd C:\Users\Administrator\.gnc
git add cli/src/commands/config.mjs
git commit -m "feat: add config management commands"
```

---

### Task 13: 实现 Web 启动命令

**Files:**
- Create: `cli/src/commands/web.mjs`

---

- [ ] **Step 1: 创建 Web 启动命令**

```javascript
// cli/src/commands/web.mjs

import chalk from 'chalk';
import { existsSync } from 'fs';
import { spawn } from 'child_process';
import { join } from 'path';
import { platform } from '../platform/index.mjs';
import { logger } from '../utils/logger.mjs';

/**
 * Web 命令
 */
export class WebCommands {
  constructor() {
    this.webDir = join(platform.getConfigDir(), 'web/server');
    this.clientDistDir = join(platform.getConfigDir(), 'web/client/dist');
  }

  /**
   * 启动 Web 管理后台
   * @param {Object} options - 启动选项
   * @param {string} options.port - 端口号
   */
  async start(options = {}) {
    const port = options.port || '3000';

    // 检查后端目录
    if (!existsSync(this.webDir)) {
      logger.error('Web 后端目录不存在');
      console.log(chalk.yellow('   请先安装 Web 后端依赖'));
      return false;
    }

    // 检查前端是否已构建
    if (!existsSync(this.clientDistDir)) {
      logger.warning('前端尚未构建，正在构建...');
      const buildSuccess = await this.buildClient();
      if (!buildSuccess) {
        logger.error('前端构建失败');
        return false;
      }
    }

    // 检查协议是否已注册
    const protocolRegistered = await platform.isProtocolRegistered();
    if (!protocolRegistered) {
      console.log(chalk.yellow('\n[提示] 首次使用"在终端中打开"功能需要注册协议'));
      console.log(chalk.yellow('   请运行: gnc register\n'));
    }

    // 启动服务器
    logger.info(`启动 GNC Web 管理后台 (端口: ${port})...`);

    return new Promise((resolve, reject) => {
      const serverProcess = spawn('npm', ['start'], {
        cwd: this.webDir,
        stdio: 'inherit',
        env: { ...process.env, PORT: port }
      });

      serverProcess.on('error', (err) => {
        logger.error('启动失败: ' + err.message);
        reject(err);
      });

      serverProcess.on('exit', (code) => {
        if (code !== 0) {
          logger.error(`服务器异常退出 (code: ${code})`);
          reject(new Error(`Server exited with code ${code}`));
        } else {
          resolve(true);
        }
      });
    });
  }

  /**
   * 构建前端
   * @returns {Promise<boolean>}
   */
  async buildClient() {
    const clientDir = join(platform.getConfigDir(), 'web/client');

    return new Promise((resolve) => {
      // 使用 pnpm 而非 npm，与项目一致
      const buildProcess = spawn('pnpm', ['run', 'build'], {
        cwd: clientDir,
        stdio: 'inherit'
      });

      buildProcess.on('error', () => {
        resolve(false);
      });

      buildProcess.on('exit', (code) => {
        if (code === 0) {
          logger.success('前端构建完成');
          resolve(true);
        } else {
          resolve(false);
        }
      });
    });
  }
}
```

创建文件: `C:\Users\Administrator\.gnc\cli\src\commands\web.mjs`

---

- [ ] **Step 2: 提交 Web 启动命令**

```bash
cd C:\Users\Administrator\.gnc
git add cli/src/commands/web.mjs
git commit -m "feat: add web start command"
```

---

### Task 14: 实现 CLI 入口

**Files:**
- Create: `cli/src/index.mjs`

**目的:** 使用 Commander 框架创建 CLI 入口，解析参数并分派到对应命令。

---

- [ ] **Step 1: 创建 CLI 入口文件**

```javascript
#!/usr/bin/env node
// cli/src/index.mjs

import { Command } from 'commander';
import { ConfigCommands } from './commands/config.mjs';
import { WebCommands } from './commands/web.mjs';
import { platform } from './platform/index.mjs';
import { logger } from './utils/logger.mjs';

const program = new Command();

// 基础配置
program
  .name('gnc')
  .description('GNC 配置管理工具')
  .version('1.0.0');

// 初始化命令实例
const configCommands = new ConfigCommands();
const webCommands = new WebCommands();

// 默认命令：启动 Claude
program
  .argument('[config]', '配置名称，不指定则使用默认配置')
  .allowUnknownOption(true)
  .action(async (configName, options) => {
    const name = configName || await configCommands.getDefaultConfigName();
    // 获取额外参数
    const extraArgs = process.argv.slice(3);
    await configCommands.launch(name, extraArgs);
  });

// list 命令
program
  .command('list')
  .alias('ls')
  .description('列出所有可用配置')
  .action(() => configCommands.list());

// use 命令
program
  .command('use <config>')
  .description('设置默认配置')
  .action((config) => configCommands.use(config));

// web 命令
program
  .command('web')
  .description('启动 Web 管理后台')
  .option('-p, --port <number>', '端口号', '3000')
  .action((options) => webCommands.start(options));

// 解析参数
program.parse();
```

创建文件: `C:\Users\Administrator\.gnc\cli\src\index.mjs`

---

- [ ] **Step 2: 提交 CLI 入口**

```bash
cd C:\Users\Administrator\.gnc
git add cli/src/index.mjs
git commit -m "feat: add CLI entry point with commander"
```

---

### Task 15: 构建和测试

**Files:**
- Generate: `cli/dist/gnc.mjs`

---

- [ ] **Step 1: 构建 CLI**

运行: `cd C:\Users\Administrator\.gnc\cli && pnpm build`

预期输出:
```
building for production...
dist/gnc.mjs   10.23 kB
(!) Some chunks are larger than 500 kB
Done in 1.2s
```

---

- [ ] **Step 2: 验证构建产物**

检查文件: `C:\Users\Administrator\.gnc\cli\dist\gnc.mjs`

验证文件第一行是 shebang:
```
#!/usr/bin/env node
```

---

- [ ] **Step 3: 全局链接测试**

运行: `cd C:\Users\Administrator\.gnc\cli && pnpm link --global`

预期输出:
```
linking @gnc/cli@1.0.0...
Done in 0.5s
```

---

- [ ] **Step 4: 测试基本命令**

运行: `gnc --version`

预期输出:
```
1.0.0
```

---

- [ ] **Step 5: 测试 list 命令**

运行: `gnc list`

预期输出:
```
[可用配置列表]

   glm * (默认) -> glm-4.7
   glm-pro -> glm-4.7
   ...
```

---

- [ ] **Step 6: 测试 help 命令**

运行: `gnc --help`

预期输出:
```
Usage: gnc [options] [command]

Options:
  -V, --version   output the version number
  -h, --help      display help for command

Commands:
  list            列出所有可用配置
  use <config>    设置默认配置
  web             启动 Web 管理后台
  help [command]  display help for command
```

---

- [ ] **Step 7: 提交构建配置**

```bash
cd C:\Users\Administrator\.gnc
git add cli/dist/
git commit -m "chore: add initial build output"
```

---

### Task 16: 文档更新

**Files:**
- Modify: `README.md` (根目录)

---

- [ ] **Step 1: 更新 README 添加 CLI 使用说明**

在 README.md 中添加：

````markdown
## 安装

### 使用 pnpm（推荐）

```bash
cd ~/.gnc
pnpm install
cd cli
pnpm build
pnpm link --global
```

### 使用 npm

```bash
cd ~/.gnc/cli
npm install
npm run build
npm link --global
```

## 使用方法

### 基本命令

```bash
# 列出所有配置
gnc list

# 设置默认配置
gnc use glm-pro

# 使用指定配置启动 Claude
gnc glm-pro

# 使用默认配置启动 Claude
gnc

# 启动 Web 管理后台
gnc web
gnc web --port 8080

# 查看帮助
gnc --help
```

### 开发模式

```bash
cd ~/.gnc/cli
pnpm dev              # 直接运行（不构建）
pnpm watch            # 监听模式构建
```

## 项目结构

```
~/.gnc/
├── cli/              # CLI 工具（Node.js + pnpm）
├── web/              # Web 管理后台
├── configs/          # 配置文件
└── scripts/          # 原有脚本（保留后备）
```
````

---

- [ ] **Step 2: 提交文档更新**

```bash
cd C:\Users\Administrator\.gnc
git add README.md
git commit -m "docs: add CLI installation and usage instructions"
```

---

## 完成检查

在完成所有任务后，验证以下功能：

### Windows 环境验证
- [ ] `gnc --version` 显示版本号
- [ ] `gnc list` 列出所有配置
- [ ] `gnc use <config>` 设置默认配置
- [ ] `gnc <config>` 启动 Claude（需要 claude 命令）
- [ ] `gnc web` 启动 Web 管理后台

### Linux/macOS 环境验证
- [ ] 在 Linux/macOS 系统上运行相同命令
- [ ] 验证路径格式正确（正斜杠）
- [ ] 验证临时文件创建在 `/tmp` 目录

### 跨平台兼容性检查
- [ ] 所有路径使用 `path.join()` / `path.resolve()`
- [ ] 无硬编码路径分隔符
- [ ] 进程启动使用 `spawn()` 而非 shell 命令
- [ ] 临时文件使用 `os.tmpdir()`

---

## 已知限制（后续计划实现）

本计划专注于核心配置管理功能。以下功能将在第二个实施计划中完成：

### 本计划未实现的功能

1. **协议注册命令** - 虽然平台接口已定义，但 `protocol.mjs` 命令模块未包含在本计划中
   - Windows 注册表操作
   - Linux .desktop 文件和 MIME 类型
   - macOS .app bundle 和 URL scheme

2. **通知系统** - 平台接口已定义但未实现
   - 跨平台系统通知（node-notifier）
   - 通知命令和钩子

3. **代理服务器** - 完整的 Token 跟踪代理服务器
   - HTTP 代理服务器
   - 异步队列处理
   - Token 提取和 API 记录

4. **声音播放** - 平台接口已定义但未实现
   - 跨平台声音播放（play-sound）

5. **测试** - 单元测试和集成测试
   - 平台层 mock 测试
   - 服务层单元测试
   - 命令集成测试

6. **进程管理工具** - 规范中提到的 `utils/process.mjs` 未包含（当前不需要）

### 平台接口说明

当前计划中，平台接口方法已定义完整，但未实现的方法会抛出 `Error('Must implement xxx')`，这是预期行为。各平台的 `supports()` 方法返回硬编码列表，表明"计划支持"，但实际功能将在第二个计划中实现。

### .gitignore 更新

在实施前，建议更新根目录的 `.gitignore`，添加：

```
# CLI 构建输出
cli/dist/

# pnpm
.pnpm-store/
```

### 临时文件清理说明

当前实现中，临时文件在进程 `exit` 事件中清理。如果进程被强制终止（SIGKILL），临时文件可能残留。这是可接受的权衡，因为：
1. 临时文件位于系统临时目录
2. 文件名包含进程 ID，便于识别和清理
3. 操作系统会定期清理临时目录

如需更可靠的清理，可在后续计划中使用 `atexit` 或类似机制。
