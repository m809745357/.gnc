// cli/src/utils/port-checker.mjs
import { execSync } from 'child_process';
import { writeFile, unlink, readFile } from 'fs/promises';
import { existsSync } from 'fs';
import { join } from 'path';
import { platform } from '../platform/index.mjs';

/**
 * 检查端口是否被占用
 * @param {number|string} port - 端口号
 * @returns {Promise<{available: boolean, pid?: string}>}
 */
export async function checkPortAvailable(port) {
  try {
    let pid = null;

    if (process.platform === 'win32') {
      // Windows: 使用 PowerShell 检查端口
      const result = execSync(
        `powershell -Command "Get-NetTCPConnection -LocalPort ${port} -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess"`,
        { encoding: 'utf-8' }
      ).trim();

      if (result) {
        pid = result.split('\n')[0];
      }
    } else {
      // Unix: 使用 lsof 检查端口
      try {
        const result = execSync(`lsof -ti:${port}`, { encoding: 'utf-8' }).trim();
        if (result) {
          pid = result;
        }
      } catch {
        // lsof 返回非0表示端口未被占用
      }
    }

    return {
      available: !pid,
      pid: pid || undefined
    };
  } catch (error) {
    // 检查失败，假设端口可用
    return { available: true };
  }
}

/**
 * 检查进程是否还在运行
 * @param {string} pid - 进程ID
 * @returns {Promise<boolean>}
 */
export async function isProcessRunning(pid) {
  try {
    if (process.platform === 'win32') {
      const result = execSync(`tasklist /FI "PID eq ${pid}" /NH`, { encoding: 'utf-8' });
      // tasklist 会返回包含PID的行，如果进程存在
      return result.includes(String(pid));
    } else {
      execSync(`kill -0 ${pid}`, { stdio: 'ignore' });
      return true;
    }
  } catch {
    return false;
  }
}

/**
 * PID 管理类
 */
export class PidManager {
  constructor(serviceName) {
    this.serviceName = serviceName;
    this.pidFile = join(platform().getConfigDir(), 'pids', `${serviceName}.pid`);
  }

  /**
   * 获取PID文件路径
   */
  getPidFile() {
    return this.pidFile;
  }

  /**
   * 写入PID
   */
  async writePid(pid) {
    const { ensureDir } = await import('./path.mjs');
    await ensureDir(join(platform().getConfigDir(), 'pids'));
    await writeFile(this.pidFile, String(pid), 'utf-8');
  }

  /**
   * 读取PID
   */
  async readPid() {
    if (!existsSync(this.pidFile)) {
      return null;
    }

    try {
      const content = await readFile(this.pidFile, 'utf-8');
      return content.trim();
    } catch {
      return null;
    }
  }

  /**
   * 删除PID文件
   */
  async removePid() {
    if (existsSync(this.pidFile)) {
      await unlink(this.pidFile);
    }
  }

  /**
   * 检查服务是否正在运行（基于PID文件和进程状态）
   */
  async isRunning() {
    const pid = await this.readPid();
    if (!pid) {
      return false;
    }

    const running = await isProcessRunning(pid);
    if (!running) {
      // 进程已停止，清理PID文件
      await this.removePid();
      return false;
    }

    return true;
  }

  /**
   * 获取服务状态
   */
  async getStatus() {
    const pid = await this.readPid();

    if (!pid) {
      return { running: false, pid: null };
    }

    const running = await isProcessRunning(pid);

    if (!running) {
      await this.removePid();
      return { running: false, pid: null };
    }

    return { running: true, pid };
  }
}
