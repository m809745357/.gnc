// cli/src/utils/logger.mjs
import chalk from 'chalk';
import fs from 'fs';
import path from 'path';
import { homedir } from 'os';

const LOG_DIR = path.join(homedir(), '.gnc', 'logs');
const LOG_FILE = path.join(LOG_DIR, `gnc-${new Date().toISOString().split('T')[0]}.log`);

// 确保日志目录存在
function ensureLogDir() {
  if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
  }
}

// 写入日志到文件（同步）
function writeToFile(level, message) {
  try {
    ensureLogDir();
    const timestamp = new Date().toISOString();
    const logLine = `[${timestamp}] [${level}] ${message}\n`;
    fs.appendFileSync(LOG_FILE, logLine, 'utf8');
  } catch (error) {
    // 文件写入失败不影响控制台输出
  }
}

// 等待文件流刷新
function flushFile() {
  try {
    const fd = fs.openSync(LOG_FILE, 'a');
    fs.fsyncSync(fd);
    fs.closeSync(fd);
  } catch (error) {
    // 忽略错误
  }
}

export const logger = {
  info(message) {
    console.log(chalk.gray(`[信息] ${message}`));
    writeToFile('INFO', message);
  },
  success(message) {
    console.log(chalk.green(`[成功] ${message}`));
    writeToFile('SUCCESS', message);
  },
  warning(message) {
    console.log(chalk.yellow(`[警告] ${message}`));
    writeToFile('WARNING', message);
  },
  warn(message) {
    // warning 的别名，保持向后兼容
    this.warning(message);
  },
  error(message) {
    console.error(chalk.red(`[错误] ${message}`));
    writeToFile('ERROR', message);
  },
  debug(message) {
    if (process.env.DEBUG) {
      console.log(chalk.gray(`[调试] ${message}`));
    }
    // debug 日志始终写入文件
    writeToFile('DEBUG', message);
  },
  // 确保日志写入完成
  flush() {
    flushFile();
  }
};
