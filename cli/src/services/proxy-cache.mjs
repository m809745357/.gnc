// cli/src/services/proxy-cache.mjs
import { generateCacheKey } from '../utils/proxy-utils.mjs';
import { getPool } from './mysql-pool.mjs';

export class ProxyCache {
  constructor(db, options = {}) {
    this.db = db;
    this.pool = getPool();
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

    // 验证 cache_key 有效
    if (!key || key.length === 0) {
      console.error('[Cache] Invalid cache key generated, skipping cache get');
      return null;
    }

    try {
      const [rows] = await this.pool.execute(
        'SELECT response_body, headers, status_code, expires_at FROM proxy_cache WHERE cache_key = ?',
        [key]
      );

      const row = rows[0];

      // MySQL 返回数组，第一行是数据
      if (!row) {
        return null;
      }

      // 检查是否过期
      if (row.expires_at < Date.now()) {
        await this.delete(key);
        return null;
      }

      // 安全地解析 headers
      let parsedHeaders;
      try {
        if (!row.headers || row.headers === 'undefined' || row.headers === 'null') {
          parsedHeaders = {};
        } else {
          parsedHeaders = JSON.parse(row.headers);
        }
      } catch (parseError) {
        console.warn('[Cache] Failed to parse headers, using empty object:', row.headers?.substring(0, 50));
        parsedHeaders = {};
      }

      // 更新命中计数
      await this.pool.execute(
        'UPDATE proxy_cache SET hit_count = hit_count + 1 WHERE cache_key = ?',
        [key]
      );

      return {
        statusCode: row.status_code || 200,
        headers: parsedHeaders,
        body: row.response_body || ''
      };
    } catch (error) {
      if (!error.message.includes('Table') && !error.message.includes("doesn't exist")) {
        console.error('[Cache] Get error:', error.message);
      }
      return null;
    }
  }

  /**
   * 设置缓存
   */
  async set(method, url, headers, body, response) {
    if (!this.enabled) return;

    // 调试日志
    if (!method || !url) {
      console.error('[Cache] Invalid parameters:', { method, url, hasResponse: !!response });
      return;
    }

    // 验证 URL 格式
    if (url.includes(':///') || url.length < 10) {
      console.error('[Cache] Invalid URL format:', url);
      return;
    }

    const key = generateCacheKey(method, url, headers, body);

    // 验证 cache_key 有效
    if (!key || key.length === 0) {
      console.error('[Cache] Invalid cache key generated:', { method, url, keyLength: key?.length });
      return;
    }

    // 验证 response 对象
    if (!response || typeof response !== 'object') {
      console.error('[Cache] Invalid response object');
      return;
    }

    const size = response.body?.length || 0;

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
      const [countResult] = await this.pool.execute(
        'SELECT COUNT(*) as count FROM proxy_cache'
      );
      const count = countResult[0].count;

      if (count >= this.maxSize) {
        await this.evictOldest();
      }

      // 准备参数，使用数组形式
      const now = Date.now();
      const params = [
        key,
        method || 'GET',
        url || '',
        response.body || '',
        JSON.stringify(response.headers && typeof response.headers === 'object' ? response.headers : {}),
        response.statusCode || 200,
        now,
        now + (this.ttl * 1000)
      ];

      // 验证所有必需参数
      for (const [k, v] of Object.entries(params)) {
        if (v === undefined || v === null) {
          console.error(`[Cache] Parameter ${k} is ${v}, skipping cache set`);
          return;
        }
      }

      await this.pool.execute(
        `INSERT INTO proxy_cache (cache_key, method, url, response_body, headers, status_code, created_at, expires_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           response_body = VALUES(response_body),
           headers = VALUES(headers),
           status_code = VALUES(status_code),
           expires_at = VALUES(expires_at),
           hit_count = 0`,
        params
      );
    } catch (error) {
      if (!error.message.includes('Table') && !error.message.includes("doesn't exist")) {
        console.error('[Cache] Set error:', error.message, {
          method,
          url,
          cacheKey: key?.substring(0, 20),
          hasResponseBody: !!response?.body,
          statusCode: response?.statusCode
        });
      }
    }
  }

  /**
   * 删除缓存
   */
  async delete(key) {
    try {
      await this.pool.execute(
        'DELETE FROM proxy_cache WHERE cache_key = ?',
        [key]
      );
    } catch (error) {
      console.error('[Cache] Delete error:', error.message);
    }
  }

  /**
   * 淘汰最旧的缓存
   */
  async evictOldest() {
    try {
      await this.pool.execute(
        'DELETE FROM proxy_cache ORDER BY created_at ASC LIMIT 1'
      );
    } catch (error) {
      console.error('[Cache] Evict error:', error.message);
    }
  }

  /**
   * 清理无效的缓存条目
   */
  async cleanupInvalidEntries() {
    try {
      // 查找所有缓存条目
      const [rows] = await this.pool.execute(
        'SELECT cache_key, headers, status_code FROM proxy_cache'
      );

      let cleanedCount = 0;
      for (const row of rows) {
        let shouldDelete = false;

        // 检查 headers 是否有效
        if (!row.headers || row.headers === 'undefined' || row.headers === 'null') {
          shouldDelete = true;
        } else {
          try {
            JSON.parse(row.headers);
          } catch {
            shouldDelete = true;
          }
        }

        // 检查 status_code 是否有效
        if (!row.status_code || row.status_code === 'undefined' || row.status_code === 'null') {
          shouldDelete = true;
        }

        // 删除无效条目
        if (shouldDelete) {
          await this.pool.execute(
            'DELETE FROM proxy_cache WHERE cache_key = ?',
            [row.cache_key]
          );
          cleanedCount++;
        }
      }

      if (cleanedCount > 0) {
        console.log(`[Cache] Cleaned up ${cleanedCount} invalid cache entries`);
      }
    } catch (error) {
      if (!error.message.includes('Table') && !error.message.includes("doesn't exist")) {
        console.error('[Cache] Cleanup error:', error.message);
      }
    }
  }

  /**
   * 清空缓存
   */
  async clear() {
    try {
      await this.pool.execute('DELETE FROM proxy_cache');
      console.log('[Cache] All cache cleared');
    } catch (error) {
      console.error('[Cache] Clear error:', error.message);
    }
  }

  /**
   * 获取缓存统计
   */
  async getStats() {
    try {
      const [totalResult] = await this.pool.execute('SELECT COUNT(*) as total FROM proxy_cache');
      const [expiredResult] = await this.pool.execute(
        'SELECT COUNT(*) as expired FROM proxy_cache WHERE expires_at < ?',
        [Date.now()]
      );
      const [hitResult] = await this.pool.execute('SELECT SUM(hit_count) as hits FROM proxy_cache');

      const total = totalResult[0].total;
      const expired = expiredResult[0].expired;
      const hits = hitResult[0].hits || 0;
      const active = total - expired;

      return {
        total,
        active,
        expired,
        hits,
        hitRate: total > 0 ? hits / total : 0
      };
    } catch (error) {
      console.error('[Cache] Stats error:', error.message);
      return { total: 0, active: 0, expired: 0, hitRate: 0 };
    }
  }
}
