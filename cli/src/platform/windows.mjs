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
        command: `node "${handlerPath}" "%1"`,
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
