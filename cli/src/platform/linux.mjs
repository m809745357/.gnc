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
