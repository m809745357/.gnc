# GNC CLI 高级功能实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**目标:** 使用 protocol-registry、node-notifier 和 play-sound 包实现 GNC CLI 的跨平台协议注册、系统通知和声音播放功能。

**架构:** 通过平台抽象层模式，使用成熟的 npm 包简化实现：
- `protocol-registry` 处理跨平台协议注册（Windows/Linux/macOS）
- `node-notifier` 处理跨平台系统通知
- `play-sound` 处理跨平台声音播放

**技术栈:** protocol-registry, node-notifier, play-sound, Commander, Chalk

---

## 文件结构概览

本计划将创建/修改以下文件：

| 文件 | 职责 |
|------|------|
| `cli/package.json` | 添加新依赖 |
| `cli/src/commands/protocol.mjs` | 协议注册命令（新建） |
| `cli/src/platform/windows.mjs` | Windows 平台实现 |
| `cli/src/platform/linux.mjs` | Linux 平台实现 |
| `cli/src/platform/macos.mjs` | macOS 平台实现 |
| `cli/src/index.mjs` | CLI 入口（添加新命令） |

---

### Task 1: 安装依赖包

**文件:** `cli/package.json`

- [ ] **Step 1: 添加依赖到 package.json**

在 `cli/package.json` 的 dependencies 中添加：

```json
{
  "dependencies": {
    "commander": "^12.0.0",
    "chalk": "^5.3.0",
    "protocol-registry": "^1.6.0",
    "node-notifier": "^10.0.1",
    "play-sound": "^1.0.0"
  }
}
```

- [ ] **Step 2: 安装依赖**

运行: `pnpm install`
预期: 依赖安装成功，无错误

- [ ] **Step 3: 验证安装**

运行: `cat cli/package.json`
预期: dependencies 中包含三个新包

- [ ] **Step 4: 提交**

```bash
git add cli/package.json pnpm-lock.yaml
git commit -m "feat(cli): add protocol-registry, node-notifier, play-sound dependencies"
```

---

### Task 2: 创建协议注册命令模块

**文件:**
- 创建: `cli/src/commands/protocol.mjs`

- [ ] **Step 1: 创建协议命令文件**

创建 `cli/src/commands/protocol.mjs`:

```javascript
// cli/src/commands/protocol.mjs
import chalk from 'chalk';
import { platform } from '../platform/index.mjs';
import { logger } from '../utils/logger.mjs';

export class ProtocolCommands {
  
  async register() {
    const platformInstance = platform();
    
    logger.info('正在注册 gnc:// 协议...');
    
    // protocol-registry 需要 handler 脚本路径
    // 我们创建一个简单的处理脚本
    const handlerPath = await this.createHandlerScript();
    
    const success = await platformInstance.registerProtocol({ 
      handlerPath 
    });
    
    if (success) {
      logger.success('gnc:// 协议注册成功');
      console.log(chalk.gray('   现在可以从浏览器中使用 gnc:// 协议打开 GNC'));
    } else {
      logger.error('协议注册失败');
      return false;
    }
    return true;
  }
  
  async unregister() {
    const platformInstance = platform();
    
    logger.info('正在注销 gnc:// 协议...');
    
    const success = await platformInstance.unregisterProtocol();
    
    if (success) {
      logger.success('gnc:// 协议已注销');
    } else {
      logger.error('协议注销失败');
      return false;
    }
    return true;
  }
  
  async status() {
    const platformInstance = platform();
    
    const isRegistered = platformInstance.isProtocolRegistered();
    
    console.log(chalk.yellow.bold('\n[协议注册状态]\n'));
    
    if (isRegistered) {
      console.log(`   ${chalk.green('✓')} gnc:// 协议已注册`);
    } else {
      console.log(`   ${chalk.gray('○')} gnc:// 协议未注册`);
      console.log(chalk.gray('   运行 "gnc register" 进行注册'));
    }
    console.log('');
  }
  
  async createHandlerScript() {
    // 协议处理器脚本路径
    // protocol-registry 会使用这个脚本处理 gnc:// URL
    const { join } = await import('path');
    const { writeFile } = await import('fs/promises');
    
    const handlerScript = `#!/usr/bin/env node
// GNC Protocol Handler
const url = process.argv[2]; // gnc://...

// 提取协议参数并启动 GNC Web 管理后台
const { spawn } = require('child_process');

// 启动 gnc web 命令
const gnc = spawn('gnc', ['web'], {
  stdio: 'inherit'
});

gnc.on('error', (err) => {
  console.error('Failed to launch GNC:', err.message);
  process.exit(1);
});
`;
    
    const handlerPath = join(platform().getConfigDir(), 'scripts', 'protocol-handler.js');
    
    // 确保目录存在
    const { ensureDir } = await import('../utils/path.mjs');
    await ensureDir(join(platform().getConfigDir(), 'scripts'));
    
    await writeFile(handlerPath, handlerScript, 'utf-8');
    
    return handlerPath;
  }
}
```

- [ ] **Step 2: 验证文件创建**

运行: `ls -la cli/src/commands/protocol.mjs`
预期: 文件存在

- [ ] **Step 3: 提交**

```bash
git add cli/src/commands/protocol.mjs
git commit -m "feat(cli): add protocol commands module"
```

---

### Task 3: 实现 Windows 平台方法

**文件:** `cli/src/platform/windows.mjs`

- [ ] **Step 1: 实现 Windows 平台方法**

修改 `cli/src/platform/windows.mjs`:

```javascript
// cli/src/platform/windows.mjs
import { BasePlatform } from './base.mjs';
import path from 'path';
import { register as registerProtocol } from 'protocol-registry';
import notifier from 'node-notifier';
import player from 'play-sound';

export class WindowsPlatform extends BasePlatform {
  constructor() {
    super();
    this._player = null;
  }

  getName() {
    return 'windows';
  }

  getConfigDir() {
    return path.resolve(process.env.USERPROFILE || this.getHomeDir(), '.gnc');
  }

  normalizePath(pathStr) {
    return path.win32.normalize(pathStr);
  }

  getDefaultShell() {
    return 'powershell';
  }

  supports(feature) {
    const features = ['config', 'protocol', 'notify', 'sound'];
    return features.includes(feature);
  }

  // ============ 协议注册 ============

  async registerProtocol({ handlerPath }) {
    try {
      await registerProtocol({
        protocol: 'gnc',
        command: `node "${handlerPath}" "%1"',
        terminal: false,
        icon: null
      });
      this._protocolRegistered = true;
      return true;
    } catch (error) {
      console.error('Protocol registration error:', error.message);
      return false;
    }
  }

  async unregisterProtocol() {
    // protocol-registry 不提供注销功能
    // Windows 需要手动删除注册表项
    const { execSync } = await import('child_process');
    try {
      execSync(
        'reg delete "HKEY_CURRENT_USER\\Software\\Classes\\gnc" /f',
        { stdio: 'ignore' }
      );
      this._protocolRegistered = false;
      return true;
    } catch {
      return false;
    }
  }

  isProtocolRegistered() {
    return this._protocolRegistered || false;
  }

  // ============ 系统通知 ============

  async notify({ title, message, type = 'info', sound = false }) {
    return new Promise((resolve) => {
      const iconMap = {
        info: undefined,
        warning: undefined,
        error: undefined
      };

      notifier.notify(
        {
          title,
          message,
          icon: iconMap[type],
          sound: sound,
          wait: false
        },
        (error, response) => {
          if (error) {
            console.error('Notification error:', error);
            resolve(false);
          } else {
            resolve(true);
          }
        }
      );
    });
  }

  // ============ 声音播放 ============

  async playSound(soundPath) {
    return new Promise((resolve, reject) => {
      if (!this._player) {
        this._player = player();
      }
      
      this._player.play(soundPath, (err) => {
        if (err) {
          console.error('Sound playback error:', err);
          resolve(false);
        } else {
          resolve(true);
        }
      });
    });
  }

  // ============ 终端管理 ============

  async launchTerminal({ cwd, shell, command }) {
    const { spawn } = await import('child_process');
    
    const shellMap = {
      powershell: 'powershell.exe',
      pwsh: 'pwsh.exe',
      cmd: 'cmd.exe',
      bash: 'wsl.exe'
    };

    const shellCmd = shellMap[shell] || 'powershell.exe';
    
    try {
      const term = spawn(shellCmd, ['-NoExit', '-Command', command], {
        cwd,
        detached: true,
        stdio: 'ignore'
      });
      
      term.unref();
      return true;
    } catch (error) {
      console.error('Terminal launch error:', error.message);
      return false;
    }
  }
}
```

- [ ] **Step 2: 验证语法**

运行: `node -c cli/src/platform/windows.mjs`
预期: 无语法错误

- [ ] **Step 3: 提交**

```bash
git add cli/src/platform/windows.mjs
git commit -m "feat(platform): implement Windows platform methods"
```

---

### Task 4: 实现 Linux 平台方法

**文件:** `cli/src/platform/linux.mjs`

- [ ] **Step 1: 实现 Linux 平台方法**

修改 `cli/src/platform/linux.mjs`:

```javascript
// cli/src/platform/linux.mjs
import { BasePlatform } from './base.mjs';
import path from 'path';
import { register as registerProtocol } from 'protocol-registry';
import notifier from 'node-notifier';
import player from 'play-sound';

export class LinuxPlatform extends BasePlatform {
  constructor() {
    super();
    this._player = null;
  }

  getName() {
    return 'linux';
  }

  getConfigDir() {
    const configBase = process.env.XDG_CONFIG_HOME || 
                       path.join(this.getHomeDir(), '.config');
    return path.join(configBase, 'gnc');
  }

  normalizePath(pathStr) {
    return path.posix.normalize(pathStr);
  }

  getDefaultShell() {
    // 检测可用 shell
    if (process.env.SHELL) {
      return process.env.SHELL.split('/').pop();
    }
    return 'bash';
  }

  supports(feature) {
    const features = ['config', 'protocol', 'notify', 'sound'];
    return features.includes(feature);
  }

  // ============ 协议注册 ============

  async registerProtocol({ handlerPath }) {
    try {
      await registerProtocol({
        protocol: 'gnc',
        command: `node "${handlerPath}" "%u"`,
        terminal: false,
        icon: null
      });
      this._protocolRegistered = true;
      return true;
    } catch (error) {
      console.error('Protocol registration error:', error.message);
      return false;
    }
  }

  async unregisterProtocol() {
    const { execSync } = await import('child_process');
    try {
      // 删除 desktop 文件
      const desktopFile = path.join(
        this.getHomeDir(),
        '.local/share/applications/gnc.desktop'
      );
      execSync(`rm -f "${desktopFile}"`, { stdio: 'ignore' });
      
      // 更新桌面数据库
      execSync('update-desktop-database ~/.local/share/applications 2>/dev/null || true', {
        stdio: 'ignore',
        shell: true
      });
      
      this._protocolRegistered = false;
      return true;
    } catch {
      return false;
    }
  }

  isProtocolRegistered() {
    return this._protocolRegistered || false;
  }

  // ============ 系统通知 ============

  async notify({ title, message, type = 'info', sound = false }) {
    return new Promise((resolve) => {
      notifier.notify(
        {
          title,
          message,
          sound,
          wait: false
        },
        (error) => {
          if (error) {
            console.error('Notification error:', error);
            resolve(false);
          } else {
            resolve(true);
          }
        }
      );
    });
  }

  // ============ 声音播放 ============

  async playSound(soundPath) {
    return new Promise((resolve) => {
      if (!this._player) {
        this._player = player();
      }
      
      this._player.play(soundPath, (err) => {
        if (err) {
          console.error('Sound playback error:', err);
          resolve(false);
        } else {
          resolve(true);
        }
      });
    });
  }

  // ============ 终端管理 ============

  async launchTerminal({ cwd, shell, command }) {
    const { spawn } = await import('child_process');
    
    const terminalCmds = [
      'gnome-terminal',
      'xterm',
      'konsole',
      'xfce4-terminal'
    ];

    // 找到可用的终端
    let terminal = null;
    for (const cmd of terminalCmds) {
      try {
        spawn(cmd, ['--version'], { stdio: 'ignore' });
        terminal = cmd;
        break;
      } catch {
        continue;
      }
    }

    if (!terminal) {
      console.error('No supported terminal found');
      return false;
    }

    try {
      const shellPath = shell === 'zsh' ? '/bin/zsh' : 
                        shell === 'fish' ? '/usr/bin/fish' : '/bin/bash';
      
      spawn(terminal, ['--', shellPath, '-c', command], {
        cwd,
        detached: true,
        stdio: 'ignore'
      }).unref();
      
      return true;
    } catch (error) {
      console.error('Terminal launch error:', error.message);
      return false;
    }
  }
}
```

- [ ] **Step 2: 验证语法**

运行: `node -c cli/src/platform/linux.mjs`
预期: 无语法错误

- [ ] **Step 3: 提交**

```bash
git add cli/src/platform/linux.mjs
git commit -m "feat(platform): implement Linux platform methods"
```

---

### Task 5: 实现 macOS 平台方法

**文件:** `cli/src/platform/macos.mjs`

- [ ] **Step 1: 实现 macOS 平台方法**

修改 `cli/src/platform/macos.mjs`:

```javascript
// cli/src/platform/macos.mjs
import { BasePlatform } from './base.mjs';
import path from 'path';
import { register as registerProtocol } from 'protocol-registry';
import notifier from 'node-notifier';
import player from 'play-sound';

export class MacOSPlatform extends BasePlatform {
  constructor() {
    super();
    this._player = null;
  }

  getName() {
    return 'macos';
  }

  getConfigDir() {
    return path.join(this.getHomeDir(), '.gnc');
  }

  normalizePath(pathStr) {
    return path.posix.normalize(pathStr);
  }

  getDefaultShell() {
    if (process.env.SHELL) {
      return process.env.SHELL.split('/').pop();
    }
    return 'zsh';
  }

  supports(feature) {
    const features = ['config', 'protocol', 'notify', 'sound'];
    return features.includes(feature);
  }

  // ============ 协议注册 ============

  async registerProtocol({ handlerPath }) {
    try {
      await registerProtocol({
        protocol: 'gnc',
        command: `node "${handlerPath}" "%u"`,
        terminal: false,
        icon: null
      });
      this._protocolRegistered = true;
      return true;
    } catch (error) {
      console.error('Protocol registration error:', error.message);
      return false;
    }
  }

  async unregisterProtocol() {
    const { execSync } = await import('child_process');
    try {
      // 删除 Launch Services 配置
      execSync(
        '/System/Library/CoreServices/PB -cp "/Applications/GNC.app"',
        { stdio: 'ignore' }
      );
      
      // 删除 .app（如果存在）
      execSync('rm -rf ~/Applications/GNC.app 2>/dev/null || true', {
        stdio: 'ignore',
        shell: true
      });
      
      this._protocolRegistered = false;
      return true;
    } catch {
      return false;
    }
  }

  isProtocolRegistered() {
    return this._protocolRegistered || false;
  }

  // ============ 系统通知 ============

  async notify({ title, message, type = 'info', sound = false }) {
    return new Promise((resolve) => {
      notifier.notify(
        {
          title,
          message,
          sound,
          wait: false
        },
        (error) => {
          if (error) {
            console.error('Notification error:', error);
            resolve(false);
          } else {
            resolve(true);
          }
        }
      );
    });
  }

  // ============ 声音播放 ============

  async playSound(soundPath) {
    return new Promise((resolve) => {
      if (!this._player) {
        this._player = player({ player: 'afplay' });
      }
      
      this._player.play(soundPath, (err) => {
        if (err) {
          console.error('Sound playback error:', err);
          resolve(false);
        } else {
          resolve(true);
        }
      });
    });
  }

  // ============ 终端管理 ============

  async launchTerminal({ cwd, shell, command }) {
    const { execSync } = await import('child_process');
    
    const terminalApp = 'Terminal.app';
    const shellPath = shell === 'zsh' ? '/bin/zsh' : 
                      shell === 'fish' ? '/usr/local/bin/fish' : '/bin/bash';

    try {
      const script = `tell application "${terminalApp}"
    activate
    do script "cd \\"${cwd}\\" && ${shellPath} -c \\"${command}\\""
end tell`;

      execSync(`osascript -e '${script}'`, { stdio: 'ignore' });
      return true;
    } catch (error) {
      console.error('Terminal launch error:', error.message);
      return false;
    }
  }
}
```

- [ ] **Step 2: 验证语法**

运行: `node -c cli/src/platform/macos.mjs`
预期: 无语法错误

- [ ] **Step 3: 提交**

```bash
git add cli/src/platform/macos.mjs
git commit -m "feat(platform): implement macOS platform methods"
```

---

### Task 6: 更新 CLI 入口添加命令

**文件:** `cli/src/index.mjs`

- [ ] **Step 1: 添加协议命令到 CLI**

修改 `cli/src/index.mjs`，添加协议命令：

```javascript
// cli/src/index.mjs
import { Command } from 'commander';
import { ConfigCommands } from './commands/config.mjs';
import { WebCommands } from './commands/web.mjs';
import { ProtocolCommands } from './commands/protocol.mjs';
import { platform } from './platform/index.mjs';
import { logger } from './utils/logger.mjs';

const program = new Command();

program
  .name('gnc')
  .description('GNC 配置管理工具')
  .version('1.0.0');

const configCommands = new ConfigCommands();
const webCommands = new WebCommands();
const protocolCommands = new ProtocolCommands();

program
  .argument('[config]', '配置名称，不指定则使用默认配置')
  .allowUnknownOption(true)
  .action(async (configName, options) => {
    const name = configName || await configCommands.getDefaultConfigName();
    const extraArgs = process.argv.slice(3);
    await configCommands.launch(name, extraArgs);
  });

program
  .command('list')
  .alias('ls')
  .description('列出所有可用配置')
  .action(() => configCommands.list());

program
  .command('use <config>')
  .description('设置默认配置')
  .action((config) => configCommands.use(config));

program
  .command('web')
  .description('启动 Web 管理后台')
  .option('-p, --port <number>', '端口号', '3000')
  .action((options) => webCommands.start(options));

// ============ 协议注册命令 ============

program
  .command('register')
  .description('注册 gnc:// 协议')
  .action(async () => {
    const platformInstance = platform();
    
    if (!platformInstance.supports('protocol')) {
      logger.error(`当前平台 (${platformInstance.getName()}) 不支持协议注册`);
      process.exit(1);
    }
    
    await protocolCommands.register();
  });

program
  .command('unregister')
  .description('注销 gnc:// 协议')
  .action(async () => {
    const platformInstance = platform();
    
    if (!platformInstance.supports('protocol')) {
      logger.error(`当前平台 (${platformInstance.getName()}) 不支持协议注册`);
      process.exit(1);
    }
    
    await protocolCommands.unregister();
  });

program
  .command('protocol-status')
  .description('查看协议注册状态')
  .action(() => protocolCommands.status());

program.parse();
```

- [ ] **Step 2: 验证语法**

运行: `node -c cli/src/index.mjs`
预期: 无语法错误

- [ ] **Step 3: 重新构建**

运行: `cd cli && pnpm build`
预期: 构建成功，无错误

- [ ] **Step 4: 测试帮助命令**

运行: `node cli/dist/gnc.mjs --help`
预期: 显示帮助信息，包含 register/unregister/protocol-status 命令

- [ ] **Step 5: 提交**

```bash
git add cli/src/index.mjs
git commit -m "feat(cli): add protocol registration commands"
```

---

### Task 7: 测试协议注册功能

**测试:** 验证协议注册功能在当前平台正常工作

- [ ] **Step 1: 检查协议状态**

运行: `node cli/dist/gnc.mjs protocol-status`
预期: 显示协议未注册

- [ ] **Step 2: 注册协议**

运行: `node cli/dist/gnc.mjs register`
预期: 显示注册成功

- [ ] **Step 3: 验证注册**

运行: `node cli/dist/gnc.mjs protocol-status`
预期: 显示协议已注册

- [ ] **Step 4: 测试协议调用（可选）**

在浏览器地址栏输入: `gnc://test`
预期: 触发协议处理器

- [ ] **Step 5: 清理（可选）**

运行: `node cli/dist/gnc.mjs unregister`
预期: 显示注销成功

- [ ] **Step 6: 提交**

```bash
git add -A
git commit -m "test(cli): verify protocol registration works"
```

---

## 验收标准

1. ✅ 所有平台实现协议注册方法
2. ✅ `gnc register` 命令成功注册协议
3. ✅ `gnc unregister` 命令成功注销协议
4. ✅ `gnc protocol-status` 命令正确显示状态
5. ✅ 平台抽象层保持一致性
6. ✅ 代码通过构建无错误
7. ✅ 所有提交信息清晰规范

---

## 注意事项

1. **protocol-registry 限制**: 该包不提供协议注销功能，需要各平台手动实现
2. **权限问题**: Linux/macOS 注册协议可能需要适当权限
3. **声音文件**: play-sound 需要系统安装相应的播放器
4. **通知依赖**: node-notifier 在某些 Linux 发行版需要 libnotify
