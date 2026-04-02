// cli/src/services/proxy-rate-limit.mjs

/**
 * 滑动窗口限流器
 */
export class SlidingWindowRateLimiter {
  constructor(db, options = {}) {
    this.db = db;
    this.requestsPerMinute = options.requestsPerMinute ?? 60;
    this.burst = options.burst ?? 10;
  }

  /**
   * 检查是否允许请求（原子操作）
   */
  async checkLimit(key) {
    try {
      const now = Date.now();
      const windowStart = now - 60000; // 1分钟窗口

      // 在事务中执行原子操作
      const result = this.db.db.transaction(() => {
        // 1. 清理过期记录
        this.db.db.prepare('DELETE FROM proxy_rate_limit WHERE window_start < ?').run(windowStart);

        // 2. 获取当前窗口计数
        const row = this.db.db.prepare('SELECT request_count FROM proxy_rate_limit WHERE client_key = ?').get(key);
        const count = row ? row.request_count : 0;

        // 3. 检查是否超限
        if (count >= this.requestsPerMinute) {
          const oldestRow = this.db.db.prepare('SELECT window_start FROM proxy_rate_limit WHERE client_key = ? ORDER BY window_start ASC LIMIT 1').get(key);
          if (oldestRow) {
            const retryAfter = Math.ceil((oldestRow.window_start + 60000 - now) / 1000);
            return { allowed: false, retryAfter };
          }
          return { allowed: false, retryAfter: 60 };
        }

        // 4. 原子性递增
        const existing = this.db.db.prepare('SELECT request_count FROM proxy_rate_limit WHERE client_key = ? AND window_start = ?').get(key, Math.floor(now / 60000) * 60000);

        if (existing) {
          this.db.db.prepare('UPDATE proxy_rate_limit SET request_count = request_count + 1 WHERE client_key = ? AND window_start = ?').run(key, Math.floor(now / 60000) * 60000);
        } else {
          this.db.db.prepare('INSERT INTO proxy_rate_limit (client_key, window_start, request_count) VALUES (?, ?, 1)').run(key, Math.floor(now / 60000) * 60000);
        }

        return { allowed: true };
      })();

      return result;
    } catch (error) {
      console.error('[RateLimit] Check error:', error.message);
      return { allowed: false, error: error.message };
    }
  }

  /**
   * 重置限流状态
   */
  async reset(key) {
    try {
      this.db.db.prepare('DELETE FROM proxy_rate_limit WHERE client_key = ?').run(key);
    } catch (error) {
      console.error('[RateLimit] Reset error:', error.message);
    }
  }

  /**
   * 获取限流状态
   */
  async getStatus(key) {
    try {
      const now = Date.now();
      const windowStart = now - 60000;

      // 清理过期记录
      this.db.db.prepare('DELETE FROM proxy_rate_limit WHERE window_start < ?').run(windowStart);

      // 获取当前计数
      const row = this.db.db.prepare('SELECT SUM(request_count) as count FROM proxy_rate_limit WHERE client_key = ? AND window_start >= ?').get(key, windowStart);
      const count = row ? row.count : 0;

      return {
        key,
        used: count,
        remaining: Math.max(0, this.requestsPerMinute - count),
      };
    } catch (error) {
      console.error('[RateLimit] Status error:', error.message);
      return { key, used: 0, remaining: this.requestsPerMinute };
    }
  }
}
