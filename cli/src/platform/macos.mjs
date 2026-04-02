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
