// web/server/src/routes/proxy-api.mjs
import express from 'express';
import { ProxyDB } from '../../../cli/src/services/proxy-db.mjs';
import chalk from 'chalk';

const router = express.Router();

/**
 * 获取代理状态
 */
router.get('/status', (req, res) => {
  try {
    // TODO: 从全局状态获取代理服务器状态
    res.json({
      status: 'ok',
      proxy: {
        running: false,
        mode: 'standalone'
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * 获取缓存统计
 */
router.get('/cache/stats', (req, res) => {
  try {
    const db = new ProxyDB();

    const total = db.db.prepare('SELECT COUNT(*) as count FROM proxy_cache').get().count;
    const expired = db.db.prepare('SELECT COUNT(*) as count FROM proxy_cache WHERE expires_at < ?').get(Date.now()).count;
    const totalHits = db.db.prepare('SELECT SUM(hit_count) as hits FROM proxy_cache').get().hits || 0;

    db.close();

    res.json({
      total,
      expired,
      active: total - expired,
      hitRate: total > 0 ? totalHits / total : 0
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * 清除缓存
 */
router.post('/cache/clear', (req, res) => {
  try {
    const db = new ProxyDB();
    db.db.prepare('DELETE FROM proxy_cache').run();
    db.close();

    res.json({ success: true, message: 'Cache cleared' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * 获取限流状态
 */
router.get('/rate-limit/status', (req, res) => {
  try {
    const { key } = req.query;
    const db = new ProxyDB();

    if (!key) {
      return res.status(400).json({ error: 'Missing key parameter' });
    }

    const now = Date.now();
    const windowStart = now - 60000;

    db.db.prepare('DELETE FROM proxy_rate_limit WHERE window_start < ?').run(windowStart);

    const row = db.db.prepare('SELECT SUM(request_count) as count FROM proxy_rate_limit WHERE client_key = ? AND window_start >= ?').get(key, windowStart);
    const count = row ? row.count : 0;

    db.close();

    res.json({
      key,
      used: count,
      remaining: Math.max(0, 60 - count)
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * 重置限流
 */
router.post('/rate-limit/reset', (req, res) => {
  try {
    const { key } = req.body;
    const db = new ProxyDB();

    if (!key) {
      return res.status(400).json({ error: 'Missing key in request body' });
    }

    db.db.prepare('DELETE FROM proxy_rate_limit WHERE client_key = ?').run(key);
    db.close();

    res.json({ success: true, message: 'Rate limit reset' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * 获取代理日志
 */
router.get('/logs', (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 100;
    const db = new ProxyDB();

    const logs = db.db.prepare(
      'SELECT * FROM proxy_logs ORDER BY timestamp DESC LIMIT ?'
    ).all(limit);

    db.close();

    res.json({
      logs,
      count: logs.length
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * 获取代理指标
 */
router.get('/metrics', (req, res) => {
  try {
    const db = new ProxyDB();

    const totalRequests = db.db.prepare('SELECT COUNT(*) as count FROM proxy_logs').get().count;
    const successfulRequests = db.db.prepare('SELECT COUNT(*) as count FROM proxy_logs WHERE status_code >= 200 AND status_code < 300').get().count;
    const cachedRequests = db.db.prepare('SELECT COUNT(*) as count FROM proxy_logs WHERE cached = 1').get().count;

    const avgResponseTime = db.db.prepare('SELECT AVG(response_time_ms) as avg FROM proxy_logs WHERE response_time_ms IS NOT NULL').get().avg || 0;

    db.close();

    res.json({
      requests: {
        total: totalRequests,
        successful: successfulRequests,
        failed: totalRequests - successfulRequests,
        successRate: totalRequests > 0 ? successfulRequests / totalRequests : 0
      },
      cache: {
        hits: cachedRequests,
        missRate: totalRequests > 0 ? (totalRequests - cachedRequests) / totalRequests : 0
      },
      performance: {
        avgResponseTime
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * 健康检查
 */
router.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: Date.now()
  });
});

export default router;
