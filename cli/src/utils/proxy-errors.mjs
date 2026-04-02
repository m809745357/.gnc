// cli/src/utils/proxy-errors.mjs

/**
 * 代理服务器基础错误类
 */
export class ProxyError extends Error {
  constructor(message, code, details = {}) {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
    this.details = details;
    Error.captureStackTrace(this, this.constructor);
  }

  toJSON() {
    return {
      name: this.name,
      code: this.code,
      message: this.message,
      details: this.details
    };
  }
}

/**
 * 配置错误
 */
export class ConfigError extends ProxyError {
  constructor(message, details) {
    super(message, 'CONFIG_ERROR', details);
  }
}

/**
 * 数据库错误
 */
export class DatabaseError extends ProxyError {
  constructor(message, details) {
    super(message, 'DATABASE_ERROR', details);
  }
}

/**
 * 缓存错误
 */
export class CacheError extends ProxyError {
  constructor(message, details) {
    super(message, 'CACHE_ERROR', details);
  }
}

/**
 * 限流错误
 */
export class RateLimitError extends ProxyError {
  constructor(message, retryAfter = null) {
    super(message, 'RATE_LIMIT_ERROR', { retryAfter });
    this.retryAfter = retryAfter;
  }
}

/**
 * 重试失败错误
 */
export class RetryExhaustedError extends ProxyError {
  constructor(message, lastError, attempts) {
    super(message, 'RETRY_EXHAUSTED', { lastError, attempts });
    this.lastError = lastError;
    this.attempts = attempts;
  }
}

/**
 * 队列错误
 */
export class QueueError extends ProxyError {
  constructor(message, details) {
    super(message, 'QUEUE_ERROR', details);
  }
}

/**
 * Token 提取错误
 */
export class TokenExtractionError extends ProxyError {
  constructor(message, details) {
    super(message, 'TOKEN_EXTRACTION_ERROR', details);
  }
}

/**
 * 超时错误
 */
export class TimeoutError extends ProxyError {
  constructor(message, timeout) {
    super(message, 'TIMEOUT_ERROR', { timeout });
    this.timeout = timeout;
  }
}
