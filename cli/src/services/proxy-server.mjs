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
import { ConfigStore } from './config-store.mjs';
import { PidManager } from '../utils/port-checker.mjs';

/**
 * 代理服务器核心
 */
export class ProxyServer {
  constructor(config, configName) {
    this.config = config;
    this.configName = configName;
    this.server = null;
    this.activeRequests = 0;

    // PID 管理器
    this.pidManager = new PidManager(`proxy-server-${config.port}`);

    // 初始化组件
    this.db = new ProxyDB();
    this.logger = new ProxyLogger(config.logging);
    this.metrics = new ProxyMetrics();
    this.cache = new ProxyCache(this.db, config.cache);
    this.rateLimiter = new SlidingWindowRateLimiter(this.db, config.rateLimit);
    this.retry = new ProxyRetry(config.retry);
    this.mock = new ProxyMock(config.mock);
    this.queue = new ProxyQueue(this.db, { concurrency: 5 });

    // 流式响应数据收集
    this.collectedModel = null;

    // 注册信号处理器
    this.setupSignalHandlers();
  }

  /**
   * 设置信号处理器
   */
  setupSignalHandlers() {
    const signals = ['SIGINT', 'SIGTERM', 'exit'];
    signals.forEach(signal => {
      process.on(signal, () => {
        this.logger.info(`收到 ${signal} 信号，正在关闭代理服务器...`);
        this.cleanupPidFile();
        process.exit(0);
      });
    });
  }

  /**
   * 清理 PID 文件
   */
  async cleanupPidFile() {
    try {
      await this.pidManager.removePid();
    } catch (err) {
      console.error('清理 PID 文件失败:', err.message);
    }
  }

  /**
   * 启动代理服务器
   */
  async start() {
    // 等待数据库初始化完成
    await this.db.ready();

    // 清理无效的缓存数据
    await this.cache.cleanupInvalidEntries();

    // 启动队列工作池
    this.queue.startWorkers();

    // 写入 PID 文件
    await this.pidManager.writePid(process.pid);

    return new Promise((resolve, reject) => {
      try {
        this.server = createHttpServer((req, res) => this.handleRequest(req, res));

        this.server.listen(this.config.port, () => {
          this.logger.info(`Proxy server started on port ${this.config.port}`);
          resolve(true);
        });

        this.server.on('error', (error) => {
          this.logger.error(`Server error: ${error.message}`);
          this.cleanupPidFile();
          reject(error);
        });

      } catch (error) {
        this.logger.error(`Failed to start server: ${error.message}`);
        this.cleanupPidFile();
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

      // 停止队列工作池
      this.queue.stopWorkers();

      this.server.close(async () => {
        // 删除 PID 文件
        await this.cleanupPidFile();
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

      // 重置流式数据收集
      this.collectedModel = null;

      // 调试：记录每个请求
      console.log('[Proxy] ========== New Request ==========');
      console.log('[Proxy] URL:', req.url);
      console.log('[Proxy] Method:', req.method);
      console.log('[Proxy] Headers:', JSON.stringify(req.headers, null, 2));

      // Health check
      if (req.url === '/health') {
        this.sendHealthCheck(res);
        return;
      }

      // 读取请求体
      const requestBody = await this.readRequestBody(req);

      // 将解析后的 body 挂载到 req 上，方便后续使用
      req.body = requestBody;

      // 解析 URL
      const parsedUrl = parseProxyUrl(req.url);
      if (!parsedUrl) {
        this.sendError(res, 400, 'Invalid URL format');
        return;
      }

      // 检查是否为本地 API 路径（不代理到上游）
      if (parsedUrl.localApi) {
        this.sendError(res, 404, 'Local API path - not proxied');
        console.log('[Proxy] Skipping local API path:', req.url);
        return;
      }

      console.log('[Proxy] Parsed URL:', {
        configName: parsedUrl.configName,
        apiUrl: parsedUrl.apiUrl?.substring(0, 50),
        transparent: parsedUrl.transparent,
        workspace: parsedUrl.workspace
      });

      // 验证解析后的 URL
      if (!parsedUrl.apiUrl || parsedUrl.apiUrl.includes(':///') || parsedUrl.apiUrl.length < 15) {
        this.sendError(res, 400, 'Invalid API URL format');
        this.logger.error('Parsed URL is invalid', { parsedUrl });
        return;
      }

      // 透明转发 /api/* 路径
      if (parsedUrl.transparent) {
        // 从配置中获取真实的 API 地址
        const config = await this.getConfig(parsedUrl.configName);
        if (!config) {
          this.sendError(res, 404, `Config not found: ${parsedUrl.configName}`);
          return;
        }

        // 修正 API URL
        let realApiUrl = config.env?.ANTHROPIC_BASE_URL || config.base_url;

        // 验证并清理 base URL
        if (!realApiUrl || realApiUrl === 'https://' || realApiUrl === 'http://') {
          this.sendError(res, 500, 'Invalid API base URL in config');
          this.logger.error('Config has invalid base_url', { configName: parsedUrl.configName, base_url: realApiUrl });
          return;
        }

        // 移除 base_url 末尾的斜杠
        realApiUrl = realApiUrl.replace(/\/$/, '');

        // 获取请求路径（移除开头的 /api）
        const requestPath = req.url.substring(5); // 移除 '/api'

        // 拼接完整 URL
        parsedUrl.apiUrl = realApiUrl + requestPath;

        // 验证最终 URL
        if (!parsedUrl.apiUrl || parsedUrl.apiUrl.includes(':///') || parsedUrl.apiUrl.length < 15) {
          this.sendError(res, 500, 'Failed to construct API URL');
          this.logger.error('Failed to construct API URL', { realApiUrl, requestPath, finalUrl: parsedUrl.apiUrl });
          return;
        }

        // 跳过缓存、限流等，直接转发
        const response = await this.retry.execute(
          () => this.forwardRequest(req, parsedUrl.apiUrl, res),
          requestId,
          this.logger
        );

        // 流式响应已在 forwardRequest 中处理，但仍然需要记录 Token
        // 对于非流式响应，发送响应
        if (!response.streamed) {
          this.sendResponse(res, response, startTime);
          // 非流式响应有完整 body，提取 Token
          await this.enqueueTokenExtraction(response, parsedUrl, req);
        } else {
          // 流式响应：已通过管道发送
          console.log('[Proxy] ========== After streaming ==========');
          console.log('[Proxy] response.usage:', response.usage);
          console.log('[Proxy] response.body:', response.body ? 'present (' + response.body.length + ' chars)' : 'null');
          // 如果收集到了 usage 数据，提取 Token
          if (response.usage || response.body) {
            console.log('[Proxy] Calling enqueueTokenExtraction for streaming response...');
            await this.enqueueTokenExtraction(response, parsedUrl, req);
            console.log('[Proxy] enqueueTokenExtraction completed');
          } else {
            console.log('[Proxy] Skipping enqueueTokenExtraction: no usage or body');
          }
          this.activeRequests--;
        }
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

      // 缓存检查（HEAD 请求跳过缓存）
      if (req.method !== 'HEAD') {
        const cachedResponse = await this.cache.get(req.method, parsedUrl.apiUrl, req.headers, req.body);
        if (cachedResponse) {
          this.logger.logCacheHit(requestId);
          this.sendResponse(res, cachedResponse, startTime, true);
          return;
        }
      } else {
        this.logger.debug('Skipping cache check for HEAD request');
      }

      // 转发请求（带重试）
      const response = await this.retry.execute(
        () => this.forwardRequest(req, parsedUrl.apiUrl, res),
        requestId,
        this.logger
      );

      // 流式响应不需要后续处理... 除了 Token 提取！
      if (response.streamed) {
        console.log('[Proxy] ========== Streaming response (normal path) ==========');
        console.log('[Proxy] response.usage:', response.usage);
        console.log('[Proxy] response.body:', response.body ? 'present (' + response.body.length + ' chars)' : 'null');

        // 如果收集到了 usage 数据，提取 Token
        if (response.usage || response.body) {
          console.log('[Proxy] Calling enqueueTokenExtraction for streaming response...');
          await this.enqueueTokenExtraction(response, parsedUrl, req);
          console.log('[Proxy] enqueueTokenExtraction completed');
        } else {
          console.log('[Proxy] Skipping enqueueTokenExtraction: no usage or body');
        }

        this.activeRequests--;
        return;
      }

      // 缓存响应（HEAD 请求不缓存，验证 URL 格式）
      if (req.method !== 'HEAD' && parsedUrl.apiUrl && !parsedUrl.apiUrl.includes(':///') && parsedUrl.apiUrl.length >= 15) {
        await this.cache.set(req.method, parsedUrl.apiUrl, req.headers, req.body, response);
      } else if (req.method === 'HEAD') {
        // HEAD 请求不缓存，但记录日志
        this.logger.debug('Skipping cache for HEAD request');
      } else {
        this.logger.warn('Skipping cache due to invalid URL', { apiUrl: parsedUrl.apiUrl });
      }

      // 将 Token 提取任务加入队列（在发送响应之前）
      console.log('[Proxy] About to enqueue token extraction...');
      await this.enqueueTokenExtraction(response, parsedUrl, req);
      console.log('[Proxy] Token extraction enqueued, sending response...');

      // 返回响应
      this.sendResponse(res, response, startTime);
      console.log('[Proxy] Response sent');

    } catch (error) {
      console.log('[Proxy] === Unhandled Error ===');
      console.log('[Proxy] Error message:', error.message);
      console.log('[Proxy] Error code:', error.code);
      console.log('[Proxy] Error stack:', error.stack);
      this.logger.logError('Request error', error, requestId);
      // 只在响应未发送时才发送错误
      if (!res.headersSent) {
        this.sendError(res, 502, 'Proxy Error');
      }
      this.metrics.recordFailure();
    } finally {
      this.activeRequests--;

      const duration = Date.now() - startTime;
      this.metrics.recordLatency(duration);
    }
  }

  /**
   * 获取配置
   */
  async getConfig(configName) {
    const store = new ConfigStore();
    await store._ensureReady();
    return await store.get(configName);
  }

  /**
   * 转发请求到上游 API
   * @param {Object} req - 请求对象
   * @param {string} apiUrl - 目标 API URL
   * @param {Object} res - 响应对象（用于流式转发）
   */
  async forwardRequest(req, apiUrl, res = null) {
    // 验证 URL 格式
    if (!apiUrl || typeof apiUrl !== 'string') {
      throw new Error('Invalid API URL: must be a string');
    }

    // 检查常见的 URL 格式问题
    if (apiUrl.includes(':///') || apiUrl.length < 15) {
      throw new Error(`Invalid API URL format: ${apiUrl}`);
    }

    console.log('[Proxy] === Forward Request ===');
    console.log('[Proxy] Target URL:', apiUrl);
    console.log('[Proxy] Method:', req.method);
    console.log('[Proxy] Request body length:', req.body?.length || 0);
    console.log('[Proxy] Request body preview:', req.body?.substring(0, 200) || '(no body)');

    const filteredHeaders = this.filterHeaders(req.headers);
    console.log('[Proxy] Filtered headers:', JSON.stringify(filteredHeaders, null, 2));

    const https = await import('https');

    return new Promise((resolve, reject) => {
      let url;
      try {
        url = new URL(apiUrl);
      } catch (error) {
        return reject(new Error(`Failed to parse API URL: ${apiUrl} - ${error.message}`));
      }

      const options = {
        method: req.method,
        headers: filteredHeaders,
        timeout: this.config.timeout || 120000
      };

      if (req.body) {
        options.headers['Content-Type'] = req.headers['content-type'] || 'application/json';
        // 重新设置 Content-Length，因为 filterHeaders 删除了原始值
        options.headers['Content-Length'] = Buffer.byteLength(req.body);
      }

      const upstreamReq = https.request(url, options, (upstreamRes) => {
        // 检测是否为流式响应（SSE）
        const contentType = upstreamRes.headers['content-type'] || '';
        const isStreaming = contentType.includes('text/event-stream');

        console.log('[Proxy] === Response Headers ===');
        console.log('[Proxy] Status code:', upstreamRes.statusCode);
        console.log('[Proxy] Content-Type:', contentType);
        console.log('[Proxy] Is streaming:', isStreaming);

        if (isStreaming && res) {
          // 流式转发模式
          console.log('[Proxy] Using streaming mode');

          // 转发状态码和头部
          res.writeHead(upstreamRes.statusCode, upstreamRes.headers);

          // 收集 usage 信息的缓冲区
          let usageData = null;
          let buffer = '';
          let currentEventType = null;

          // 监听数据块
          upstreamRes.on('data', (chunk) => {
            // 转发数据给客户端
            res.write(chunk);

            // 尝试收集 usage 信息
            buffer += chunk.toString();
            const lines = buffer.split('\n');
            buffer = lines.pop() || ''; // 保留不完整的行

            for (let i = 0; i < lines.length; i++) {
              const line = lines[i];

              // 解析 event: 行（智谱/GLM 格式）
              if (line.startsWith('event:')) {
                currentEventType = line.substring(6).trim();
                continue;
              }

              if (line.startsWith('data:')) {
                try {
                  const dataStr = line.substring(5).trim();
                  if (!dataStr) continue;

                  const data = JSON.parse(dataStr);

                  // 收集模型名（在 message_start 事件中）
                  if (!this.collectedModel) {
                    if (data.message?.model) {
                      this.collectedModel = data.message.model;
                      console.log('[Proxy] ✓ Found model:', this.collectedModel);
                    } else if (data.model) {
                      this.collectedModel = data.model;
                      console.log('[Proxy] ✓ Found model:', data.model);
                    }
                  }

                  // 提取 usage - 智谱/GLM 格式：
                  // message_start: 包含初始 usage (input_tokens)
                  // message_delta: 包含最终 usage (output_tokens, total_tokens)
                  // message_stop: 无 usage 数据
                  if (data.message?.usage && (currentEventType === 'message_start' || data.type === 'message_start')) {
                    usageData = { ...data.message.usage };
                    console.log('[Proxy] ✓ Found usage (message_start):', usageData);
                  }
                  else if (data.usage && (currentEventType === 'message_delta' || data.type === 'message_delta')) {
                    // message_delta 包含最终完整 usage，覆盖之前的
                    usageData = { ...data.usage };
                    console.log('[Proxy] ✓ Found usage (message_delta):', usageData);
                  }
                  else if (data.usage && !usageData) {
                    // 其他位置的 usage 作为后备
                    usageData = { ...data.usage };
                    console.log('[Proxy] ✓ Found usage (fallback):', usageData);
                  }
                } catch (e) {
                  // 忽略解析错误，但保留日志
                  console.log('[Proxy] Failed to parse SSE data:', line.substring(0, 100));
                }
              }
            }
          });

          upstreamRes.on('end', () => {
            // 结束响应
            res.end();
            console.log('[Proxy] ========== Streaming completed ==========');
            console.log('[Proxy] Usage data collected:', usageData);
            console.log('[Proxy] Model collected:', this.collectedModel);

            // 构造包含 usage 的响应体（用于 Token 提取）
            let syntheticBody = null;
            if (usageData || this.collectedModel) {
              syntheticBody = JSON.stringify({
                usage: usageData,
                model: this.collectedModel || 'streaming',
                type: 'message_stop'
              });
              console.log('[Proxy] Synthetic body created, length:', syntheticBody.length);
            } else {
              console.log('[Proxy] No usage data found, body will be null');
            }

            const result = {
              statusCode: upstreamRes.statusCode,
              headers: upstreamRes.headers,
              body: syntheticBody,
              streamed: true,
              usage: usageData
            };
            console.log('[Proxy] Resolving with streamed=true, usage=', !!usageData, ', model=', this.collectedModel);
            resolve(result);
          });

          upstreamRes.on('error', (error) => {
            console.error('[Proxy] Streaming error:', error.message);
            // 确保响应结束
            if (!res.writableEnded) {
              res.end();
            }
            reject(error);
          });
        } else {
          // 非流式模式：收集完整响应体
          console.log('[Proxy] Using buffered mode');
          let data = [];

          upstreamRes.on('data', (chunk) => data.push(chunk));
          upstreamRes.on('end', () => {
            const body = Buffer.concat(data).toString();

            console.log('[Proxy] === Response Received ===');
            console.log('[Proxy] Response body length:', body.length);
            console.log('[Proxy] Response body preview:', body.substring(0, 500));

            resolve({
              statusCode: upstreamRes.statusCode,
              headers: upstreamRes.headers,
              body: body,
              streamed: false
            });
          });
        }
      });

      upstreamReq.on('error', (error) => {
        console.log('[Proxy] === Request Error ===');
        console.log('[Proxy] Error:', error.message);
        console.log('[Proxy] Error code:', error.code);
        reject(error);
      });

      if (req.body) {
        upstreamReq.write(req.body);
      }

      upstreamReq.end();
    });
  }

  /**
   * 过滤头部（完全透传 - 仅移除会导致请求失败的头部）
   */
  filterHeaders(headers) {
    // 完全透传：直接返回原始头部的副本
    // 注意：只移除会导致底层HTTPS请求失败的头部
    const filtered = { ...headers };

    // 这些头部由node的https模块自动管理，必须移除
    delete filtered.host;
    delete filtered['content-length'];

    return filtered;
  }

  /**
   * 发送响应
   */
  sendResponse(res, response, startTime, isCached = false) {
    const duration = Date.now() - startTime;

    // 验证响应对象
    if (!response || typeof response !== 'object') {
      this.logger.error('Invalid response object in sendResponse');
      this.sendError(res, 500, 'Internal Server Error');
      return;
    }

    const statusCode = response.statusCode || 200;
    const headers = response.headers || {};
    const body = response.body || '';

    res.writeHead(statusCode, headers);
    res.end(body);

    this.logger.logResponse(null, { statusCode }, '', duration);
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
   * 读取请求体
   */
  async readRequestBody(req) {
    return new Promise((resolve, reject) => {
      let data = [];

      req.on('data', (chunk) => {
        data.push(chunk);
      });

      req.on('end', () => {
        const body = Buffer.concat(data).toString();
        resolve(body);
      });

      req.on('error', (error) => {
        reject(error);
      });
    });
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

  /**
   * 将 Token 提取任务加入队列
   */
  async enqueueTokenExtraction(response, parsedUrl, req) {
    try {
      // 从请求头获取 session_id
      const sessionId = req?.headers?.['x-claude-code-session-id'] || parsedUrl.sessionId || null;

      // 解析实际的 model_name
      let modelName = 'unknown';
      try {
        if (response.usage && response.usage.model) {
          modelName = response.usage.model;
        } else if (response.body) {
          const parsed = JSON.parse(response.body);
          if (parsed.model) {
            modelName = parsed.model;
          } else if (parsed.usage && parsed.usage.model) {
            modelName = parsed.usage.model;
          }
        }
      } catch (e) {
        // 保持为 'unknown'
      }

      // 获取正确的 workspace_id
      const workspace = parsedUrl.workspace || 'default';

      const taskData = {
        type: 'token_extraction',
        response: {
          response_body: response.body,
          url: parsedUrl.apiUrl,
          model_name: modelName  // 传递实际的模型名
        },
        configName: parsedUrl.configName,
        workspace: workspace,
        sessionId: sessionId
      };

      const debugMsg = `[Proxy] Enqueueing token extraction: config=${parsedUrl.configName}, workspace=${workspace}, model=${modelName}, session=${sessionId?.substring(0, 8)}...`;
      console.log(debugMsg);

      await this.queue.enqueue(taskData);

      const successMsg = `[Proxy] ✓ Token extraction task enqueued`;
      console.log(successMsg);
    } catch (queueError) {
      // 队列入队失败不影响响应，只记录错误
      const errMsg = `[Proxy] Token extraction enqueue error: ${queueError.message}`;
      console.error(errMsg);
    }
  }
}
