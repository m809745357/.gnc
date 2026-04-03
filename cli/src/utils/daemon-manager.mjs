// cli/src/utils/daemon-manager.mjs
import { spawn } from 'child_process';
import { writeFile, appendFile, mkdir } from 'fs/promises';
import { existsSync, openSync } from 'fs';
import { join } from 'path';
import { PidManager } from './port-checker.mjs';
import { platform } from '../platform/index.mjs';

/**
 * 守护进程管理器
 */
export class DaemonManager {
  constructor(serviceName) {
    this.serviceName = serviceName;
    this.pidManager = new PidManager(serviceName);
  }

  /**
   * 获取日志文件路径
   */
  getLogPaths() {
    const logDir = join(platform().getConfigDir(), 'logs');
    return {
      stdout: join(logDir, `${this.serviceName}.log`),
      stderr: join(logDir, `${this.serviceName}.error.log`)
    };
  }

  /**
   * 确保日志目录存在
   */
  async ensureLogDir() {
    const logDir = join(platform().getConfigDir(), 'logs');
    if (!existsSync(logDir)) {
      await mkdir(logDir, { recursive: true });
    }
  }

  /**
   * 启动守护进程
   * @param {string} command - 命令
   * @param {string[]} args - 参数
   * @param {Object} options - 选项
   * @param {string} options.cwd - 工作目录
   * @param {Object} options.env - 环境变量
   * @returns {Promise<{pid: number, logPaths: Object}>}
   */
  async start(command, args, options = {}) {
    const logPaths = this.getLogPaths();
    await this.ensureLogDir();

    return new Promise((resolve, reject) => {
      // 打开日志文件
      const out = openSync(logPaths.stdout, 'a');
      const err = openSync(logPaths.stderr, 'a');

      // 写入启动标记
      const timestamp = new Date().toISOString();
      const startMessage = `\n${'='.repeat(60)}\n[${timestamp}] 守护进程启动\n命令: ${command} ${args.join(' ')}\n${'='.repeat(60)}\n`;

      appendFile(logPaths.stdout, startMessage).catch(() => {});

      // 启动分离的进程
      const childProcess = spawn(command, args, {
        cwd: options.cwd,
        env: { ...process.env, ...options.env },
        stdio: ['ignore', out, err],
        detached: true,
        windowsHide: true
      });

      // 取消父进程引用，让子进程独立运行
      childProcess.unref();

      // 等待一小段时间确保进程启动
      setTimeout(async () => {
        try {
          // 检查进程是否仍在运行
          childProcess.kill(0);

          // 写入 PID
          await this.pidManager.writePid(process.pid);

          resolve({
            pid: process.pid,
            logPaths
          });
        } catch (error) {
          // 进程启动失败
          reject(new Error('守护进程启动失败'));
        }
      }, 500);
    });
  }

  /**
   * 停止守护进程
   * @returns {Promise<boolean>}
   */
  async stop() {
    const status = await this.pidManager.getStatus();

    if (!status.running) {
      return false;
    }

    const { execSync } = await import('child_process');

    try {
      if (process.platform === 'win32') {
        execSync(`taskkill /F /PID ${status.pid}`, { stdio: 'ignore' });
      } else {
        execSync(`kill ${status.pid}`, { stdio: 'ignore' });
      }

      await this.pidManager.removePid();
      return true;
    } catch {
      await this.pidManager.removePid();
      return true;
    }
  }

  /**
   * 获取守护进程状态
   * @returns {Promise<{running: boolean, pid?: number}>}
   */
  async getStatus() {
    return await this.pidManager.getStatus();
  }

  /**
   * 读取日志
   * @param {Object} options - 选项
   * @param {number} options.lines - 行数
   * @param {boolean} options.follow - 是否跟踪（tail -f）
   * @param {string} options.type - 日志类型 (stdout|stderr|all)
   */
  async readLogs(options = {}) {
    const logPaths = this.getLogPaths();
    const lines = options.lines || 100;
    const type = options.type || 'stdout';

    const logFile = type === 'stderr' ? logPaths.stderr :
                    type === 'all' ? null : logPaths.stdout;

    if (type === 'all') {
      // 读取所有日志类型
      return {
        stdout: await this._readLogFile(logPaths.stdout, lines),
        stderr: await this._readLogFile(logPaths.stderr, lines)
      };
    }

    return {
      [type]: await this._readLogFile(logFile, lines)
    };
  }

  /**
   * 读取日志文件
   */
  async _readLogFile(filePath, lines) {
    const { readFile } = await import('fs/promises');

    if (!existsSync(filePath)) {
      return '';
    }

    try {
      const content = await readFile(filePath, 'utf-8');
      const allLines = content.split('\n').filter(line => line.trim());

      // 返回最后 N 行
      return allLines.slice(-lines).join('\n');
    } catch {
      return '';
    }
  }

  /**
   * 清空日志
   * @param {string} type - 日志类型 (stdout|stderr|all)
   */
  async clearLogs(type = 'all') {
    const logPaths = this.getLogPaths();
    const { writeFile } = await import('fs/promises');

    if (type === 'all' || type === 'stdout') {
      await writeFile(logPaths.stdout, '');
    }
    if (type === 'all' || type === 'stderr') {
      await writeFile(logPaths.stderr, '');
    }
  }
}
