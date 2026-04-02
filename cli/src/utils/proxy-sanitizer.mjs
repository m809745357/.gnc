// cli/src/utils/proxy-sanitizer.mjs

/**
 * 敏感信息过滤器
 */
export class RequestSanitizer {
  static SENSITIVE_HEADERS = [
    'authorization',
    'x-api-key',
    'x-amz-security-token',
    'cookie',
    'x-session-token'
  ];

  /**
   * 过滤敏感头部
   */
  static sanitizeHeaders(headers) {
    const sanitized = { ...headers };
    for (const key of this.SENSITIVE_HEADERS) {
      if (sanitized[key]) {
        sanitized[key] = '***REDACTED***';
      }
    }
    return sanitized;
  }

  /**
   * 为日志清理请求对象
   */
  static sanitizeForLogging(req) {
    return {
      method: req.method,
      url: this.sanitizeUrl(req.url),
      headers: this.sanitizeHeaders(req.headers),
      hasBody: !!req.body
    };
  }

  /**
   * 清理 URL 中的敏感信息
   */
  static sanitizeUrl(url) {
    // 移除 URL 中的 API key 参数
    return url.replace(/[?&](api[_-]?key|token|password)=[^&]*/gi, '');
  }
}
