// cli/src/platform/windows.mjs
import { BasePlatform } from './base.mjs';
import path from 'path';
import { execSync } from 'child_process';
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
    const { execSync } = await import('child_process');

    try {
      // 使用 PowerShell 注册 URL 协议
      // 创建注册表项
      const commands = [
        // 创建根项
        `New-Item -Path 'HKCU:\\Software\\Classes\\gnc' -Force -ErrorAction Stop | Out-Null`,
        `Set-ItemProperty -Path 'HKCU:\\Software\\Classes\\gnc' -Name '(Default)' -Value 'URL:gnc Protocol' -Force -ErrorAction Stop`,
        `Set-ItemProperty -Path 'HKCU:\\Software\\Classes\\gnc' -Name 'URL Protocol' -Value '' -Force -ErrorAction Stop`,
        // 创建图标项
        `New-Item -Path 'HKCU:\\Software\\Classes\\gnc\\DefaultIcon' -Force -ErrorAction Stop | Out-Null`,
        `Set-ItemProperty -Path 'HKCU:\\Software\\Classes\\gnc\\DefaultIcon' -Name '(Default)' -Value '${process.execPath}' -Force -ErrorAction Stop`,
        // 创建命令项
        `New-Item -Path 'HKCU:\\Software\\Classes\\gnc\\shell\\open\\command' -Force -ErrorAction Stop | Out-Null`,
        `Set-ItemProperty -Path 'HKCU:\\Software\\Classes\\gnc\\shell\\open\\command' -Name '(Default)' -Value 'node "${handlerPath}" "%1"' -Force -ErrorAction Stop`
      ];

      for (const cmd of commands) {
        execSync(`powershell -Command "${cmd}"`, { stdio: 'ignore' });
      }

      this._protocolRegistered = true;
      return true;
    } catch (error) {
      console.error('Protocol registration error:', error.message);
      return false;
    }
  }

  async unregisterProtocol() {
    // 使用 PowerShell 删除注册表项
    try {
      execSync(
        'powershell -Command "if (Test-Path \'HKCU:\\Software\\Classes\\gnc\') { Remove-Item -Path \'HKCU:\\Software\\Classes\\gnc\' -Recurse -Force }"',
        { stdio: 'ignore' }
      );
      this._protocolRegistered = false;
      return true;
    } catch {
      // 即使出错也清除标志
      this._protocolRegistered = false;
      return true;
    }
  }

  isProtocolRegistered() {
    try {
      const result = execSync(
        'powershell -Command "Test-Path \'HKCU:\\Software\\Classes\\gnc\'"',
        { encoding: 'utf-8', stdio: 'pipe' }
      );
      return result.trim() === 'True';
    } catch {
      return false;
    }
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
