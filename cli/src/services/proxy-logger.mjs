// cli/src/services/proxy-logger.mjs
import chalk from 'chalk';
import { RequestSanitizer } from '../utils/proxy-sanitizer.mjs';
import { join } from 'path';
import { homedir } from 'os';
import { appendFileSync, existsSync, mkdirSync } from 'fs';

export class ProxyLogger {
  constructor(options = {}) {
    this.enabled = options.enabled ?? true;
    this.level = options.level || 'info';
    this.includeBody = options.includeBody || false;
    this.logToFile = options.logToFile ?? true;

    // 设置日志文件路径
    if (this.logToFile) {
      const logDir = join(homedir(), '.gnc', 'logs');
      if (!existsSync(logDir)) {
        mkdirSync(logDir, { recursive: true });
      }
      this.logFilePath = join(logDir, 'proxy-debug.log');
    }
  }

  /**
   * 写入日志到文件
   */
  writeToFile(message) {
    if (!this.logToFile || !this.logFilePath) return;
    try {
      const timestamp = new Date().toISOString();
      appendFileSync(this.logFilePath, `[${timestamp}] ${message}\n`);
    } catch (error) {
      // 忽略写入错误，避免日志系统本身的问题
    }
  }

  /**
   * 日志级别
   */
  static LEVELS = {
    debug: 0,
    info: 1,
    warn: 2,
    error: 3
  };

  /**
   * 记录请求
   */
  logRequest(req, requestId) {
    if (!this.enabled) return;

    const sanitized = RequestSanitizer.sanitizeForLogging(req);
    const levelColor = this.getLevelColor('info');
    const logMessage = `[Request ${requestId}] ${req.method} ${sanitized.url}`;

    console.log(`${chalk.gray('[')}${levelColor}${logMessage}${chalk.gray(']')}`);
    this.writeToFile(logMessage);
  }

  /**
   * 记录响应
   */
  logResponse(req, res, requestId, duration) {
    if (!this.enabled) return;

    const statusColor = this.getStatusColor(res.statusCode);
    const durationStr = duration ? ` (${duration}ms)` : '';
    const logMessage = `[${res.statusCode}] ${requestId}${durationStr}`;

    console.log(`${chalk.gray('[')}${statusColor}${logMessage}${chalk.gray(']')}`);
    this.writeToFile(logMessage);
  }

  /**
   * 记录缓存命中
   */
  logCacheHit(requestId) {
    if (!this.enabled) return;
    const logMessage = `CACHE HIT ${requestId}`;
    console.log(`${chalk.gray('[')}${chalk.green('CACHE HIT')}${chalk.gray(']')} ${requestId}`);
    this.writeToFile(logMessage);
  }

  /**
   * 记录错误
   */
  logError(message, error, requestId) {
    if (!this.enabled || !this.shouldLog('error')) return;

    const logMessage = `${requestId}: ${message}${error?.message ? ' - ' + error.message : ''}`;
    console.error(`${chalk.red('ERROR')} ${requestId}: ${message}`);
    if (error && error.message) {
      console.error(`  ${chalk.gray(error.message)}`);
    }
    this.writeToFile(`ERROR ${logMessage}`);
  }

  /**
   * 记录调试信息
   */
  logDebug(message, requestId) {
    if (!this.enabled || !this.shouldLog('debug')) return;

    console.log(`${chalk.gray('[')}${chalk.dim('DEBUG')}${chalk.gray(']')} ${requestId}: ${message}`);
  }

  /**
   * 获取状态码颜色
   */
  getStatusColor(statusCode) {
    if (statusCode >= 200 && statusCode < 300) return chalk.green;
    if (statusCode >= 300 && statusCode < 400) return chalk.yellow;
    if (statusCode >= 400 && statusCode < 500) return chalk.red;
    return chalk.red;
  }

  /**
   * 获取日志级别颜色
   */
  getLevelColor(level) {
    switch (level) {
      case 'debug': return chalk.dim;
      case 'info': return chalk.blue;
      case 'warn': return chalk.yellow;
      case 'error': return chalk.red;
      default: return chalk.gray;
    }
  }

  /**
   * 检查是否应该记录某个级别
   */
  shouldLog(level) {
    return ProxyLogger.LEVELS[level] >= ProxyLogger.LEVELS[this.level];
  }

  /**
   * 记录 info 信息
   */
  info(message) {
    if (!this.enabled || !this.shouldLog('info')) return;
    console.log(`${chalk.blue('INFO')} ${message}`);
  }

  /**
   * 记录 warning 信息
   */
  warn(message) {
    if (!this.enabled || !this.shouldLog('warn')) return;
    console.log(`${chalk.yellow('WARN')} ${message}`);
  }

  /**
   * 记录 error 信息
   */
  error(message) {
    if (!this.enabled || !this.shouldLog('error')) return;
    console.error(`${chalk.red('ERROR')} ${message}`);
  }

  /**
   * 记录 debug 信息
   */
  debug(message) {
    if (!this.enabled || !this.shouldLog('debug')) return;
    console.log(`${chalk.dim('DEBUG')} ${message}`);
  }
}
