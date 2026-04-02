# GNC 代理服务器设计文档

> **版本:** 1.2
> **日期:** 2026-04-02
> **状态:** 设计阶段（最终修订）

---

## 1. 概述

### 1.1 目标

将现有的 PowerShell 代理服务器迁移到 Node.js，完整集成到 GNC CLI 中，实现跨平台支持、功能增强和灵活部署。

### 1.2 核心功能

- **HTTP 代理服务器**: 转发 Claude API 请求
- **Token 追踪**: 从响应中提取并记录 Token 使用情况
- **请求缓存**: SQLite 持久化缓存，减少重复请求
- **滑动窗口限流**: 精确控制 API 请求速率
- **自动重试**: 失败请求智能重试
- **Mock 模式**: 返回模拟数据用于测试
- **请求日志**: 详细记录所有请求/响应
- **混合部署**: 支持内嵌和独立两种模式

### 1.3 技术栈

- **运行时**: Node.js 18+ (ES Modules)
- **HTTP**: 原生 `http` / `https` 模块
- **数据库**: better-sqlite3 (同步 API，高性能 SQLite)
- **队列**: 内存队列 + Worker Pool + 持久化
- **CLI**: Commander.js
- **日志**: Chalk + 自定义 Logger
- **验证**: Zod (配置验证)

---

## 2. 架构设计

### 2.1 整体架构

```
┌─────────────────────────────────────────────────────────────────┐
│                         GNC Proxy Server                         │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  ┌─────────────────────────────────────────────────────────────┐│
│  │              代理服务器核心 (Node.js)                         ││
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      ││
│  │  │   HTTP 代理   │  │   中间件层   │  │   路由层     │      ││
│  │  └──────────────┘  └──────────────┘  └──────────────┘      ││
│  └─────────────────────────────────────────────────────────────┘│
│                                                                   │
│  ┌─────────────────────────────────────────────────────────────┐│
│  │              异步处理队列 (Worker Pool)                      ││
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      ││
│  │  │ Token 提取   │  │ 缓存写入     │  │ 统计记录     │      ││
│  │  └──────────────┘  └──────────────┘  └──────────────┘      ││
│  └─────────────────────────────────────────────────────────────┘│
│                                                                   │
│  ┌─────────────────────────────────────────────────────────────┐│
│  │              高级功能模块                                     ││
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      ││
│  │  │ 滑动窗口限流 │  │ 请求重试     │  │ Mock 模式    │      ││
│  │  └──────────────┘  └──────────────┘  └──────────────┘      ││
│  └─────────────────────────────────────────────────────────────┘│
│                                                                   │
│  ┌─────────────────────────────────────────────────────────────┐│
│  │              持久化存储 (SQLite)                             ││
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      ││
│  │  │ 请求缓存     │  │ 限流状态     │  │ 请求日志     │      ││
│  │  └──────────────┘  └──────────────┘  └──────────────┘      ││
│  └─────────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────────┘
```

### 2.2 模块依赖关系

```
ProxyServer (核心)
    ├── ProxyCache (缓存)
    ├── ProxyRateLimiter (限流)
    ├── ProxyRetry (重试)
    ├── ProxyMock (Mock)
    └── ProxyQueue (队列)
            ├── TokenExtractor (Token 提取)
            ├── StatsRecorder (统计记录)
            └── CacheWriter (缓存写入)
```

---

## 3. 目录结构

```
~/.gnc/
├── cli/
│   ├── src/
│   │   ├── commands/
│   │   │   └── proxy.mjs              # 代理 CLI 命令
│   │   ├── services/
│   │   │   ├── proxy-server.mjs       # 代理服务器核心
│   │   │   ├── proxy-cache.mjs        # 缓存服务
│   │   │   ├── proxy-rate-limit.mjs   # 限流服务
│   │   │   ├── proxy-retry.mjs        # 重试服务
│   │   │   ├── proxy-queue.mjs        # 异步队列
│   │   │   ├── proxy-mock.mjs         # Mock 服务
│   │   │   ├── token-extractor.mjs    # Token 提取器
│   │   │   └── proxy-logger.mjs       # 代理日志
│   │   ├── middleware/
│   │   │   └── proxy-middleware.mjs   # Express 中间件
│   │   └── utils/
│   │       └── proxy-utils.mjs        # 代理工具函数
│   └── package.json
│
├── web/server/src/
│   ├── routes/
│   │   └── proxy-api.mjs              # 代理管理 API
│   └── db/
│       └── proxy-schema.sql           # 代理数据库表
│
└── configs/
    └── *.json                         # 扩展 proxy 配置字段
```

---

## 4. 配置设计

### 4.1 配置文件格式

扩展现有的 Claude Code 配置文件，添加 `proxy` 字段：

```json
{
  "$schema": "https://json.schemastore.org/claude-code-settings.json",
  "model": "claude-sonnet-4-20250514",
  "proxy": {
    // 基础配置
    "enabled": true,
    "port": 3000,
    "mode": "standalone",
    
    // 缓存配置
    "cache": {
      "enabled": true,
      "ttl": 3600,
      "maxSize": 1000
    },
    
    // 限流配置
    "rateLimit": {
      "enabled": true,
      "requestsPerMinute": 60,
      "burst": 10
    },
    
    // 重试配置
    "retry": {
      "enabled": true,
      "maxRetries": 3,
      "backoffMs": 1000,
      "retryableStatuses": [429, 500, 502, 503, 504]
    },
    
    // Mock 模式
    "mock": {
      "enabled": false,
      "latencyMs": 500
    },
    
    // 日志配置
    "logging": {
      "enabled": true,
      "level": "info",
      "includeBody": true
    }
  }
}
```

### 4.2 配置项说明

| 字段 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `enabled` | boolean | true | 是否启用代理 |
| `port` | number | 3000 | 代理服务器端口 |
| `mode` | string | "standalone" | 运行模式: "embedded" \| "standalone" |
| `cache.enabled` | boolean | true | 是否启用缓存 |
| `cache.ttl` | number | 3600 | 缓存过期时间（秒） |
| `cache.maxSize` | number | 1000 | 最大缓存条目数 |
| `rateLimit.enabled` | boolean | true | 是否启用限流 |
| `rateLimit.requestsPerMinute` | number | 60 | 每分钟请求限制 |
| `rateLimit.burst` | number | 10 | 突发请求容量 |
| `retry.enabled` | boolean | true | 是否启用重试 |
| `retry.maxRetries` | number | 3 | 最大重试次数 |
| `retry.backoffMs` | number | 1000 | 重试退避时间（毫秒） |
| `retry.retryableStatuses` | array | [...] | 可重试的 HTTP 状态码 |
| `mock.enabled` | boolean | false | 是否启用 Mock 模式 |
| `mock.latencyMs` | number | 500 | Mock 响应延迟 |
| `logging.enabled` | boolean | true | 是否记录日志 |
| `logging.level` | string | "info" | 日志级别 |
| `logging.includeBody` | boolean | true | 是否记录请求/响应体 |

---

## 5. 核心组件设计

### 5.1 ProxyServer (代理服务器核心)

**文件:** `cli/src/services/proxy-server.mjs`

```javascript
export class ProxyServer {
  constructor(options) {
    this.port = options.port;
    this.config = options.config;
    this.server = null;
    this.cache = new ProxyCache(options.config.cache);
    this.rateLimiter = new SlidingWindowRateLimiter(options.config.rateLimit);
    this.retry = new ProxyRetry(options.config.retry);
    this.mock = new ProxyMock(options.config.mock);
    this.queue = new ProxyQueue();
    this.logger = new ProxyLogger(options.config.logging);
  }

  // 启动代理服务器
  async start() {
    // 创建 HTTP 服务器
    // 绑定事件处理器
    // 启动异步队列
  }

  // 停止代理服务器
  async stop() {
    // 停止接受新连接
    // 等待现有请求完成
    // 停止异步队列
    // 清理资源
  }

  // 处理 HTTP 请求
  async handleRequest(req, res) {
    // 1. 检查限流
    // 2. 检查缓存
    // 3. Mock 模式检查
    // 4. 转发请求（带重试）
    // 5. 缓存响应
    // 6. 将 Token 提取任务加入队列
  }

  // 转发请求到上游 API
  async forwardRequest(req) {
    // 构建上游请求
    // 发送请求
    // 处理响应
  }
}
```

### 5.2 ProxyQueue (异步队列 + 持久化)

**文件:** `cli/src/services/proxy-queue.mjs`

```javascript
export class ProxyQueue {
  constructor(options = {}) {
    this.queue = [];
    this.concurrency = options.concurrency || 5;
    this.workers = [];
    this.running = false;
    this.db = new ProxyQueueDB(); // 持久化存储
  }

  // 添加任务到队列（带持久化）
  async enqueue(task) {
    // 1. 先写入持久化存储
    const taskId = await this.db.enqueueTask({
      ...task,
      status: 'pending',
      created_at: Date.now()
    });
    
    // 2. 再加入内存队列
    return new Promise((resolve, reject) => {
      this.queue.push({ taskId, task, resolve, reject });
      this.processQueue();
    });
  }

  // 启动工作池
  async startWorkers() {
    // 启动时恢复未完成的任务
    await this.recoverPendingTasks();
    
    for (let i = 0; i < this.concurrency; i++) {
      this.workers.push(this.spawnWorker(i));
    }
  }

  // 恢复未完成的任务
  async recoverPendingTasks() {
    const pendingTasks = await this.db.getPendingTasks();
    for (const task of pendingTasks) {
      this.queue.push(task);
    }
  }

  // 停止工作池
  async stopWorkers() {
    this.running = false;
    // 等待所有 worker 完成
    await Promise.all(this.workers.map(w => w.done));
  }
}
```

### 5.3 SlidingWindowRateLimiter (滑动窗口限流 + 原子性)

**文件:** `cli/src/services/proxy-rate-limit.mjs`

```javascript
export class SlidingWindowRateLimiter {
  constructor(options) {
    this.requestsPerMinute = options.requestsPerMinute;
    this.burst = options.burst;
    this.db = new ProxyRateLimitDB();
  }

  // 检查是否允许请求（原子操作）
  async checkLimit(key) {
    return await this.db.transaction(async () => {
      const now = Date.now();
      const windowStart = now - 60000; // 1分钟窗口
      
      // 1. 清理过期记录
      await this.db.cleanExpired(key, windowStart);
      
      // 2. 获取当前窗口计数
      const count = await this.db.getCount(key);
      
      // 3. 检查是否超限
      if (count >= this.requestsPerMinute) {
        const oldestRecord = await this.db.getOldestRecord(key);
        const retryAfter = oldestRecord ? Math.ceil((oldestRecord.timestamp + 60000 - now) / 1000) : 60;
        return { allowed: false, retryAfter };
      }
      
      // 4. 原子性递增
      await this.db.increment(key, now);
      
      return { allowed: true };
    });
  }
}
```

### 5.4 ProxyCache (缓存服务 + 智能键生成)

**文件:** `cli/src/services/proxy-cache.mjs`

```javascript
import crypto from 'crypto';

export class ProxyCache {
  constructor(options) {
    this.enabled = options.enabled;
    this.ttl = options.ttl;
    this.maxSize = options.maxSize;
    this.db = new ProxyCacheDB();
  }

  // 生成缓存键（排除敏感头部）
  generateKey(method, url, headers, body) {
    // 只包含影响响应的头部
    const relevantHeaders = {};
    const cacheableHeaders = ['content-type', 'anthropic-version', 'x-api-version'];
    
    for (const key of cacheableHeaders) {
      if (headers[key]) {
        relevantHeaders[key] = headers[key];
      }
    }
    
    // 排除敏感头部
    const { authorization, 'x-api-key': _, ...safeHeaders } = headers;
    
    // 对 body 进行哈希（避免大 body 性能问题）
    const bodyHash = body ? crypto.createHash('sha256').update(body).digest('hex') : '';
    
    // 生成最终缓存键
    return crypto.createHash('sha256')
      .update(method)
      .update(url)
      .update(JSON.stringify(relevantHeaders))
      .update(bodyHash)
      .digest('hex');
  }

  // 获取缓存
  async get(key) {
    const row = await this.db.get(key);
    if (!row) return null;
    
    // 检查是否过期
    if (row.expires_at < Date.now()) {
      await this.db.delete(key);
      return null;
    }
    
    // 更新命中计数
    await this.db.incrementHitCount(key);
    
    return {
      statusCode: row.status_code,
      headers: JSON.parse(row.headers),
      body: row.response_body
    };
  }

  // 设置缓存
  async set(key, response) {
    // 检查大小限制
    const size = response.body.length;
    if (size > this.maxResponseSize) {
      return; // 不缓存过大的响应
    }
    
    // 检查缓存数量限制
    const count = await this.db.count();
    if (count >= this.maxSize) {
      await this.evictOldest();
    }
    
    // 写入缓存
    await this.db.set({
      cache_key: key,
      response_body: response.body,
      headers: JSON.stringify(response.headers),
      status_code: response.statusCode,
      expires_at: Date.now() + (this.ttl * 1000)
    });
  }

  // 淘汰最旧的缓存
  async evictOldest() {
    await this.db.deleteOldest();
  }
}
```

### 5.5 TokenExtractor (Token 提取器)

**文件:** `cli/src/services/token-extractor.mjs`

```javascript
export class TokenExtractor {
  // 提取规则（支持多种 API 格式）
  static rules = [
    // Anthropic Claude API
    {
      name: 'Anthropic',
      match: (data) => { /* ... */ },
      extract: (data) => { /* ... */ }
    },
    // OpenAI API
    {
      name: 'OpenAI',
      match: (data) => { /* ... */ },
      extract: (data) => { /* ... */ }
    },
    // 通用规则
    {
      name: 'Generic',
      match: () => true,
      extract: (data) => { /* ... */ }
    }
  ];

  // 提取 Token 使用情况
  static extract(response) {
    for (const rule of this.rules) {
      if (rule.match(response)) {
        return rule.extract(response);
      }
    }
    return null;
  }
}
```

### 5.6 ProxyRetry (重试服务 + 指数退避)

**文件:** `cli/src/services/proxy-retry.mjs`

```javascript
export class ProxyRetry {
  constructor(options) {
    this.maxRetries = options.maxRetries;
    this.baseBackoffMs = options.backoffMs;
    this.maxBackoffMs = options.maxBackoffMs;
    this.retryableStatuses = new Set(options.retryableStatuses);
    this.retryCount = new Map(); // 跟踪每个请求的重试次数
  }

  // 计算退避时间（指数退避 + 抖动）
  calculateBackoff(retryCount) {
    // 指数退避: base * 2^retryCount
    const exponentialBackoff = this.baseBackoffMs * Math.pow(2, retryCount);
    
    // 添加抖动: ±30% 随机抖动，避免重试风暴
    const jitterRange = exponentialBackoff * 0.3;
    const jitter = (Math.random() * 2 - 1) * jitterRange;
    
    // 限制最大退避时间
    return Math.min(exponentialBackoff + jitter, this.maxBackoffMs);
  }

  // 判断是否应该重试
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

  // 带重试的请求执行
  async execute(requestFn, requestId) {
    let retryCount = 0;
    let lastError;

    while (retryCount <= this.maxRetries) {
      try {
        const response = await requestFn();
        
        // 成功：记录重试统计
        if (retryCount > 0) {
          this.metrics.recordRetrySuccess(retryCount);
        }
        
        return response;
      } catch (error) {
        lastError = error;
        
        // 检查是否应该重试
        if (!this.shouldRetry(error, error.statusCode, retryCount)) {
          throw error;
        }

        // 计算退避时间
        const backoffMs = this.calculateBackoff(retryCount);
        
        // 记录重试
        this.metrics.recordRetryAttempt();
        console.log(`[Retry] Request ${requestId} failed, retrying in ${backoffMs}ms (attempt ${retryCount + 1}/${this.maxRetries})`);

        // 等待后重试
        await this.sleep(backoffMs);
        retryCount++;
      }
    }

    // 所有重试都失败
    throw lastError;
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
```

### 5.7 ProxyMock (Mock 模式)

**文件:** `cli/src/services/proxy-mock.mjs`

```javascript
export class ProxyMock {
  constructor(options) {
    this.enabled = options.enabled;
    this.latencyMs = options.latencyMs;
    
    // Mock 数据模板
    this.mockResponses = {
      // Anthropic Claude API
      anthropic: {
        '/v1/messages': (req) => ({
          id: `msg_mock_${Date.now()}`,
          type: 'message',
          role: 'assistant',
          content: [
            {
              type: 'text',
              text: 'This is a mock response from GNC Proxy Server. Mock mode is enabled.'
            }
          ],
          model: req.model || 'claude-3-mock',
          stop_reason: 'end_turn',
          usage: {
            input_tokens: 10,
            output_tokens: 25
          }
        }),
        '/v1/messages/batches': (req) => ({
          results: Array(req.requests?.length || 1).fill({
            custom_id: `batch_mock_${Date.now()}`,
            result: {
              type: 'success',
              message: {
                id: `msg_mock_${Date.now()}`,
                type: 'message',
                role: 'assistant',
                content: [{ type: 'text', text: 'Mock batch response' }],
                model: 'claude-3-mock',
                stop_reason: 'end_turn',
                usage: { input_tokens: 10, output_tokens: 20 }
              }
            }
          })
        })
      },
      
      // OpenAI API
      openai: {
        '/v1/chat/completions': (req) => ({
          id: `chatcmpl-mock-${Date.now()}`,
          object: 'chat.completion',
          created: Math.floor(Date.now() / 1000),
          model: req.model || 'gpt-3.5-turbo-mock',
          choices: [{
            index: 0,
            message: {
              role: 'assistant',
              content: 'This is a mock response from GNC Proxy Server.'
            },
            finish_reason: 'stop'
          }],
          usage: {
            prompt_tokens: 10,
            completion_tokens: 20,
            total_tokens: 30
          }
        })
      }
    };
  }

  // 生成 Mock 响应
  async generateResponse(req, apiUrl) {
    if (!this.enabled) {
      return null;
    }

    // 模拟延迟
    await this.sleep(this.latencyMs);

    // 根据 URL 匹配 Mock 响应
    const path = new URL(apiUrl).pathname;
    
    // Anthropic API
    if (path.includes('/v1/messages')) {
      return this.mockResponses.anthropic['/v1/messages'](req.body);
    }
    
    // OpenAI API
    if (path.includes('/v1/chat/completions')) {
      return this.mockResponses.openai['/v1/chat/completions'](req.body);
    }

    // 默认 Mock 响应
    return {
      id: `mock_${Date.now()}`,
      object: 'mock.response',
      created: Math.floor(Date.now() / 1000),
      model: 'mock-model',
      choices: [{
        index: 0,
        message: { role: 'assistant', content: 'Mock response' },
        finish_reason: 'stop'
      }],
      usage: { prompt_tokens: 5, completion_tokens: 10, total_tokens: 15 }
    };
  }

  // 生成错误响应（用于测试错误处理）
  async generateErrorResponse(errorType) {
    const errors = {
      'rate_limit': {
        error: {
          type: 'rate_limit_error',
          message: 'Rate limit exceeded (mock)'
        }
      },
      'invalid_request': {
        error: {
          type: 'invalid_request_error',
          message: 'Invalid request (mock)'
        }
      },
      'server_error': {
        error: {
          type: 'internal_server_error',
          message: 'Internal server error (mock)'
        }
      }
    };

    return errors[errorType] || errors['server_error'];
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
```

---

## 6. CLI 命令设计

### 6.1 命令列表

```bash
# 启动代理服务器
gnc proxy start [--config <name>] [--port <port>]

# 停止代理服务器
gnc proxy stop [--config <name>]

# 重启代理服务器
gnc proxy restart [--config <name>]

# 查看代理状态
gnc proxy status [--config <name>]

# 缓存管理
gnc proxy cache clear [--config <name>]
gnc proxy cache stats [--config <name>]

# 限流管理
gnc proxy rate-limit status [--config <name>]
gnc proxy rate-limit reset [--config <name>] <key>

# Mock 模式
gnc proxy mock enable [--config <name>]
gnc proxy mock disable [--config <name>]

# 日志查看
gnc proxy logs [--config <name>] [--tail] [--lines <n>]

# 配置测试
gnc proxy test [--config <name>] <url>
```

### 6.2 命令实现

**文件:** `cli/src/commands/proxy.mjs`

```javascript
export class ProxyCommands {
  async start(options) { /* 启动代理 */ }
  async stop(options) { /* 停止代理 */ }
  async restart(options) { /* 重启代理 */ }
  async status(options) { /* 查看状态 */ }
  
  // 缓存命令
  async cacheClear(options) { /* 清除缓存 */ }
  async cacheStats(options) { /* 缓存统计 */ }
  
  // 限流命令
  async rateLimitStatus(options) { /* 限流状态 */ }
  async rateLimitReset(options) { /* 重置限流 */ }
  
  // Mock 命令
  async mockEnable(options) { /* 启用 Mock */ }
  async mockDisable(options) { /* 禁用 Mock */ }
  
  // 日志命令
  async logs(options) { /* 查看日志 */ }
  
  // 测试命令
  async test(options) { /* 测试代理 */ }
}
```

---

## 7. 数据库设计

### 7.1 表结构

**文件:** `web/server/src/db/proxy-schema.sql`

```sql
-- 请求缓存表
CREATE TABLE IF NOT EXISTS proxy_cache (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cache_key TEXT UNIQUE NOT NULL,
  method TEXT NOT NULL,
  url TEXT NOT NULL,
  response_body TEXT NOT NULL,
  headers TEXT NOT NULL,
  status_code INTEGER NOT NULL,
  content_type TEXT,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  hit_count INTEGER DEFAULT 0
);

CREATE INDEX idx_proxy_cache_key ON proxy_cache(cache_key);
CREATE INDEX idx_proxy_cache_expires ON proxy_cache(expires_at);

-- 限流状态表
CREATE TABLE IF NOT EXISTS proxy_rate_limit (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  client_key TEXT NOT NULL,
  window_start INTEGER NOT NULL,
  request_count INTEGER NOT NULL,
  UNIQUE(client_key, window_start)
);

CREATE INDEX idx_proxy_rate_limit_key ON proxy_rate_limit(client_key);

-- 队列任务表（持久化）
CREATE TABLE IF NOT EXISTS proxy_queue_tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  task_type TEXT NOT NULL,
  payload TEXT NOT NULL,
  status TEXT DEFAULT 'pending',
  created_at INTEGER NOT NULL,
  started_at INTEGER,
  completed_at INTEGER,
  error_message TEXT,
  retry_count INTEGER DEFAULT 0
);

CREATE INDEX idx_proxy_queue_status ON proxy_queue_tasks(status);
CREATE INDEX idx_proxy_queue_created ON proxy_queue_tasks(created_at);

-- 请求日志表
CREATE TABLE IF NOT EXISTS proxy_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  timestamp INTEGER NOT NULL,
  session_id TEXT,
  method TEXT NOT NULL,
  url TEXT NOT NULL,
  status_code INTEGER,
  response_time_ms INTEGER,
  cached BOOLEAN DEFAULT 0,
  retry_count INTEGER DEFAULT 0,
  error TEXT,
  request_size INTEGER,
  response_size INTEGER
);

CREATE INDEX idx_proxy_logs_timestamp ON proxy_logs(timestamp);
CREATE INDEX idx_proxy_logs_session ON proxy_logs(session_id);
CREATE INDEX idx_proxy_logs_status_code ON proxy_logs(status_code);
CREATE INDEX idx_proxy_logs_cached ON proxy_logs(cached);
CREATE INDEX idx_proxy_logs_error ON proxy_logs(error) WHERE error IS NOT NULL;
```

### 7.2 数据库恢复机制

**WAL 检查点:**

```javascript
// db/proxy-db.mjs
export class ProxyDB {
  constructor(dbPath) {
    this.db = new Database(dbPath);
    this.configurePerformance();
    this.setupRecovery();
  }

  // 配置性能优化
  configurePerformance() {
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('synchronous = NORMAL');
    this.db.pragma('cache_size = -64000');
    this.db.pragma('temp_store = MEMORY');
    this.db.pragma('mmap_size = 30000000000');
    this.db.pragma('page_size = 4096');
  }

  // 设置恢复机制
  setupRecovery() {
    // 启动时执行 WAL 检查点
    try {
      this.db.pragma('wal_checkpoint(TRUNCATE)');
    } catch (error) {
      console.warn('[DB] WAL checkpoint failed, attempting recovery:', error.message);
      
      // 如果 WAL 文件损坏，尝试恢复
      try {
        this.db.exec('VACUUM'); // 重建数据库
        console.log('[DB] Database recovered successfully');
      } catch (recoveryError) {
        console.error('[DB] Database recovery failed:', recoveryError.message);
        throw new Error('Failed to recover database');
      }
    }

    // 定期执行检查点（在运行时）
    this.startCheckpointInterval();
  }

  // 定期检查点
  startCheckpointInterval() {
    const CHECKPOINT_INTERVAL = 5 * 60 * 1000; // 5分钟

    setInterval(() => {
      try {
        this.db.pragma('wal_checkpoint(PASSIVE)');
      } catch (error) {
        console.warn('[DB] Periodic checkpoint failed:', error.message);
      }
    }, CHECKPOINT_INTERVAL);
  }
}
```

### 7.3 数据库管理

```javascript
// db/proxy-db.mjs
export class ProxyDB {
  // 初始化数据库表
  async initialize() {
    // 读取并执行 proxy-schema.sql
  }

  // 缓存操作
  async cacheGet(key) { /* ... */ }
  async cacheSet(key, value, ttl) { /* ... */ }
  async cacheDelete(key) { /* ... */ }

  // 限流操作
  async rateLimitGet(key, windowStart) { /* ... */ }
  async rateLimitIncrement(key, windowStart) { /* ... */ }
  async rateLimitClean(before) { /* ... */ }

  // 日志操作
  async logRequest(entry) { /* ... */ }
  async getLogs(options) { /* ... */ }
}
```

---

## 8. Express 中间件设计

### 8.1 中间件实现

**文件:** `cli/src/middleware/proxy-middleware.mjs`

```javascript
export function createProxyMiddleware(options) {
  const proxyServer = new ProxyServer(options);

  return async function proxyMiddleware(req, res, next) {
    // 检查是否应该代理
    if (!shouldProxy(req)) {
      return next();
    }

    try {
      await proxyServer.handleRequest(req, res);
    } catch (error) {
      next(error);
    }
  };
}

// 使用示例
import { createProxyMiddleware } from './middleware/proxy-middleware.mjs';
app.use('/api', createProxyMiddleware({ config }));
```

---

## 9. 请求处理流程

### 9.1 完整流程

```
1. 接收请求
   ↓
2. 解析 URL（提取配置名、工作区、真实 API 地址）
   ↓
3. 限流检查（SlidingWindowRateLimiter）
   ↓
4a. 限流通过 → 继续
4b. 限流失败 → 返回 429
   ↓
5. 缓存检查（ProxyCache）
   ↓
6a. 缓存命中 → 返回缓存响应
6b. 缓存未命中 → 继续
   ↓
7. Mock 模式检查（ProxyMock）
   ↓
8a. Mock 启用 → 返回模拟响应
8b. Mock 禁用 → 继续
   ↓
9. 转发请求到上游 API（ProxyRetry）
   ↓
10. 接收响应
   ↓
11. 写入缓存
   ↓
12. 将 Token 提取任务加入队列
   ↓
13. 返回响应给客户端
```

### 9.2 URL 编码格式

```
格式: /{config_name}/{base64_workspace}/base64/{api_url}

示例:
/config-name/aHR0cHM6Ly9hcGkuYW50aHJvcGljLmNvbQ/base64/v1/messages

解析后:
- config_name: config-name
- workspace: https://api.anthropic.com
- api_url: /v1/messages
```

---

## 10. 错误处理

### 10.1 错误类型

```javascript
// errors/proxy-errors.mjs
export class ProxyError extends Error {
  constructor(code, message, details) {
    super(message);
    this.code = code;
    this.details = details;
  }
}

export class RateLimitExceededError extends ProxyError {
  constructor(retryAfter) {
    super('RATE_LIMIT_EXCEEDED', 'Rate limit exceeded', { retryAfter });
  }
}

export class UpstreamTimeoutError extends ProxyError {
  constructor(timeout) {
    super('UPSTREAM_TIMEOUT', `Upstream request timeout after ${timeout}ms`, { timeout });
  }
}

export class UpstreamError extends ProxyError {
  constructor(statusCode, message) {
    super('UPSTREAM_ERROR', message, { statusCode });
  }
}

export class PayloadTooLargeError extends ProxyError {
  constructor(maxSize) {
    super('PAYLOAD_TOO_LARGE', `Request body exceeds maximum size of ${maxSize} bytes`, { maxSize });
  }
}
```

### 10.2 错误处理策略

| 错误类型 | 处理方式 | 是否重试 |
|----------|----------|----------|
| 限流错误 (429) | 返回 429，包含 Retry-After 头 | ❌ |
| 上游 5xx | 重试（如果启用） | ✅ |
| 上游 4xx | 直接返回，不重试 | ❌ |
| 网络错误 | 重试（如果启用） | ✅ |
| 超时错误 | 重试（如果启用） | ✅ |
| 解析错误 | 记录日志，返回 502 | ❌ |
| 负载过大 | 返回 413，不重试 | ❌ |

### 10.3 超时配置

```javascript
// 在配置中添加
{
  "proxy": {
    "timeout": {
      "connect": 10000,    // 连接超时: 10秒
      "request": 120000,   // 请求超时: 2分钟
      "socket": 120000     // Socket 超时: 2分钟
    }
  }
}
```

### 10.2 错误处理策略

| 错误类型 | 处理方式 |
|----------|----------|
| 限流错误 | 返回 429，包含 Retry-After 头 |
| 上游 5xx | 重试（如果启用） |
| 上游 4xx | 直接返回，不重试 |
| 网络错误 | 重试（如果启用） |
| 解析错误 | 记录日志，返回 502 |

---

## 11. 安全考虑

### 11.1 安全措施

1. **仅监听 localhost** - 默认只接受本地连接
2. **请求验证** - 验证请求格式和大小
3. **响应过滤** - 过滤敏感头部
4. **SQL 注入防护** - 使用参数化查询
5. **路径遍历防护** - 验证 URL 路径

### 11.2 敏感头部处理

```
不过滤:
- Content-Type
- Authorization（转发到上游）
- x-api-key（转发到上游）

过滤（不返回给客户端）:
- Server
- X-Request-ID
- X-Amz-*
```

---

## 12. 性能优化

### 12.1 优化策略

1. **连接复用** - HTTP Agent 复用 TCP 连接
2. **缓存优先** - 尽可能返回缓存
3. **异步处理** - Token 提取不阻塞响应
4. **批量写入** - 数据库批量操作
5. **索引优化** - 数据库查询优化
6. **WAL 模式** - SQLite 写前日志，提高并发性能

### 12.2 SQLite 性能配置

```javascript
// db/proxy-db.mjs
import Database from 'better-sqlite3';

export class ProxyDB {
  constructor(dbPath) {
    this.db = new Database(dbPath);
    
    // 性能优化配置
    this.db.pragma('journal_mode = WAL');        // 写前日志
    this.db.pragma('synchronous = NORMAL');       // 平衡性能和安全
    this.db.pragma('cache_size = -64000');       // 64MB 缓存
    this.db.pragma('temp_store = MEMORY');        // 临时表在内存
    this.db.pragma('mmap_size = 30000000000');    // 30GB 内存映射
    this.db.pragma('page_size = 4096');           // 4KB 页面
  }
}
```

### 12.3 资源限制

```javascript
const limits = {
  maxRequestSize: 10 * 1024 * 1024,  // 10MB
  maxResponseSize: 100 * 1024 * 1024, // 100MB
  maxConcurrentRequests: 100,
  queueSize: 1000,
  maxHeaderSize: 8192,                // 8KB 头部
  maxUrlLength: 2048                  // 2KB URL
};
```

### 12.4 资源限制检查点

```javascript
async handleRequest(req, res) {
  // 1. 检查 URL 长度
  if (req.url.length > limits.maxUrlLength) {
    return sendError(res, 414, 'URI Too Long');
  }
  
  // 2. 检查 Content-Length
  const contentLength = parseInt(req.headers['content-length'] || '0');
  if (contentLength > limits.maxRequestSize) {
    return sendError(res, 413, 'Request Entity Too Large');
  }
  
  // 3. 检查并发请求数
  if (this.activeRequests >= limits.maxConcurrentRequests) {
    return sendError(res, 503, 'Service Unavailable');
  }
  
  // ... 继续处理
}
```

---

## 13. 测试策略

### 13.1 单元测试

- 每个服务类的独立测试
- Mock 外部依赖
- 覆盖边界情况

### 13.2 集成测试

- 端到端请求流程
- 多配置切换
- 并发请求处理

### 13.3 性能测试

- 缓存命中率
- 限流精度
- 并发吞吐量

---

## 14. 部署和运维

### 14.1 启动方式

**独立模式:**
```bash
gnc proxy start --config glm-pro --port 3000
```

**内嵌模式:**
```javascript
import { createProxyMiddleware } from '@gnc/cli/middleware/proxy-middleware.mjs';
app.use('/api/proxy', createProxyMiddleware({ config }));
```

### 14.2 健康检查

```bash
GET /health
# 返回: { status: "ok", mode: "standalone", uptime: 1234 }
```

### 14.3 日志输出

```
[2026-04-02 10:30:00] [INFO] Proxy server started on port 3000
[2026-04-02 10:30:01] [INFO] [req-abc123] GET /v1/messages
[2026-04-02 10:30:02] [INFO] [req-abc123] Cache HIT
[2026-04-02 10:30:03] [INFO] [req-abc123] 200 OK (1234ms)
```

---

## 15. 配置验证

### 15.1 验证模式

使用 Zod 进行运行时配置验证：

```javascript
// utils/proxy-config-validator.mjs
import { z } from 'zod';

export const proxyConfigSchema = z.object({
  enabled: z.boolean().default(true),
  port: z.number().int().min(1).max(65535).default(3000),
  mode: z.enum(['embedded', 'standalone']).default('standalone'),
  
  cache: z.object({
    enabled: z.boolean().default(true),
    ttl: z.number().int().positive().max(86400).default(3600), // 最长1天
    maxSize: z.number().int().positive().max(10000).default(1000)
  }).default({}),
  
  rateLimit: z.object({
    enabled: z.boolean().default(true),
    requestsPerMinute: z.number().int().positive().max(1000).default(60),
    burst: z.number().int().positive().max(100).default(10)
  }).default({}),
  
  retry: z.object({
    enabled: z.boolean().default(true),
    maxRetries: z.number().int().min(0).max(10).default(3),
    backoffMs: z.number().int().positive().default(1000),
    maxBackoffMs: z.number().int().positive().default(60000),
    retryableStatuses: z.array(z.number()).default([429, 500, 502, 503, 504])
  }).default({}),
  
  mock: z.object({
    enabled: z.boolean().default(false),
    latencyMs: z.number().int().min(0).max(30000).default(500)
  }).default({}),
  
  logging: z.object({
    enabled: z.boolean().default(true),
    level: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
    includeBody: z.boolean().default(false)
  }).default({}),
  
  timeout: z.number().int().positive().max(300000).default(120000) // 5分钟
}).default({});

export async function validateProxyConfig(config) {
  try {
    return await proxyConfigSchema.parseAsync(config);
  } catch (error) {
    throw new ConfigValidationError('Invalid proxy configuration', error.errors);
  }
}
```

### 15.2 配置加载流程

```javascript
async function loadProxyConfig(configName) {
  // 1. 读取配置文件
  const rawConfig = await readConfigFile(configName);
  
  // 2. 验证配置
  const validatedConfig = await validateProxyConfig(rawConfig.proxy || {});
  
  // 3. 合并默认值
  const finalConfig = mergeDefaults(validatedConfig);
  
  return finalConfig;
}
```

---

## 16. 安全增强

### 16.1 敏感信息过滤

```javascript
// utils/sanitizer.mjs
export class RequestSanitizer {
  static SENSITIVE_HEADERS = [
    'authorization',
    'x-api-key',
    'x-amz-security-token',
    'cookie'
  ];
  
  static sanitizeHeaders(headers) {
    const sanitized = { ...headers };
    for (const key of this.SENSITIVE_HEADERS) {
      if (sanitized[key]) {
        sanitized[key] = '***REDACTED***';
      }
    }
    return sanitized;
  }
  
  static sanitizeForLogging(req) {
    return {
      method: req.method,
      url: this.sanitizeUrl(req.url),
      headers: this.sanitizeHeaders(req.headers),
      hasBody: !!req.body
    };
  }
  
  static sanitizeForCache(method, url, headers) {
    // 缓存键中排除敏感头部
    const { authorization, 'x-api-key': _, ...safeHeaders } = headers;
    return this.generateKey(method, url, safeHeaders);
  }
}
```

### 16.2 安全头部检查

```javascript
async function validateRequest(req) {
  // 检查协议
  if (!req.socket.encrypted && req.headers['x-forwarded-proto'] !== 'https') {
    console.warn('[Security] Unencrypted request detected');
  }
  
  // 检查来源（如果配置了允许的来源）
  if (config.allowedOrigins) {
    const origin = req.headers['origin'];
    if (origin && !config.allowedOrigins.includes(origin)) {
      throw new ForbiddenError('Origin not allowed');
    }
  }
  
  // 检查请求大小
  const contentLength = parseInt(req.headers['content-length'] || '0');
  if (contentLength > limits.maxRequestSize) {
    throw new PayloadTooLargeError();
  }
}
```

---

## 17. 可观测性

### 17.1 指标收集

```javascript
// services/proxy-metrics.mjs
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
  recordRateLimitReject() { this.metrics.rateLimitRejects++; }
  recordLatency(ms) { this.metrics.requestLatency.push(ms); }
  recordTokenExtraction() { this.metrics.tokensExtracted++; }
  
  getStats() {
    const now = Date.now();
    const uptime = now - this.metrics.startTime;
    
    // 计算百分位数
    const latencies = this.metrics.requestLatency.sort((a, b) => a - b);
    const p50 = latencies[Math.floor(latencies.length * 0.5)] || 0;
    const p95 = latencies[Math.floor(latencies.length * 0.95)] || 0;
    const p99 = latencies[Math.floor(latencies.length * 0.99)] || 0;
    
    return {
      uptime,
      uptimeHuman: formatUptime(uptime),
      
      cache: {
        hitRate: this.metrics.cacheHits / (this.metrics.cacheHits + this.metrics.cacheMisses) || 0,
        hits: this.metrics.cacheHits,
        misses: this.metrics.cacheMisses
      },
      
      rateLimit: {
        rejects: this.metrics.rateLimitRejects,
        rejectRate: this.metrics.rateLimitRejects / this.metrics.totalRequests || 0
      },
      
      requests: {
        total: this.metrics.totalRequests,
        successful: this.metrics.successfulRequests,
        failed: this.metrics.failedRequests,
        successRate: this.metrics.successfulRequests / this.metrics.totalRequests || 0
      },
      
      latency: {
        p50,
        p95,
        p99,
        avg: average(latencies)
      },
      
      tokens: {
        extracted: this.metrics.tokensExtracted,
        errors: this.metrics.tokenExtractionErrors
      }
    };
  }
}
```

### 17.2 健康检查端点

```javascript
GET /health
# 返回:
{
  "status": "ok",
  "mode": "standalone",
  "uptime": 123456,
  "version": "1.0.0",
  "metrics": {
    "cache": { "hitRate": 0.75 },
    "requests": { "total": 1000, "successRate": 0.98 },
    "latency": { "p95": 250 }
  }
}
```

---

## 18. 迁移计划

### 15.1 从 PowerShell 迁移

1. **保持 API 兼容** - URL 格式、端口配置
2. **数据迁移** - 导入现有日志
3. **逐步切换** - 先测试，后切换

### 15.2 配置迁移

```bash
# 自动添加 proxy 配置到现有配置文件
gnc proxy migrate-config
```

---

## 16. 未来扩展

### 16.1 可能的功能

- [ ] 多个上游负载均衡
- [ ] 请求/响应转换
- [ ] Websocket 支持
- [ ] gRPC 支持
- [ ] 分布式缓存（Redis）
- [ ] 指标导出（Prometheus）

---

## 附录

### A. 配置示例

**完整配置示例:**
```json
{
  "model": "claude-sonnet-4-20250514",
  "proxy": {
    "enabled": true,
    "port": 3000,
    "mode": "standalone",
    "cache": {
      "enabled": true,
      "ttl": 3600,
      "maxSize": 1000
    },
    "rateLimit": {
      "enabled": true,
      "requestsPerMinute": 60,
      "burst": 10
    },
    "retry": {
      "enabled": true,
      "maxRetries": 3,
      "backoffMs": 1000,
      "retryableStatuses": [429, 500, 502, 503, 504]
    },
    "mock": {
      "enabled": false,
      "latencyMs": 500
    },
    "logging": {
      "enabled": true,
      "level": "info",
      "includeBody": true
    }
  }
}
```

### B. API 端点

| 端点 | 方法 | 说明 |
|------|------|------|
| `/health` | GET | 健康检查 |
| `/{config}/{workspace}/base64/{url}` | * | 代理请求 |
| `/api/proxy/status` | GET | 代理状态 |
| `/api/proxy/cache/clear` | POST | 清除缓存 |
| `/api/proxy/logs` | GET | 请求日志 |

### C. 退出代码

| 代码 | 含义 |
|------|------|
| 0 | 正常退出 |
| 1 | 配置错误 |
| 2 | 端口占用 |
| 3 | 数据库错误 |
| 130 | 用户中断（Ctrl+C） |
