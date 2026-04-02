// cli/src/services/proxy-metrics.mjs

/**
 * 指标收集器
 */
export class ProxyMetrics {
  constructor() {
    this.metrics = {
      // 缓存指标
      cacheHits: 0,
      cacheMisses: 0,
      cacheErrors: 0,

      // 限流指标
      rateLimitChecks: 0,
      rateLimitRejects: 0,

      // 重试指标
      retryAttempts: 0,
      retrySuccesses: 0,
      retryFailures: 0,

      // 请求指标
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,

      // 延迟指标（毫秒）
      requestLatency: [],
      upstreamLatency: [],

      // Token 指标
      tokensExtracted: 0,
      tokenExtractionErrors: 0,

      // 时间戳
      startTime: Date.now()
    };
  }

  recordCacheHit() { this.metrics.cacheHits++; }
  recordCacheMiss() { this.metrics.cacheMisses++; }
  recordCacheError() { this.metrics.cacheErrors++; }

  recordRateLimitCheck() { this.metrics.rateLimitChecks++; }
  recordRateLimitReject() { this.metrics.rateLimitRejects++; }

  recordRetryAttempt() { this.metrics.retryAttempts++; }
  recordRetrySuccess() { this.metrics.retrySuccesses++; }
  recordRetryFailure() { this.metrics.retryFailures++; }

  recordRequest() { this.metrics.totalRequests++; }
  recordSuccess() { this.metrics.successfulRequests++; }
  recordFailure() { this.metrics.failedRequests++; }
  recordLatency(ms) { this.metrics.requestLatency.push(ms); }

  recordTokenExtraction() { this.metrics.tokensExtracted++; }
  recordTokenExtractionError() { this.metrics.tokenExtractionErrors++; }

  /**
   * 获取统计信息
   */
  getStats() {
    const now = Date.now();
    const uptime = now - this.metrics.startTime;

    // 计算百分位数
    const latencies = [...this.metrics.requestLatency].sort((a, b) => a - b);
    const p50 = latencies[Math.floor(latencies.length * 0.5)] || 0;
    const p95 = latencies[Math.floor(latencies.length * 0.95)] || 0;
    const p99 = latencies[Math.floor(latencies.length * 0.99)] || 0;

    return {
      uptime,
      uptimeHuman: this.formatUptime(uptime),

      cache: {
        total: this.metrics.cacheHits + this.metrics.cacheMisses,
        hits: this.metrics.cacheHits,
        misses: this.metrics.cacheMisses,
        errors: this.metrics.cacheErrors,
        hitRate: this.metrics.cacheHits / (this.metrics.cacheHits + this.metrics.cacheMisses) || 0
      },

      rateLimit: {
        checks: this.metrics.rateLimitChecks,
        rejects: this.metrics.rateLimitRejects,
        rejectRate: this.metrics.rateLimitRejects / this.metrics.totalRequests || 0
      },

      retry: {
        attempts: this.metrics.retryAttempts,
        successes: this.metrics.retrySuccesses,
        failures: this.metrics.retryFailures,
        successRate: this.metrics.retryAttempts > 0
          ? this.metrics.retrySuccesses / this.metrics.retryAttempts
          : 0
      },

      requests: {
        total: this.metrics.totalRequests,
        successful: this.metrics.successfulRequests,
        failed: this.metrics.failedRequests,
        successRate: this.metrics.totalRequests > 0
          ? this.metrics.successfulRequests / this.metrics.totalRequests
          : 0
      },

      latency: {
        p50,
        p95,
        p99,
        avg: latencies.length > 0 ? latencies.reduce((a, b) => a + b, 0) / latencies.length : 0
      },

      tokens: {
        extracted: this.metrics.tokensExtracted,
        errors: this.metrics.tokenExtractionErrors
      }
    };
  }

  /**
   * 格式化运行时间
   */
  formatUptime(ms) {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);

    if (hours > 0) {
      return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds % 60}s`;
    } else {
      return `${seconds}s`;
    }
  }
}
