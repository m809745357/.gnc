// cli/src/utils/pid-manager.mjs
import { writeFile, unlink, readFile, mkdir } from 'fs/promises';
import { existsSync } from 'fs';
import { join } from 'path';
import { homedir } from 'os';

const PID_DIR = join(homedir(), '.gnc', 'run');

/**
 * 确保 PID 目录存在
 */
async function ensureDir() {
  if (!existsSync(PID_DIR)) {
    await mkdir(PID_DIR, { recursive: true });
  }
}

/**
 * PID 文件管理器
 */
export class PIDManager {
  static getFilePath(name) {
    return join(PID_DIR, `${name}.pid`);
  }

  static async write(name, pid) {
    await ensureDir();
    const filePath = this.getFilePath(name);
    await writeFile(filePath, String(pid), 'utf-8');
  }

  static async read(name) {
    const filePath = this.getFilePath(name);
    if (!existsSync(filePath)) {
      return null;
    }
    const content = await readFile(filePath, 'utf-8');
    return parseInt(content, 10);
  }

  static async remove(name) {
    const filePath = this.getFilePath(name);
    try {
      await unlink(filePath);
    } catch {
      // 文件不存在，忽略
    }
  }

  static async isRunning(name) {
    const pid = await this.read(name);
    if (!pid) {
      return false;
    }

    // 检查进程是否存在
    try {
      process.kill(pid, 0); // 0 信号不杀死进程，只检查存在性
      return true;
    } catch {
      // 进程不存在，清理 PID 文件
      await this.remove(name);
      return false;
    }
  }

  static async kill(name) {
    const pid = await this.read(name);
    if (!pid) {
      return false;
    }

    try {
      // Windows 使用 SIGTERM（等价于进程终止），Unix 使用 SIGTERM
      process.kill(pid, 'SIGTERM');
      await this.remove(name);
      return true;
    } catch (error) {
      // 进程可能已不存在，清理 PID 文件
      await this.remove(name);
      return error.code === 'ESRCH'; // ESRCH = no such process
    }
  }
}
