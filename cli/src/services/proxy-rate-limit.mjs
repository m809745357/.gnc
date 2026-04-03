// cli/src/services/proxy-rate-limit.mjs
import crypto from 'crypto';
import { getPool } from './mysql-pool.mjs';

/**
 * 滑动窗口限流器 - MySQL 版本
 */
export class SlidingWindowRateLimiter {
  constructor(db, options = {}) {
    this.db = db;
    this.pool = getPool();
    this.enabled = options.enabled ?? false;
    this.windowMs = options.windowMs || 60000; // 1分钟
    this.maxRequests = options.maxRequests || 100;
  }

  /**
   * 检查是否允许请求（原子操作）
   */
  async checkLimit(clientKey) {
    if (!this.enabled) {
      return { allowed: true };
    }

    const now = Date.now();
    const currentWindowStart = Math.floor(now / this.windowMs) * this.windowMs;

    try {
      // 清理过期记录
      await this.pool.execute(
        'DELETE FROM proxy_rate_limit WHERE window_start < ?',
        [currentWindowStart - this.windowMs * 2]
      );

      // 检查当前窗口计数
      const [rows] = await this.pool.execute(
        'SELECT request_count FROM proxy_rate_limit WHERE client_key = ? AND window_start = ?',
        [clientKey, currentWindowStart]
      );

      if (rows.length > 0 && rows[0].request_count >= this.maxRequests) {
        const retryAfter = Math.ceil((currentWindowStart + this.windowMs - now) / 1000);
        return { allowed: false, retryAfter: Math.max(1, retryAfter) };
      }

      // 原子性递增（使用 INSERT ... ON DUPLICATE KEY UPDATE）
      await this.pool.execute(
        `INSERT INTO proxy_rate_limit (client_key, window_start, request_count)
         VALUES (?, ?, 1)
         ON DUPLICATE KEY UPDATE
           request_count = request_count + 1`,
        [clientKey, currentWindowStart]
      );

      return { allowed: true };
    } catch (error) {
      console.error('[RateLimit] Check error:', error.message);
      return { allowed: true }; // 出错时允许请求
    }
  }

  /**
   * 清除客户端限流记录
   */
  async clearClient(clientKey) {
    try {
      await this.pool.execute(
        'DELETE FROM proxy_rate_limit WHERE client_key = ?',
        [clientKey]
      );
    } catch (error) {
      console.error('[RateLimit] Clear error:', error.message);
    }
  }

  /**
   * 获取统计信息
   */
  async getStats() {
    try {
      const [checkResult] = await this.pool.execute(
        'SELECT SUM(request_count) as total FROM proxy_rate_limit'
      );

      const checks = checkResult[0].total || 0;

      return {
        checks,
        rejects: 0, // TODO: 实现 rejects 统计
        rejectRate: 0
      };
    } catch (error) {
      console.error('[RateLimit] Stats error:', error.message);
      return { checks: 0, rejects: 0, rejectRate: 0 };
    }
  }
}
