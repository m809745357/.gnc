// cli/src/services/proxy-server.mjs
import { createServer as createHttpServer } from 'http';
import { parseProxyUrl, generateCacheKey, extractSessionId } from '../utils/proxy-utils.mjs';
import { ProxyLogger } from './proxy-logger.mjs';
import { ProxyCache } from './proxy-cache.mjs';
import { SlidingWindowRateLimiter } from './proxy-rate-limit.mjs';
import { ProxyRetry } from './proxy-retry.mjs';
import { ProxyMock } from './proxy-mock.mjs';
import { ProxyQueue } from './proxy-queue.mjs';
import { ProxyMetrics } from './proxy-metrics.mjs';
import { RequestSanitizer } from '../utils/proxy-sanitizer.mjs';
import { ProxyDB } from './proxy-db.mjs';

/**
 * 代理服务器核心
 */
export class ProxyServer {
  constructor(config, configName) {
    this.config = config;
    this.configName = configName;
    this.server = null;
    this.activeRequests = 0;

    // 初始化组件
    this.db = new ProxyDB();
    this.logger = new ProxyLogger(config.logging);
    this.metrics = new ProxyMetrics();
    this.cache = new ProxyCache(this.db, config.cache);
    this.rateLimiter = new SlidingWindowRateLimiter(this.db, config.rateLimit);
    this.retry = new ProxyRetry(config.retry);
    this.mock = new ProxyMock(config.mock);
    this.queue = new ProxyQueue(this.db, { concurrency: 5 });
  }

  /**
   * 启动代理服务器
   */
  async start() {
    return new Promise((resolve, reject) => {
      try {
        this.server = createHttpServer((req, res) => this.handleRequest(req, res));

        this.server.listen(this.config.port, () => {
          this.logger.info(`Proxy server started on port ${this.config.port}`);
          resolve(true);
        });

        this.server.on('error', (error) => {
          this.logger.error(`Server error: ${error.message}`);
          reject(error);
        });

        // 启动队列工作池
        this.queue.startWorkers();

      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * 停止代理服务器
   */
  async stop() {
    return new Promise((resolve) => {
      if (!this.server) {
        return resolve();
      }

      this.server.close(() => {
        this.queue.stopWorkers();
        this.db.close();
        this.logger.info('Proxy server stopped');
        resolve();
      });
    });
  }

  /**
   * 处理 HTTP 请求
   */
  async handleRequest(req, res) {
    const requestId = this.generateRequestId();
    const startTime = Date.now();

    try {
      this.metrics.recordRequest();
      this.logger.logRequest(req, requestId);

      // Health check
      if (req.url === '/health') {
        this.sendHealthCheck(res);
        return;
      }

      // 解析 URL
      const parsedUrl = parseProxyUrl(req.url);
      if (!parsedUrl) {
        this.sendError(res, 400, 'Invalid URL format');
        return;
      }

      // 检查并发限制
      if (this.activeRequests >= 100) {
        this.sendError(res, 503, 'Service Unavailable');
        return;
      }

      this.activeRequests++;

      // 限流检查
      const rateLimitKey = `${parsedUrl.configName}:${req.socket.remoteAddress}`;
      const rateLimitResult = await this.rateLimiter.checkLimit(rateLimitKey);
      if (!rateLimitResult.allowed) {
        this.metrics.recordRateLimitReject();
        this.sendError(res, 429, 'Rate limit exceeded', { 'Retry-After': rateLimitResult.retryAfter });
        return;
      }

      // Mock 模式检查
      if (this.mock.enabled) {
        const mockResponse = await this.mock.generateResponse(req, parsedUrl.apiUrl);
        if (mockResponse) {
          this.sendJSONResponse(res, mockResponse, startTime);
          return;
        }
      }

      // 缓存检查
      const cachedResponse = await this.cache.get(req.method, parsedUrl.apiUrl, req.headers, req.body);
      if (cachedResponse) {
        this.logger.logCacheHit(requestId);
        this.sendResponse(res, cachedResponse, startTime, true);
        return;
      }

      // 转发请求（带重试）
      const response = await this.retry.execute(
        () => this.forwardRequest(req, parsedUrl.apiUrl),
        requestId,
        this.logger
      );

      // 缓存响应
      await this.cache.set(req.method, parsedUrl.apiUrl, req.headers, req.body, response);

      // 返回响应
      this.sendResponse(res, response, startTime);

      // 将 Token 提取任务加入队列
      await this.queue.enqueue({
        type: 'token_extraction',
        response: {
          response_body: response.body,
          url: parsedUrl.apiUrl
        },
        configName: parsedUrl.configName,
        workspace: parsedUrl.workspace,
        sessionId: parsedUrl.sessionId
      });

    } catch (error) {
      this.logger.logError('Request error', error, requestId);
      this.sendError(res, 502, 'Proxy Error');
      this.metrics.recordFailure();
    } finally {
      this.activeRequests--;

      const duration = Date.now() - startTime;
      this.metrics.recordLatency(duration);
    }
  }

  /**
   * 转发请求到上游 API
   */
  async forwardRequest(req, apiUrl) {
    const https = await import('https');

    return new Promise((resolve, reject) => {
      const url = new URL(apiUrl);
      const options = {
        method: req.method,
        headers: this.filterHeaders(req.headers),
        timeout: this.config.timeout || 120000
      };

      if (req.body) {
        options.headers['Content-Type'] = req.headers['content-type'] || 'application/json';
      }

      const upstreamReq = https.request(url, options, (upstreamRes) => {
        let data = [];

        upstreamRes.on('data', (chunk) => data.push(chunk));
        upstreamRes.on('end', () => {
          resolve({
            statusCode: upstreamRes.statusCode,
            headers: upstreamRes.headers,
            body: Buffer.concat(data).toString()
          });
        });
      });

      upstreamReq.on('error', reject);

      if (req.body) {
        upstreamReq.write(req.body);
      }

      upstreamReq.end();
    });
  }

  /**
   * 过滤头部
   */
  filterHeaders(headers) {
    const filtered = { ...headers };

    // 移除不应该转发的头部
    delete filtered.host;
    delete filtered['content-length'];
    delete filtered.connection;
    delete filtered['transfer-encoding'];

    return filtered;
  }

  /**
   * 发送响应
   */
  sendResponse(res, response, startTime, isCached = false) {
    const duration = Date.now() - startTime;

    res.writeHead(response.statusCode, response.headers);
    res.end(response.body);

    this.logger.logResponse(null, { statusCode: response.statusCode }, '', duration);
    if (isCached) {
      this.metrics.recordCacheHit();
    } else {
      this.metrics.recordCacheMiss();
    }
  }

  /**
   * 发送 JSON 响应
   */
  sendJSONResponse(res, data, startTime) {
    const duration = Date.now() - startTime;
    const body = JSON.stringify(data);

    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(body)
    });
    res.end(body);

    this.logger.logResponse(null, { statusCode: 200 }, '', duration);
  }

  /**
   * 发送错误响应
   */
  sendError(res, statusCode, message, headers = {}) {
    res.writeHead(statusCode, {
      'Content-Type': 'application/json',
      ...headers
    });
    res.end(JSON.stringify({ error: message }));
  }

  /**
   * 发送健康检查
   */
  sendHealthCheck(res) {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      status: 'ok',
      mode: this.config.mode,
      uptime: Date.now() - this.metrics.metrics.startTime,
      metrics: this.metrics.getStats()
    }));
  }

  /**
   * 生成请求 ID
   */
  generateRequestId() {
    return Math.random().toString(36).substring(2, 10);
  }
}
