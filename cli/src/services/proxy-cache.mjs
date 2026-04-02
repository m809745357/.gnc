// cli/src/services/proxy-cache.mjs
import { generateCacheKey } from '../utils/proxy-utils.mjs';

export class ProxyCache {
  constructor(db, options = {}) {
    this.db = db;
    this.enabled = options.enabled ?? true;
    this.ttl = options.ttl ?? 3600;
    this.maxSize = options.maxSize ?? 1000;
    this.maxResponseSize = 10 * 1024 * 1024; // 10MB
  }

  /**
   * 获取缓存
   */
  async get(method, url, headers, body) {
    if (!this.enabled) return null;

    const key = generateCacheKey(method, url, headers, body);

    try {
      const row = this.db.db.prepare(
        'SELECT response_body, headers, status_code, expires_at FROM proxy_cache WHERE cache_key = ?'
      ).get(key);

      if (!row) return null;

      // 检查是否过期
      if (row.expires_at < Date.now()) {
        await this.delete(key);
        return null;
      }

      // 更新命中计数
      this.db.db.prepare('UPDATE proxy_cache SET hit_count = hit_count + 1 WHERE cache_key = ?').run(key);

      return {
        statusCode: row.status_code,
        headers: JSON.parse(row.headers),
        body: row.response_body
      };
    } catch (error) {
      console.error('[Cache] Get error:', error.message);
      return null;
    }
  }

  /**
   * 设置缓存
   */
  async set(method, url, headers, body, response) {
    if (!this.enabled) return;

    const key = generateCacheKey(method, url, headers, body);
    const size = response.body.length;

    // 不缓存过大的响应
    if (size > this.maxResponseSize) {
      return;
    }

    // 只缓存成功的响应
    if (response.statusCode !== 200) {
      return;
    }

    try {
      // 检查缓存数量限制
      const count = this.db.db.prepare('SELECT COUNT(*) as count FROM proxy_cache').get().count;
      if (count >= this.maxSize) {
        await this.evictOldest();
      }

      this.db.db.prepare(`
        INSERT INTO proxy_cache (cache_key, method, url, response_body, headers, status_code, created_at, expires_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        key,
        method,
        url,
        response.body,
        JSON.stringify(response.headers),
        response.statusCode,
        Date.now(),
        Date.now() + (this.ttl * 1000)
      );
    } catch (error) {
      console.error('[Cache] Set error:', error.message);
    }
  }

  /**
   * 删除缓存
   */
  async delete(key) {
    try {
      this.db.db.prepare('DELETE FROM proxy_cache WHERE cache_key = ?').run(key);
    } catch (error) {
      console.error('[Cache] Delete error:', error.message);
    }
  }

  /**
   * 淘汰最旧的缓存
   */
  async evictOldest() {
    try {
      this.db.db.prepare('DELETE FROM proxy_cache ORDER BY created_at ASC LIMIT 1').run();
    } catch (error) {
      console.error('[Cache] Evict error:', error.message);
    }
  }

  /**
   * 清除所有缓存
   */
  async clear() {
    try {
      this.db.db.prepare('DELETE FROM proxy_cache').run();
    } catch (error) {
      console.error('[Cache] Clear error:', error.message);
    }
  }

  /**
   * 获取缓存统计
   */
  async getStats() {
    try {
      const total = this.db.db.prepare('SELECT COUNT(*) as count FROM proxy_cache').get().count;
      const expired = this.db.db.prepare('SELECT COUNT(*) as count FROM proxy_cache WHERE expires_at < ?').get(Date.now()).count;
      const totalHits = this.db.db.prepare('SELECT SUM(hit_count) as hits FROM proxy_cache').get().hits || 0;

      return {
        total,
        expired,
        active: total - expired,
        hitRate: total > 0 ? totalHits / total : 0
      };
    } catch (error) {
      console.error('[Cache] Stats error:', error.message);
      return { total: 0, expired: 0, active: 0, hitRate: 0 };
    }
  }
}
