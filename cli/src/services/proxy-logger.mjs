// cli/src/services/proxy-logger.mjs
import chalk from 'chalk';
import { RequestSanitizer } from '../utils/proxy-sanitizer.mjs';

export class ProxyLogger {
  constructor(options = {}) {
    this.enabled = options.enabled ?? true;
    this.level = options.level || 'info';
    this.includeBody = options.includeBody || false;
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

    console.log(`${chalk.gray('[')}${levelColor}[Request ${requestId}]${chalk.gray(']')} ${req.method} ${sanitized.url}`);
  }

  /**
   * 记录响应
   */
  logResponse(req, res, requestId, duration) {
    if (!this.enabled) return;

    const statusColor = this.getStatusColor(res.statusCode);
    const durationStr = duration ? ` (${duration}ms)` : '';

    console.log(`${chalk.gray('[')}${statusColor}[${res.statusCode}${chalk.gray(']')} ${requestId}${durationStr}`);
  }

  /**
   * 记录缓存命中
   */
  logCacheHit(requestId) {
    if (!this.enabled) return;
    console.log(`${chalk.gray('[')}${chalk.green('CACHE HIT')}${chalk.gray(']')} ${requestId}`);
  }

  /**
   * 记录错误
   */
  logError(message, error, requestId) {
    if (!this.enabled || !this.shouldLog('error')) return;

    console.error(`${chalk.red('ERROR')} ${requestId}: ${message}`);
    if (error && error.message) {
      console.error(`  ${chalk.gray(error.message)}`);
    }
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
}
