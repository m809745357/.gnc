// cli/src/services/proxy-retry.mjs

/**
 * 请求重试服务（指数退避 + 抖动）
 */
export class ProxyRetry {
  constructor(options = {}) {
    this.maxRetries = options.maxRetries ?? 3;
    this.baseBackoffMs = options.backoffMs ?? 1000;
    this.maxBackoffMs = options.maxBackoffMs ?? 60000;
    this.retryableStatuses = new Set(options.retryableStatuses ?? [429, 500, 502, 503, 504]);
    this.metrics = {
      retryAttempts: 0,
      retrySuccesses: 0,
      retryFailures: 0
    };
  }

  /**
   * 计算退避时间（指数退避 + 抖动）
   */
  calculateBackoff(retryCount) {
    // 指数退避: base * 2^retryCount
    const exponentialBackoff = this.baseBackoffMs * Math.pow(2, retryCount);

    // 添加抖动: ±30% 随机抖动，避免重试风暴
    const jitterRange = exponentialBackoff * 0.3;
    const jitter = (Math.random() * 2 - 1) * jitterRange;

    // 限制最大退避时间
    return Math.min(exponentialBackoff + jitter, this.maxBackoffMs);
  }

  /**
   * 判断是否应该重试
   */
  shouldRetry(error, statusCode, retryCount) {
    // 超过最大重试次数
    if (retryCount >= this.maxRetries) {
      return false;
    }

    // 检查状态码
    if (statusCode && this.retryableStatuses.has(statusCode)) {
      return true;
    }

    // 检查网络错误
    if (error) {
      const retryableErrors = [
        'ECONNRESET',
        'ECONNREFUSED',
        'ETIMEDOUT',
        'ENOTFOUND',
        'EAI_AGAIN'
      ];
      return retryableErrors.includes(error.code);
    }

    return false;
  }

  /**
   * 带重试的请求执行
   */
  async execute(requestFn, requestId, logger) {
    let retryCount = 0;
    let lastError;

    while (retryCount <= this.maxRetries) {
      try {
        const response = await requestFn();

        // 成功：记录重试统计
        if (retryCount > 0) {
          this.metrics.retrySuccesses++;
          logger?.logDebug(`Retry ${retryCount} successful`, requestId);
        }

        return response;
      } catch (error) {
        lastError = error;

        // 检查是否应该重试
        if (!this.shouldRetry(error, error.statusCode, retryCount)) {
          this.metrics.retryFailures++;
          throw error;
        }

        // 计算退避时间
        const backoffMs = this.calculateBackoff(retryCount);

        // 记录重试
        this.metrics.retryAttempts++;
        logger?.logDebug(`Retry ${retryCount}/${this.maxRetries} in ${backoffMs}ms`, requestId);

        // 等待后重试
        await this.sleep(backoffMs);
        retryCount++;
      }
    }

    // 所有重试都失败
    throw lastError;
  }

  /**
   * 睡眠
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * 获取重试统计
   */
  getStats() {
    return {
      attempts: this.metrics.retryAttempts,
      successes: this.metrics.retrySuccesses,
      failures: this.metrics.retryFailures,
      successRate: this.metrics.retryAttempts > 0
        ? this.metrics.retrySuccesses / this.metrics.retryAttempts
        : 0
    };
  }
}
