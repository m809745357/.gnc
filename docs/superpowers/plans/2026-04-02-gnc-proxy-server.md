# GNC 代理服务器实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**目标:** 将 PowerShell 代理服务器迁移到 Node.js，完整集成到 GNC CLI，实现跨平台支持、缓存、限流、重试、Mock 模式等高级功能。

**架构:** 使用平台抽象层模式，模块化服务架构，SQLite 持久化存储，支持内嵌和独立两种运行模式。

**Tech Stack:** better-sqlite3, Commander.js, Chalk, Zod, 原生 http/https 模块, ES Modules

---

## 文件结构概览

本计划将创建/修改以下文件：

| 文件 | 职责 |
|------|------|
| `cli/package.json` | 添加新依赖（better-sqlite3, zod） |
| `cli/src/utils/proxy-utils.mjs` | 代理工具函数（URL 解析、头部过滤） |
| `cli/src/utils/proxy-validator.mjs` | 配置验证（Zod schemas） |
| `cli/src/utils/proxy-sanitizer.mjs` | 敏感信息过滤 |
| `cli/src/services/proxy-db.mjs` | 数据库管理 |
| `cli/src/services/proxy-cache.mjs` | 缓存服务 |
| `cli/src/services/proxy-rate-limit.mjs` | 限流服务（滑动窗口） |
| `cli/src/services/proxy-retry.mjs` | 重试服务（指数退避 + 抖动） |
| `cli/src/services/proxy-mock.mjs` | Mock 服务 |
| `cli/src/services/proxy-queue.mjs` | 异步队列 + 持久化 |
| `cli/src/services/token-extractor.mjs` | Token 提取器 |
| `cli/src/services/proxy-logger.mjs` | 代理日志 |
| `cli/src/services/proxy-metrics.mjs` | 指标收集 |
| `cli/src/services/proxy-server.mjs` | 代理服务器核心 |
| `cli/src/commands/proxy.mjs` | 代理 CLI 命令 |
| `cli/src/middleware/proxy-middleware.mjs` | Express 中间件 |
| `cli/src/utils/proxy-errors.mjs` | 错误处理类 |
| `web/server/src/db/proxy-schema.sql` | 数据库表结构 |
| `web/server/src/routes/proxy-api.mjs` | 代理管理 API |
| `cli/src/services/proxy-server.mjs` | 代理服务器核心 |

### 测试文件

| 文件 | 职责 |
|------|------|
| `cli/src/tests/proxy-cache.test.mjs` | 缓存服务测试 |
| `cli/src/tests/proxy-rate-limit.test.mjs` | 限流服务测试 |
| `cli/src/tests/proxy-retry.test.mjs` | 重试服务测试 |
| `cli/src/tests/proxy-mock.test.mjs` | Mock 服务测试 |
| `cli/src/tests/proxy-queue.test.mjs` | 异步队列测试 |
| `cli/src/tests/proxy-server.test.mjs` | 代理服务器集成测试 |

---

## Task 1: 安装项目依赖

**文件:** `cli/package.json`

- [ ] **Step 1: 添加依赖到 package.json**

在 `cli/package.json` 的 dependencies 中添加：

```json
{
  "dependencies": {
    "commander": "^12.0.0",
    "chalk": "^5.3.0",
    "protocol-registry": "^1.6.0",
    "node-notifier": "^10.0.1",
    "play-sound": "^1.0.0",
    "better-sqlite3": "^9.2.2",
    "zod": "^3.22.4"
  }
}
```

- [ ] **Step 2: 安装依赖**

运行: `pnpm install`
预期: 依赖安装成功，无错误

- [ ] **Step 3: 验证安装**

运行: `cat cli/package.json | grep better-sqlite3`
预期: 显示 "better-sqlite3"

- [ ] **Step 4: 提交**

```bash
git add cli/package.json pnpm-lock.yaml
git commit -m "feat(proxy): add better-sqlite3 and zod dependencies"
```

---

## Task 2: 创建数据库模式

**文件:** 
- 创建: `web/server/src/db/proxy-schema.sql`

- [ ] **Step 1: 创建数据库模式文件**

创建 `web/server/src/db/proxy-schema.sql`:

```sql
-- GNC Proxy Server Database Schema
-- Version: 1.0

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

CREATE INDEX IF NOT EXISTS idx_proxy_cache_key ON proxy_cache(cache_key);
CREATE INDEX IF NOT EXISTS idx_proxy_cache_expires ON proxy_cache(expires_at);

-- 限流状态表
CREATE TABLE IF NOT EXISTS proxy_rate_limit (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  client_key TEXT NOT NULL,
  window_start INTEGER NOT NULL,
  request_count INTEGER NOT NULL,
  UNIQUE(client_key, window_start)
);

CREATE INDEX IF NOT EXISTS idx_proxy_rate_limit_key ON proxy_rate_limit(client_key);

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

CREATE INDEX IF NOT EXISTS idx_proxy_queue_status ON proxy_queue_tasks(status);
CREATE INDEX IF NOT EXISTS idx_proxy_queue_created ON proxy_queue_tasks(created_at);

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

CREATE INDEX IF NOT EXISTS idx_proxy_logs_timestamp ON proxy_logs(timestamp);
CREATE INDEX IF NOT EXISTS idx_proxy_logs_session ON proxy_logs(session_id);
CREATE INDEX IF NOT EXISTS idx_proxy_logs_status_code ON proxy_logs(status_code);
CREATE INDEX IF NOT EXISTS idx_proxy_logs_cached ON proxy_logs(cached);
CREATE INDEX IF NOT EXISTS idx_proxy_logs_error ON proxy_logs(error) WHERE error IS NOT NULL;
```

- [ ] **Step 2: 验证文件创建**

运行: `ls -la web/server/src/db/proxy-schema.sql`
预期: 文件存在

- [ ] **Step 3: 提交**

```bash
git add web/server/src/db/proxy-schema.sql
git commit -m "feat(proxy): add database schema for proxy server"
```

---

## Task 3: 创建代理工具函数

**文件:**
- 创建: `cli/src/utils/proxy-utils.mjs`

- [ ] **Step 1: 创建代理工具函数文件**

创建 `cli/src/utils/proxy-utils.mjs`:

```javascript
// cli/src/utils/proxy-utils.mjs
import crypto from 'crypto';

/**
 * 解析代理 URL，提取配置名、工作区和真实 API 地址
 * URL 格式: /{config_name}/{base64_workspace}/base64/{api_url}
 */
export function parseProxyUrl(reqUrl) {
  try {
    const segments = reqUrl.substring(1).split('/');
    
    if (segments.length < 3) {
      return null;
    }

    const gncConfig = segments[0];
    const gncWorkspace = 'unknown';
    const sessionId = 'unknown';
    let realApiUrl = reqUrl.substring(1);

    // 处理 base64 编码的工作区
    if (segments.length >= 3 && segments[2] === 'base64') {
      try {
        const workspaceBytes = Buffer.from(segments[1], 'base64');
        gncWorkspace = workspaceBytes.toString('utf-8');
      } catch {
        // 解码失败，使用原始值
      }

      if (segments.length > 3) {
        const pathSegments = segments.slice(3);
        realApiUrl = pathSegments.join('/');
        realApiUrl = realApiUrl.replace(/^https?:\//, 'https://');
        if (!realApiUrl.startsWith('https://')) {
          realApiUrl = 'https://' + realApiUrl;
        }
      }
    }

    return {
      configName: gncConfig,
      workspace: gncWorkspace,
      sessionId,
      apiUrl: realApiUrl
    };
  } catch (error) {
    return null;
  }
}

/**
 * 生成缓存键（排除敏感头部）
 */
export function generateCacheKey(method, url, headers, body) {
  // 只包含影响响应的头部
  const relevantHeaders = {};
  const cacheableHeaders = ['content-type', 'anthropic-version', 'x-api-version'];

  for (const key of cacheableHeaders) {
    if (headers[key] && headers[key.toLowerCase()]) {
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

/**
 * 格式化延迟时间
 */
export function formatDuration(ms) {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${(ms / 60000).toFixed(1)}m`;
}

/**
 * 解析 URL 获取会话 ID
 */
export function extractSessionId(headers) {
  return headers['x-claude-code-session-id'] || 
         headers['x-session-id'] || 
         'unknown';
}
```

- [ ] **Step 2: 验证语法**

运行: `node -c cli/src/utils/proxy-utils.mjs`
预期: 无语法错误

- [ ] **Step 3: 提交**

```bash
git add cli/src/utils/proxy-utils.mjs
git commit -m "feat(proxy): add utility functions for URL parsing and cache key generation"
```

---

## Task 4: 创建配置验证器

**文件:**
- 创建: `cli/src/utils/proxy-validator.mjs`

- [ ] **Step 1: 创建配置验证器**

创建 `cli/src/utils/proxy-validator.mjs`:

```javascript
// cli/src/utils/proxy-validator.mjs
import { z } from 'zod';

/**
 * 代理配置验证模式
 */
export const proxyConfigSchema = z.object({
  enabled: z.boolean().default(true),
  port: z.number().int().min(1).max(65535).default(3000),
  mode: z.enum(['embedded', 'standalone']).default('standalone'),
  
  cache: z.object({
    enabled: z.boolean().default(true),
    ttl: z.number().int().positive().max(86400).default(3600),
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
  
  timeout: z.number().int().positive().max(300000).default(120000)
}).default({});

/**
 * 验证代理配置
 */
export async function validateProxyConfig(config) {
  try {
    return await proxyConfigSchema.parseAsync(config);
  } catch (error) {
    const errors = error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join('\n');
    throw new Error(`Invalid proxy configuration:\n${errors}`);
  }
}
```

- [ ] **Step 2: 验证语法**

运行: `node -c cli/src/utils/proxy-validator.mjs`
预期: 无语法错误

- [ ] **Step 3: 提交**

```bash
git add cli/src/utils/proxy-validator.mjs
git commit -m "feat(proxy): add configuration validation with Zod schemas"
```

---

## Task 5: 创建敏感信息过滤器

**文件:**
- 创建: `cli/src/utils/proxy-sanitizer.mjs`

- [ ] **Step 1: 创建敏感信息过滤器**

创建 `cli/src/utils/proxy-sanitizer.mjs`:

```javascript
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
```

- [ ] **Step 2: 验证语法**

运行: `node -c cli/src/utils/proxy-sanitizer.mjs`
预期: 无语法错误

- [ ] **Step 3: 提交**

```bash
git add cli/src/utils/proxy-sanitizer.mjs
git commit -m "feat(proxy): add sensitive data sanitizer for logging"
```

---

## Task 5a: 创建错误处理类

**文件:**
- 创建: `cli/src/utils/proxy-errors.mjs`

- [ ] **Step 1: 创建错误处理类**

创建 `cli/src/utils/proxy-errors.mjs`:

```javascript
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
```

- [ ] **Step 2: 验证语法**

运行: `node -c cli/src/utils/proxy-errors.mjs`
预期: 无语法错误

- [ ] **Step 3: 提交**

```bash
git add cli/src/utils/proxy-errors.mjs
git commit -m "feat(proxy): add error handling classes for proxy server"
```

---

## Task 6: 创建数据库管理

**文件:**
- 创建: `cli/src/services/proxy-db.mjs`

- [ ] **Step 1: 创建数据库管理模块**

创建 `cli/src/services/proxy-db.mjs`:

```javascript
// cli/src/services/proxy-db.mjs
import Database from 'better-sqlite3';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { mkdirSync, existsSync, readFileSync } from 'fs';
import { platform } from '../platform/index.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export class ProxyDB {
  constructor() {
    const configDir = platform().getConfigDir();
    const dbPath = join(configDir, 'data', 'proxy.db');
    
    // 确保数据目录存在（同步方式）
    const dataDir = join(configDir, 'data');
    if (!existsSync(dataDir)) {
      mkdirSync(dataDir, { recursive: true });
    }
    
    this.db = new Database(dbPath);
    this.configurePerformance();
    this.setupRecovery();
    this.initializeTables();
  }

  /**
   * 配置性能优化
   */
  configurePerformance() {
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('synchronous = NORMAL');
    this.db.pragma('cache_size = -64000');
    this.db.pragma('temp_store = MEMORY');
    this.db.pragma('mmap_size = 30000000000');
    this.db.pragma('page_size = 4096');
  }

  /**
   * 设置恢复机制
   */
  setupRecovery() {
    try {
      this.db.pragma('wal_checkpoint(TRUNCATE)');
    } catch (error) {
      console.warn('[DB] WAL checkpoint failed, attempting recovery:', error.message);
      try {
        this.db.exec('VACUUM');
        console.log('[DB] Database recovered successfully');
      } catch (recoveryError) {
        console.error('[DB] Database recovery failed:', recoveryError.message);
        throw new Error('Failed to recover database');
      }
    }

    // 定期执行检查点
    this.startCheckpointInterval();
  }

  /**
   * 定期检查点
   */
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

  /**
   * 初始化表
   */
  initializeTables() {
    // 使用相对于当前文件的路径查找 schema
    const schemaPath = join(__dirname, '../../../web/server/src/db/proxy-schema.sql');
    
    try {
      const schema = readFileSync(schemaPath, 'utf-8');
      this.db.exec(schema);
    } catch (error) {
      console.error('[DB] Failed to load schema:', error.message);
    }
  }

  /**
   * 关闭数据库连接
   */
  close() {
    if (this.db) {
      this.db.close();
    }
  }
}
```

- [ ] **Step 2: 验证语法**

运行: `node -c cli/src/services/proxy-db.mjs`
预期: 无语法错误

- [ ] **Step 3: 提交**

```bash
git add cli/src/services/proxy-db.mjs
git commit -m "feat(proxy): add database manager with WAL mode and recovery"
```

---

## Task 7: 创建 Token 提取器

**文件:**
- 创建: `cli/src/services/token-extractor.mjs`

- [ ] **Step 1: 创建 Token 提取器**

创建 `cli/src/services/token-extractor.mjs`:

```javascript
// cli/src/services/token-extractor.mjs

/**
 * Token 提取器 - 支持多种 API 格式
 */
export class TokenExtractor {
  static rules = [
    // Anthropic Claude API
    {
      name: 'Anthropic',
      match: (data) => {
        const url = data.url || '';
        return url.includes('api.anthropic.com') ||
               (data.response_body && data.response_body.includes('anthropic'));
      },
      extract: (data) => {
        try {
          const response = JSON.parse(data.response_body);
          if (response.usage) {
            return {
              input_tokens: response.usage.input_tokens,
              output_tokens: response.usage.output_tokens,
              total_tokens: response.usage.input_tokens + response.usage.output_tokens,
              model: response.model
            };
          }
        } catch (e) {}
        return null;
      }
    },
    // OpenAI Chat Completions API
    {
      name: 'OpenAI',
      match: (data) => {
        const url = data.url || '';
        return url.includes('api.openai.com') ||
               url.includes('/v1/chat/completions') ||
               (data.request_body && data.request_body.includes('gpt'));
      },
      extract: (data) => {
        try {
          const response = JSON.parse(data.response_body);
          if (response.usage) {
            return {
              input_tokens: response.usage.prompt_tokens,
              output_tokens: response.usage.completion_tokens,
              total_tokens: response.usage.total_tokens,
              model: response.model
            };
          }
        } catch (e) {}
        return null;
      }
    },
    // 通用的 usage 字段格式
    {
      name: 'Generic Usage',
      match: () => true,
      extract: (data) => {
        try {
          const response = JSON.parse(data.response_body);

          const inputTokens =
            response.usage?.input_tokens ||
            response.usage?.prompt_tokens ||
            response.usage?.promptTokens ||
            response.input_tokens ||
            response.prompt_tokens;

          const outputTokens =
            response.usage?.output_tokens ||
            response.usage?.completion_tokens ||
            response.usage?.completionTokens ||
            response.output_tokens ||
            response.completion_tokens;

          if (inputTokens || outputTokens) {
            return {
              input_tokens: inputTokens || 0,
              output_tokens: outputTokens || 0,
              total_tokens: (inputTokens || 0) + (outputTokens || 0),
              model: response.model || 'unknown'
            };
          }
        } catch (e) {}
        return null;
      }
    }
  ];

  /**
   * 提取 Token 使用情况
   */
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

- [ ] **Step 2: 验证语法**

运行: `node -c cli/src/services/token-extractor.mjs`
预期: 无语法错误

- [ ] **Step 3: 提交**

```bash
git add cli/src/services/token-extractor.mjs
git commit -m "feat(proxy): add token extractor supporting multiple API formats"
```

---

## Task 8: 创建代理日志

**文件:**
- 创建: `cli/src/services/proxy-logger.mjs`

- [ ] **Step 1: 创建代理日志模块**

创建 `cli/src/services/proxy-logger.mjs`:

```javascript
// cli/src/services/proxy-logger.mjs
import chalk from 'chalk';
import { RequestSanitizer } from '../utils/proxy-sanitizer.mjs';

export class ProxyLogger {
  constructor(options = {}) {
    this.enabled = options.enabled ?? true;
    this.level = options.level || 'info';
    this.includeBody = options.includeBody || false;
  }

  /**
   * 日志级别
   */
  static LEVELS = {
    debug: 0,
    info: 1,
    warn: 2,
    error: 3
  };

  /**
   * 记录请求
   */
  logRequest(req, requestId) {
    if (!this.enabled) return;
    
    const sanitized = RequestSanitizer.sanitizeForLogging(req);
    const levelColor = this.getLevelColor('info');
    
    console.log(`${chalk.gray('[')}${levelColor}[Request ${requestId}]${chalk.gray(']')} ${req.method} ${sanitized.url}`);
  }

  /**
   * 记录响应
   */
  logResponse(req, res, requestId, duration) {
    if (!this.enabled) return;
    
    const statusColor = this.getStatusColor(res.statusCode);
    const durationStr = duration ? ` (${duration}ms)` : '';
    
    console.log(`${chalk.gray('[')}${statusColor}[${res.statusCode}${chalk.gray(']')} ${requestId}${durationStr}`);
  }

  /**
   * 记录缓存命中
   */
  logCacheHit(requestId) {
    if (!this.enabled) return;
    console.log(`${chalk.gray('[')}${chalk.green('CACHE HIT')}${chalk.gray(']')} ${requestId}`);
  }

  /**
   * 记录错误
   */
  logError(message, error, requestId) {
    if (!this.enabled || !this.shouldLog('error')) return;
    
    console.error(`${chalk.red('ERROR')} ${requestId}: ${message}`);
    if (error && error.message) {
      console.error(`  ${chalk.gray(error.message)}`);
    }
  }

  /**
   * 记录调试信息
   */
  logDebug(message, requestId) {
    if (!this.enabled || !this.shouldLog('debug')) return;
    
    console.log(`${chalk.gray('[')}${chalk.dim('DEBUG')}${chalk.gray(']')} ${requestId}: ${message}`);
  }

  /**
   * 获取状态码颜色
   */
  getStatusColor(statusCode) {
    if (statusCode >= 200 && statusCode < 300) return chalk.green;
    if (statusCode >= 300 && statusCode < 400) return chalk.yellow;
    if (statusCode >= 400 && statusCode < 500) return chalk.red;
    return chalk.red;
  }

  /**
   * 获取日志级别颜色
   */
  getLevelColor(level) {
    switch (level) {
      case 'debug': return chalk.dim;
      case 'info': return chalk.blue;
      case 'warn': return chalk.yellow;
      case 'error': return chalk.red;
      default: return chalk.gray;
    }
  }

  /**
   * 检查是否应该记录某个级别
   */
  shouldLog(level) {
    return ProxyLogger.LEVELS[level] >= ProxyLogger.LEVELS[this.level];
  }
}
```

- [ ] **Step 2: 验证语法**

运行: `node -c cli/src/services/proxy-logger.mjs`
预期: 无语法错误

- [ ] **Step 3: 提交**

```bash
git add cli/src/services/proxy-logger.mjs
git commit -m "feat(proxy): add proxy logger with colored output"
```

---

## Task 9: 创建缓存服务

**文件:**
- 创建: `cli/src/services/proxy-cache.mjs`

- [ ] **Step 1: 创建缓存服务**

创建 `cli/src/services/proxy-cache.mjs`:

```javascript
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
```

- [ ] **Step 2: 验证语法**

运行: `node -c cli/src/services/proxy-cache.mjs`
预期: 无语法错误

- [ ] **Step 3: 提交**

```bash
git add cli/src/services/proxy-cache.mjs
git commit -m "feat(proxy): add cache service with SQLite persistence"
```

---

## Task 10: 创建限流服务

**文件:**
- 创建: `cli/src/services/proxy-rate-limit.mjs`

- [ ] **Step 1: 创建限流服务**

创建 `cli/src/services/proxy-rate-limit.mjs`:

```javascript
// cli/src/services/proxy-rate-limit.mjs

/**
 * 滑动窗口限流器
 */
export class SlidingWindowRateLimiter {
  constructor(db, options = {}) {
    this.db = db;
    this.requestsPerMinute = options.requestsPerMinute ?? 60;
    this.burst = options.burst ?? 10;
  }

  /**
   * 检查是否允许请求（原子操作）
   */
  async checkLimit(key) {
    try {
      const now = Date.now();
      const windowStart = now - 60000; // 1分钟窗口
      
      // 在事务中执行原子操作
      const result = this.db.db.transaction(() => {
        // 1. 清理过期记录
        this.db.db.prepare('DELETE FROM proxy_rate_limit WHERE window_start < ?').run(windowStart);
        
        // 2. 获取当前窗口计数
        const row = this.db.db.prepare('SELECT request_count FROM proxy_rate_limit WHERE client_key = ?').get(key);
        const count = row ? row.request_count : 0;
        
        // 3. 检查是否超限
        if (count >= this.requestsPerMinute) {
          const oldestRow = this.db.db.prepare('SELECT window_start FROM proxy_rate_limit WHERE client_key = ? ORDER BY window_start ASC LIMIT 1').get(key);
          if (oldestRow) {
            const retryAfter = Math.ceil((oldestRow.window_start + 60000 - now) / 1000);
            return { allowed: false, retryAfter };
          }
          return { allowed: false, retryAfter: 60 };
        }
        
        // 4. 原子性递增
        const existing = this.db.db.prepare('SELECT request_count FROM proxy_rate_limit WHERE client_key = ? AND window_start = ?').get(key, Math.floor(now / 60000) * 60000);
        
        if (existing) {
          this.db.db.prepare('UPDATE proxy_rate_limit SET request_count = request_count + 1 WHERE client_key = ? AND window_start = ?').run(key, Math.floor(now / 60000) * 60000);
        } else {
          this.db.db.prepare('INSERT INTO proxy_rate_limit (client_key, window_start, request_count) VALUES (?, ?, 1)').run(key, Math.floor(now / 60000) * 60000);
        }
        
        return { allowed: true };
      })();
      
      return result;
    } catch (error) {
      console.error('[RateLimit] Check error:', error.message);
      return { allowed: false, error: error.message };
    }
  }

  /**
   * 重置限流状态
   */
  async reset(key) {
    try {
      this.db.db.prepare('DELETE FROM proxy_rate_limit WHERE client_key = ?').run(key);
    } catch (error) {
      console.error('[RateLimit] Reset error:', error.message);
    }
  }

  /**
   * 获取限流状态
   */
  async getStatus(key) {
    try {
      const now = Date.now();
      const windowStart = now - 60000;
      
      // 清理过期记录
      this.db.db.prepare('DELETE FROM proxy_rate_limit WHERE window_start < ?').run(windowStart);
      
      // 获取当前计数
      const row = this.db.db.prepare('SELECT SUM(request_count) as count FROM proxy_rate_limit WHERE client_key = ? AND window_start >= ?').get(key, windowStart);
      const count = row ? row.count : 0;
      
      return {
        key,
        used: count,
        remaining: Math.max(0, this.requestsPerMinute - count),
      };
    } catch (error) {
      console.error('[RateLimit] Status error:', error.message);
      return { key, used: 0, remaining: this.requestsPerMinute };
    }
  }
}
```

- [ ] **Step 2: 验证语法**

运行: `node -c cli/src/services/proxy-rate-limit.mjs`
预期: 无语法错误

- [ ] **Step 3: 提交**

```bash
git add cli/src/services/proxy-rate-limit.mjs
git commit -m "feat(proxy): add sliding window rate limiter with atomic transactions"
```

---

## Task 11: 创建重试服务

**文件:**
- 创建: `cli/src/services/proxy-retry.mjs`

- [ ] **Step 1: 创建重试服务**

创建 `cli/src/services/proxy-retry.mjs`:

```javascript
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
        logger?.logWarn(`Retry ${retryCount}/${this.maxRetries} in ${backoffMs}ms`, requestId);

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
```

- [ ] **Step 2: 验证语法**

运行: `node -c cli/src/services/proxy-retry.mjs`
预期: 无语法错误

- [ ] **Step 3: 提交**

```bash
git add cli/src/services/proxy-retry.mjs
git commit -m "feat(proxy): add retry service with exponential backoff and jitter"
```

---

## Task 12: 创建 Mock 服务

**文件:**
- 创建: `cli/src/services/proxy-mock.mjs`

- [ ] **Step 1: 创建 Mock 服务**

创建 `cli/src/services/proxy-mock.mjs`:

```javascript
// cli/src/services/proxy-mock.mjs

/**
 * Mock 服务 - 返回模拟数据用于测试
 */
export class ProxyMock {
  constructor(options = {}) {
    this.enabled = options.enabled ?? false;
    this.latencyMs = options.latencyMs ?? 500;
    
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

  /**
   * 生成 Mock 响应
   */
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
      return this.mockResponses.anthropic['/v1/messages'](req.body || {});
    }
    
    // OpenAI API
    if (path.includes('/v1/chat/completions')) {
      return this.mockResponses.openai['/v1/chat/completions'](req.body || {});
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

  /**
   * 生成错误响应（用于测试错误处理）
   */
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

  /**
   * 睡眠
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
```

- [ ] **Step 2: 验证语法**

运行: `node -c cli/src/services/proxy-mock.mjs`
预期: 无语法错误

- [ ] **Step 3: 提交**

```bash
git add cli/src/services/proxy-mock.mjs
git commit -m "feat(proxy): add mock service with Anthropic and OpenAI API support"
```

---

## Task 13: 创建异步队列

**文件:**
- 创建: `cli/src/services/proxy-queue.mjs`

- [ ] **Step 1: 创建异步队列**

创建 `cli/src/services/proxy-queue.mjs`:

```javascript
// cli/src/services/proxy-queue.mjs

/**
 * 异步队列（带持久化）
 */
export class ProxyQueue {
  constructor(db, options = {}) {
    this.db = db;
    this.concurrency = options.concurrency || 5;
    this.queue = [];
    this.workers = [];
    this.running = false;
  }

  /**
   * 启动工作池
   */
  async startWorkers() {
    this.running = true;
    
    // 启动时恢复未完成的任务
    await this.recoverPendingTasks();
    
    for (let i = 0; i < this.concurrency; i++) {
      this.workers.push(this.spawnWorker(i));
    }
    
    console.log(`[Queue] Started ${this.concurrency} workers`);
  }

  /**
   * 恢复未完成的任务
   */
  async recoverPendingTasks() {
    try {
      const pendingTasks = this.db.db.prepare('SELECT * FROM proxy_queue_tasks WHERE status = ?').all('pending');
      
      for (const task of pendingTasks) {
        const payload = JSON.parse(task.payload);
        this.queue.push({
          id: task.id,
          ...payload
        });
      }
      
      if (pendingTasks.length > 0) {
        console.log(`[Queue] Recovered ${pendingTasks.length} pending tasks`);
      }
    } catch (error) {
      console.error('[Queue] Recovery error:', error.message);
    }
  }

  /**
   * 生成 Worker
   */
  spawnWorker(workerId) {
    const worker = {
      id: workerId,
      busy: false,
      currentTask: null
    };

    // 启动 Worker 线程
    const { Worker } = await import('worker_threads');
    const workerCode = `
      const { parentPort } = require('worker_threads');
      
      parentPort.on('message', async (data) => {
        const { taskId, task } = data;
        
        try {
          // 处理任务
          await processTask(task);
          parentPort.postMessage({ taskId, status: 'completed' });
        } catch (error) {
          parentPort.postMessage({ taskId, status: 'failed', error: error.message });
        }
      });
      
      async function processTask(task) {
        // Token 提取任务
        if (task.type === 'token_extraction') {
          await extractTokens(task);
        }
      }
      
      async function extractTokens(task) {
        // 导入 TokenExtractor
        const { TokenExtractor } = await import('${process.cwd()}/cli/src/services/token-extractor.mjs');
        
        const tokenData = TokenExtractor.extract(task.response);
        if (tokenData) {
          // 记录到数据库
          // TODO: 实现数据库记录
        }
      }
    `;

    worker.thread = new Worker(workerCode, { eval: true });
    
    return worker;
  }

  /**
   * 添加任务到队列（带持久化）
   */
  async enqueue(task) {
    return new Promise(async (resolve, reject) => {
      const payload = JSON.stringify(task);
      
      try {
        // 1. 先写入持久化存储
        const result = this.db.db.prepare('INSERT INTO proxy_queue_tasks (task_type, payload, status, created_at) VALUES (?, ?, ?, ?)').run(
          task.type,
          payload,
          'pending',
          Date.now()
        );
        
        const taskId = result.lastInsertRowid;
        
        // 2. 再加入内存队列
        this.queue.push({
          taskId,
          task,
          resolve,
          reject
        });
        
        this.processQueue();
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * 处理队列
   */
  processQueue() {
    if (this.queue.length === 0) return;
    
    for (const worker of this.workers) {
      if (worker.busy) continue;
      
      const taskData = this.queue.shift();
      if (!taskData) break;
      
      worker.busy = true;
      worker.currentTask = taskData;
      
      worker.thread.postMessage({
        taskId: taskData.taskId,
        task: taskData.task
      });
    }
  }

  /**
   * 停止工作池
   */
  async stopWorkers() {
    this.running = false;
    
    // 等待所有 worker 完成
    for (const worker of this.workers) {
      if (worker.thread) {
        worker.thread.terminate();
      }
    }
    
    this.workers = [];
  }
}
```

- [ ] **Step 2: 验证语法**

运行: `node -c cli/src/services/proxy-queue.mjs`
预期: 无语法错误

- [ ] **Step 3: 提交**

```bash
git add cli/src/services/proxy-queue.mjs
git commit -m "feat(proxy): add async queue with persistence and worker pool"
```

---

## Task 14: 创建指标收集

**文件:**
- 创建: `cli/src/services/proxy-metrics.mjs`

- [ ] **Step 1: 创建指标收集器**

创建 `cli/src/services/proxy-metrics.mjs`:

```javascript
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
```

- [ ] **Step 2: 验证语法**

运行: `node -c cli/src/services/proxy-metrics.mjs`
预期: 无语法错误

- [ ] **Step 3: 提交**

```bash
git add cli/src/services/proxy-metrics.mjs
git commit -m "feat(proxy): add metrics collector with percentiles"
```

---

## Task 15: 创建代理服务器核心

**文件:**
- 创建: `cli/src/services/proxy-server.mjs`

- [ ] **Step 1: 创建代理服务器核心**

创建 `cli/src/services/proxy-server.mjs`:

```javascript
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
          this.sendResponse(res, mockResponse, startTime);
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
    } finally {
      this.activeRequests--;
      
      const duration = Date.now() - startTime;
      this.metrics.recordLatency(duration);
      
      if (error) {
        this.metrics.recordFailure();
      } else {
        this.metrics.recordSuccess();
      }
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
```

- [ ] **Step 2: 验证语法**

运行: `node -c cli/src/services/proxy-server.mjs`
预期: 无语法错误

- [ ] **Step 3: 提交**

```bash
git add cli/src/services/proxy-server.mjs
git commit -m "feat(proxy): add proxy server core with full request handling pipeline"
```

---

## Task 15a: 创建 Express 中间件

**文件:**
- 创建: `cli/src/middleware/proxy-middleware.mjs`

- [ ] **Step 1: 创建 Express 中间件**

创建 `cli/src/middleware/proxy-middleware.mjs`:

```javascript
// cli/src/middleware/proxy-middleware.mjs
import { ProxyServer } from '../services/proxy-server.mjs';
import { validateProxyConfig } from '../utils/proxy-validator.mjs';

/**
 * 为 Express 应用创建代理中间件
 * 用于内嵌模式（将代理服务器集成到 Web Server）
 */
export function createProxyMiddleware(config, configName) {
  let proxyServer = null;

  return {
    /**
     * 启动代理服务器
     */
    async start() {
      try {
        const validatedConfig = await validateProxyConfig(config);
        proxyServer = new ProxyServer(validatedConfig, configName);
        await proxyServer.start();
        return true;
      } catch (error) {
        console.error('[Proxy Middleware] Start failed:', error.message);
        return false;
      }
    },

    /**
     * 停止代理服务器
     */
    async stop() {
      if (proxyServer) {
        await proxyServer.stop();
        proxyServer = null;
      }
    },

    /**
     * 获取代理状态
     */
    getStatus() {
      if (!proxyServer) {
        return { running: false };
      }
      return {
        running: true,
        mode: proxyServer.config.mode,
        port: proxyServer.config.port,
        metrics: proxyServer.metrics.getStats()
      };
    },

    /**
     * Express 中间件函数（用于路由代理）
     */
    middleware() {
      return async (req, res, next) => {
        if (!proxyServer) {
          return res.status(503).json({ error: 'Proxy server not running' });
        }

        // 将 Express 请求转换为代理服务器格式
        const proxyReq = {
          method: req.method,
          url: req.url,
          headers: req.headers,
          body: req.body ? JSON.stringify(req.body) : null,
          socket: { remoteAddress: req.ip }
        };

        const proxyRes = {
          statusCode: 200,
          headers: {},
          body: ''
        };

        // 使用代理服务器处理请求
        try {
          await proxyServer.handleRequest(proxyReq, {
            writeHead: (statusCode, headers) => {
              proxyRes.statusCode = statusCode;
              proxyRes.headers = headers;
            },
            end: (body) => {
              proxyRes.body = body;
              res.status(statusCode).set(headers).send(body);
            }
          });
        } catch (error) {
          next(error);
        }
      };
    }
  };
}

/**
 * 代理健康检查中间件
 */
export function proxyHealthCheck(proxyMiddleware) {
  return (req, res) => {
    const status = proxyMiddleware.getStatus();

    if (!status.running) {
      return res.status(503).json({
        status: 'not_running',
        message: 'Proxy server is not running'
      });
    }

    res.json({
      status: 'ok',
      mode: status.mode,
      metrics: status.metrics
    });
  };
}
```

- [ ] **Step 2: 验证语法**

运行: `node -c cli/src/middleware/proxy-middleware.mjs`
预期: 无语法错误

- [ ] **Step 3: 提交**

```bash
git add cli/src/middleware/proxy-middleware.mjs
git commit -m "feat(proxy): add Express middleware for embedded mode"
```

---

## Task 16: 创建代理 CLI 命令

**文件:**
- 创建: `cli/src/commands/proxy.mjs`
- 修改: `cli/src/index.mjs` (添加命令注册)

- [ ] **Step 1: 创建代理命令模块**

创建 `cli/src/commands/proxy.mjs`:

```javascript
// cli/src/commands/proxy.mjs
import chalk from 'chalk';
import { platform } from '../platform/index.mjs';
import { logger } from '../utils/logger.mjs';
import { ConfigStore } from '../services/config-store.mjs';
import { ProxyServer } from '../services/proxy-server.mjs';
import { validateProxyConfig } from '../utils/proxy-validator.mjs';

export class ProxyCommands {
  constructor() {
    this.store = new ConfigStore();
    this.servers = new Map(); // 存储运行中的服务器
  }

  async start(options) {
    const configName = options.config || await this.store.getDefault();
    
    // 读取配置
    const config = await this.store.get(configName);
    if (!config) {
      logger.error(`配置不存在: ${configName}`);
      return false;
    }
    
    // 验证代理配置
    let proxyConfig;
    try {
      proxyConfig = await validateProxyConfig(config.proxy || {});
    } catch (error) {
      logger.error(`配置验证失败: ${error.message}`);
      return false;
    }
    
    // 检查端口
    const port = options.port || proxyConfig.port;
    
    // 检查是否已有运行中的服务器
    if (this.servers.has(configName)) {
      logger.warn(`代理服务器已在运行: ${configName}`);
      return false;
    }
    
    // 创建并启动服务器
    const server = new ProxyServer(proxyConfig, configName);
    
    try {
      await server.start();
      this.servers.set(configName, server);
      
      logger.success(`代理服务器已启动 (端口: ${port})`);
      console.log(chalk.gray(`   配置: ${configName}`));
      console.log(chalk.gray(`   模式: ${proxyConfig.mode}`));
      
      return true;
    } catch (error) {
      logger.error(`启动失败: ${error.message}`);
      return false;
    }
  }

  async stop(options) {
    const configName = options.config || await this.store.getDefault();
    
    const server = this.servers.get(configName);
    if (!server) {
      logger.warn(`代理服务器未运行: ${configName}`);
      return false;
    }
    
    try {
      await server.stop();
      this.servers.delete(configName);
      
      logger.success(`代理服务器已停止: ${configName}`);
      return true;
    } catch (error) {
      logger.error(`停止失败: ${error.message}`);
      return false;
    }
  }

  async restart(options) {
    const configName = options.config || await this.store.getDefault();
    
    // 先停止
    await this.stop({ config: configName });
    
    // 等待一秒
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // 再启动
    return await this.start(options);
  }

  async status(options) {
    const configName = options.config || await this.store.getDefault();
    
    const server = this.servers.get(configName);
    
    console.log(chalk.yellow.bold('\n[代理服务器状态]\n'));
    
    if (server) {
      const stats = server.metrics.getStats();
      
      console.log(`   ${chalk.green('●')} 运行中`);
      console.log(`   配置: ${configName}`);
      console.log(`   模式: ${server.config.mode}`);
      console.log(`   端口: ${server.config.port}`);
      console.log('');
      console.log(`   运行时间: ${stats.uptimeHuman}`);
      console.log(`   请求总数: ${stats.requests.total}`);
      console.log(`   成功率: ${(stats.requests.successRate * 100).toFixed(1)}%`);
      console.log(`   缓存命中率: ${(stats.cache.hitRate * 100).toFixed(1)}%`);
    } else {
      console.log(`   ${chalk.gray('○')} 未运行`);
      console.log(chalk.gray(`   运行 "gnc proxy start --config ${configName}" 启动`));
    }
    
    console.log('');
  }

  async cacheClear(options) {
    const configName = options.config || await this.store.getDefault();
    const server = this.servers.get(configName);
    
    if (!server) {
      logger.error(`代理服务器未运行: ${configName}`);
      return false;
    }
    
    await server.cache.clear();
    logger.success('缓存已清除');
    return true;
  }

  async cacheStats(options) {
    const configName = options.config || await this.store.getDefault();
    const server = this.servers.get(configName);
    
    if (!server) {
      logger.error(`代理服务器未运行: ${configName}`);
      return false;
    }
    
    const stats = await server.cache.getStats();
    
    console.log(chalk.yellow.bold('\n[缓存统计]\n'));
    console.log(`   总数: ${stats.total}`);
    console.log(`   活跃: ${stats.active}`);
    console.log(`   过期: ${stats.expired}`);
    console.log(`   命中率: ${(stats.hitRate * 100).toFixed(1)}%`);
    console.log('');
    
    return true;
  }

  async mockEnable(options) {
    const configName = options.config || await this.store.getDefault();
    const server = this.servers.get(configName);
    
    if (!server) {
      logger.error(`代理服务器未运行: ${configName}`);
      return false;
    }
    
    server.mock.enabled = true;
    logger.success('Mock 模式已启用');
    return true;
  }

  async mockDisable(options) {
    const configName = options.config || await this.store.getDefault();
    const server = this.servers.get(configName);

    if (!server) {
      logger.error(`代理服务器未运行: ${configName}`);
      return false;
    }

    server.mock.enabled = false;
    logger.success('Mock 模式已禁用');
    return true;
  }

  async logs(options) {
    const configName = options.config || await this.store.getDefault();
    const server = this.servers.get(configName);
    const limit = options.limit || 100;

    if (!server) {
      logger.error(`代理服务器未运行: ${configName}`);
      return false;
    }

    try {
      const logs = server.db.db.prepare(
        'SELECT * FROM proxy_logs ORDER BY timestamp DESC LIMIT ?'
      ).all(limit);

      console.log(chalk.yellow.bold(`\n[最近 ${logs.length} 条日志]\n`));

      for (const log of logs) {
        const statusColor = log.status_code >= 200 && log.status_code < 300 ? chalk.green :
                          log.status_code >= 400 ? chalk.red : chalk.yellow;
        const time = new Date(log.timestamp).toLocaleTimeString('zh-CN');
        const cached = log.cached ? chalk.gray('[缓存]') : '';

        console.log(`   ${chalk.gray(time)} ${statusColor(log.status_code)} ${log.method} ${log.url.substring(0, 50)}... ${cached}`);
        if (log.response_time_ms) {
          console.log(`   ${chalk.gray(`└─ ${log.response_time_ms}ms`)}`);
        }
      }

      console.log('');
      return true;
    } catch (error) {
      logger.error(`读取日志失败: ${error.message}`);
      return false;
    }
  }
}
```

- [ ] **Step 2: 在 CLI 入口中注册命令**

修改 `cli/src/index.mjs`，添加代理命令：

```javascript
// cli/src/index.mjs
import { Command } from 'commander';
import { ConfigCommands } from './commands/config.mjs';
import { WebCommands } from './commands/web.mjs';
import { ProtocolCommands } from './commands/protocol.mjs';
import { ProxyCommands } from './commands/proxy.mjs';
import { platform } from './platform/index.mjs';
import { logger } from './utils/logger.mjs';

const program = new Command();

program
  .name('gnc')
  .description('GNC 配置管理工具')
  .version('1.0.0');

const configCommands = new ConfigCommands();
const webCommands = new WebCommands();
const protocolCommands = new ProtocolCommands();
const proxyCommands = new ProxyCommands();

// ... existing commands ...

program
  .command('protocol-status')
  .description('查看协议注册状态')
  .action(() => protocolCommands.status());

// ============ 代理命令 ============

program
  .command('proxy start')
  .description('启动代理服务器')
  .option('-c, --config <name>', '配置名称')
  .option('-p, --port <number>', '端口号')
  .action((options) => proxyCommands.start(options));

program
  .command('proxy stop')
  .description('停止代理服务器')
  .option('-c, --config <name>', '配置名称')
  .action((options) => proxyCommands.stop(options));

program
  .command('proxy restart')
  .description('重启代理服务器')
  .option('-c, --config <name>', '配置名称')
  .action((options) => proxyCommands.restart(options));

program
  .command('proxy status')
  .description('查看代理服务器状态')
  .option('-c, --config <name>', '配置名称')
  .action((options) => proxyCommands.status(options));

program
  .command('proxy cache clear')
  .description('清除代理缓存')
  .option('-c, --config <name>', '配置名称')
  .action((options) => proxyCommands.cacheClear(options));

program
  .command('proxy cache stats')
  .description('查看缓存统计')
  .option('-c, --config <name>', '配置名称')
  .action((options) => proxyCommands.cacheStats(options));

program
  .command('proxy mock enable')
  .description('启用 Mock 模式')
  .option('-c, --config <name>', '配置名称')
  .action((options) => proxyCommands.mockEnable(options));

program
  .command('proxy mock disable')
  .description('禁用 Mock 模式')
  .option('-c, --config <name>', '配置名称')
  .action((options) => proxyCommands.mockDisable(options));

program
  .command('proxy logs')
  .description('查看代理日志')
  .option('-c, --config <name>', '配置名称')
  .option('-l, --limit <number>', '显示条数', '100')
  .action((options) => proxyCommands.logs(options));

program.parse();
```

- [ ] **Step 3: 验证语法**

运行: `node -c cli/src/index.mjs`
预期: 无语法错误

- [ ] **Step 4: 构建并测试**

运行: `cd cli && pnpm build`
预期: 构建成功，无错误

- [ ] **Step 5: 提交**

```bash
git add cli/src/commands/proxy.mjs cli/src/index.mjs
git commit -m "feat(proxy): add proxy CLI commands (start, stop, status, cache, mock)"
```

---

## Task 16a: 创建代理管理 API 路由

**文件:**
- 创建: `web/server/src/routes/proxy-api.mjs`

- [ ] **Step 1: 创建代理管理 API**

创建 `web/server/src/routes/proxy-api.mjs`:

```javascript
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
```

- [ ] **Step 2: 验证语法**

运行: `node -c web/server/src/routes/proxy-api.mjs`
预期: 无语法错误

- [ ] **Step 3: 提交**

```bash
git add web/server/src/routes/proxy-api.mjs
git commit -m "feat(proxy): add proxy management API routes"
```

---

## Task 17: 构建并测试

- [ ] **Step 1: 重新构建 CLI**

运行: `cd cli && pnpm build`
预期: 构建成功

- [ ] **Step 2: 测试 --version**

运行: `node cli/dist/gnc.mjs --version`
预期: 显示版本号

- [ ] **Step 3: 测试帮助命令**

运行: `node cli/dist/gnc.mjs proxy --help`
预期: 显示代理命令帮助

- [ ] **Step 4: 测试状态命令**

运行: `node cli/dist/gnc.mjs proxy status`
预期: 显示未运行状态

- [ ] **Step 5: 提交**

```bash
git add cli/dist/gnc.mjs
git commit -m "build(proxy): update CLI with proxy commands"
```

---

## Task 18: 创建测试基础设施

**文件:**
- 修改: `cli/package.json`

- [ ] **Step 1: 添加测试依赖**

在 `cli/package.json` 的 devDependencies 中添加：

```json
{
  "devDependencies": {
    "node:test": "^1.0.0",
    "assert": "^2.1.0"
  }
}
```

- [ ] **Step 2: 安装测试依赖**

运行: `cd cli && pnpm install`
预期: 依赖安装成功

- [ ] **Step 3: 创建测试目录结构**

运行: `mkdir -p cli/src/tests`
预期: 目录创建成功

- [ ] **Step 4: 提交**

```bash
git add cli/package.json
git commit -m "test(proxy): add test dependencies"
```

---

## Task 19: 创建缓存服务测试

**文件:**
- 创建: `cli/src/tests/proxy-cache.test.mjs`

- [ ] **Step 1: 创建缓存测试**

创建 `cli/src/tests/proxy-cache.test.mjs`:

```javascript
// cli/src/tests/proxy-cache.test.mjs
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert';
import { ProxyCache } from '../services/proxy-cache.mjs';
import { ProxyDB } from '../services/proxy-db.mjs';

describe('ProxyCache', () => {
  let db;
  let cache;

  before(() => {
    db = new ProxyDB();
    cache = new ProxyCache(db, { enabled: true, ttl: 60, maxSize: 10 });
  });

  after(() => {
    db.close();
  });

  test('should cache GET request', async () => {
    const response = {
      statusCode: 200,
      headers: { 'content-type': 'application/json' },
      body: '{"result":"success"}'
    };

    await cache.set('GET', 'https://api.example.com/test', {}, null, response);

    const cached = await cache.get('GET', 'https://api.example.com/test', {}, null);

    assert.strictEqual(cached.statusCode, 200);
    assert.strictEqual(cached.body, '{"result":"success"}');
  });

  test('should not cache non-200 responses', async () => {
    const response = {
      statusCode: 404,
      headers: {},
      body: 'Not Found'
    };

    await cache.set('GET', 'https://api.example.com/notfound', {}, null, response);

    const cached = await cache.get('GET', 'https://api.example.com/notfound', {}, null);

    assert.strictEqual(cached, null);
  });

  test('should handle cache eviction when max size exceeded', async () => {
    const cacheSmall = new ProxyCache(db, { enabled: true, ttl: 60, maxSize: 2 });

    const response = { statusCode: 200, headers: {}, body: 'data' };

    await cacheSmall.set('GET', 'https://api.example.com/1', {}, null, response);
    await cacheSmall.set('GET', 'https://api.example.com/2', {}, null, response);
    await cacheSmall.set('GET', 'https://api.example.com/3', {}, null, response);

    const stats = await cacheSmall.getStats();
    assert.ok(stats.total <= 2);
  });

  test('should clear all cache', async () => {
    await cache.clear();

    const stats = await cache.getStats();
    assert.strictEqual(stats.total, 0);
  });
});
```

- [ ] **Step 2: 验证语法**

运行: `node -c cli/src/tests/proxy-cache.test.mjs`
预期: 无语法错误

- [ ] **Step 3: 提交**

```bash
git add cli/src/tests/proxy-cache.test.mjs
git commit -m "test(proxy): add cache service tests"
```

---

## Task 20: 创建限流服务测试

**文件:**
- 创建: `cli/src/tests/proxy-rate-limit.test.mjs`

- [ ] **Step 1: 创建限流测试**

创建 `cli/src/tests/proxy-rate-limit.test.mjs`:

```javascript
// cli/src/tests/proxy-rate-limit.test.mjs
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert';
import { SlidingWindowRateLimiter } from '../services/proxy-rate-limit.mjs';
import { ProxyDB } from '../services/proxy-db.mjs';

describe('SlidingWindowRateLimiter', () => {
  let db;
  let limiter;

  before(() => {
    db = new ProxyDB();
    limiter = new SlidingWindowRateLimiter(db, { requestsPerMinute: 5, burst: 2 });
  });

  after(() => {
    db.close();
  });

  test('should allow requests within limit', async () => {
    const result = await limiter.checkLimit('test-client-1');
    assert.strictEqual(result.allowed, true);
  });

  test('should reject requests exceeding limit', async () => {
    const key = 'test-client-2';

    for (let i = 0; i < 5; i++) {
      await limiter.checkLimit(key);
    }

    const result = await limiter.checkLimit(key);
    assert.strictEqual(result.allowed, false);
    assert.ok(result.retryAfter);
  });

  test('should reset rate limit', async () => {
    const key = 'test-client-3';

    await limiter.checkLimit(key);
    await limiter.reset(key);

    const status = await limiter.getStatus(key);
    assert.strictEqual(status.used, 0);
  });

  test('should provide status', async () => {
    await limiter.checkLimit('test-client-4');

    const status = await limiter.getStatus('test-client-4');
    assert.ok(status.used >= 0);
    assert.ok(status.remaining >= 0);
  });
});
```

- [ ] **Step 2: 验证语法**

运行: `node -c cli/src/tests/proxy-rate-limit.test.mjs`
预期: 无语法错误

- [ ] **Step 3: 提交**

```bash
git add cli/src/tests/proxy-rate-limit.test.mjs
git commit -m "test(proxy): add rate limiter tests"
```

---

## Task 21: 创建重试服务测试

**文件:**
- 创建: `cli/src/tests/proxy-retry.test.mjs`

- [ ] **Step 1: 创建重试测试**

创建 `cli/src/tests/proxy-retry.test.mjs`:

```javascript
// cli/src/tests/proxy-retry.test.mjs
import { test, describe } from 'node:test';
import assert from 'node:assert';
import { ProxyRetry } from '../services/proxy-retry.mjs';

describe('ProxyRetry', () => {
  test('should calculate exponential backoff with jitter', () => {
    const retry = new ProxyRetry({ backoffMs: 1000, maxBackoffMs: 60000 });

    const backoff1 = retry.calculateBackoff(0);
    const backoff2 = retry.calculateBackoff(1);
    const backoff3 = retry.calculateBackoff(2);

    assert.ok(backoff1 >= 700 && backoff1 <= 1300);
    assert.ok(backoff2 >= 1400 && backoff2 <= 2600);
    assert.ok(backoff3 >= 2800 && backoff3 <= 5200);
  });

  test('should not exceed max backoff', () => {
    const retry = new ProxyRetry({ backoffMs: 1000, maxBackoffMs: 5000 });

    const backoff = retry.calculateBackoff(10);
    assert.ok(backoff <= 5000);
  });

  test('should retry on retryable status codes', () => {
    const retry = new ProxyRetry({ maxRetries: 3 });

    assert.strictEqual(retry.shouldRetry(null, 429, 0), true);
    assert.strictEqual(retry.shouldRetry(null, 500, 0), true);
    assert.strictEqual(retry.shouldRetry(null, 200, 0), false);
  });

  test('should retry on network errors', () => {
    const retry = new ProxyRetry({ maxRetries: 3 });

    assert.strictEqual(retry.shouldRetry({ code: 'ECONNRESET' }, null, 0), true);
    assert.strictEqual(retry.shouldRetry({ code: 'ETIMEDOUT' }, null, 0), true);
    assert.strictEqual(retry.shouldRetry({ code: 'OTHER' }, null, 0), false);
  });

  test('should stop retrying after max retries', () => {
    const retry = new ProxyRetry({ maxRetries: 2 });

    assert.strictEqual(retry.shouldRetry(null, 500, 1), true);
    assert.strictEqual(retry.shouldRetry(null, 500, 2), false);
  });

  test('should execute with retry on failure', async () => {
    const retry = new ProxyRetry({ maxRetries: 2, backoffMs: 10 });
    let attempts = 0;

    const requestFn = () => {
      attempts++;
      if (attempts < 2) {
        const error = new Error('Temporary failure');
        error.statusCode = 500;
        throw error;
      }
      return { statusCode: 200, body: 'success' };
    };

    const result = await retry.execute(requestFn, 'test-id', null);
    assert.strictEqual(result.statusCode, 200);
    assert.strictEqual(attempts, 2);
  });
});
```

- [ ] **Step 2: 验证语法**

运行: `node -c cli/src/tests/proxy-retry.test.mjs`
预期: 无语法错误

- [ ] **Step 3: 提交**

```bash
git add cli/src/tests/proxy-retry.test.mjs
git commit -m "test(proxy): add retry service tests"
```

---

## Task 22: 创建 Mock 服务测试

**文件:**
- 创建: `cli/src/tests/proxy-mock.test.mjs`

- [ ] **Step 1: 创建 Mock 测试**

创建 `cli/src/tests/proxy-mock.test.mjs`:

```javascript
// cli/src/tests/proxy-mock.test.mjs
import { test, describe } from 'node:test';
import assert from 'node:assert';
import { ProxyMock } from '../services/proxy-mock.mjs';

describe('ProxyMock', () => {
  test('should generate Anthropic message response', async () => {
    const mock = new ProxyMock({ enabled: true, latencyMs: 0 });

    const req = {
      body: { model: 'claude-3-opus', max_tokens: 100 }
    };

    const response = await mock.generateResponse(req, 'https://api.anthropic.com/v1/messages');

    assert.ok(response);
    assert.strictEqual(response.type, 'message');
    assert.strictEqual(response.role, 'assistant');
    assert.ok(response.content);
    assert.ok(response.usage);
  });

  test('should generate OpenAI chat completion response', async () => {
    const mock = new ProxyMock({ enabled: true, latencyMs: 0 });

    const req = {
      body: { model: 'gpt-4', messages: [] }
    };

    const response = await mock.generateResponse(req, 'https://api.openai.com/v1/chat/completions');

    assert.ok(response);
    assert.strictEqual(response.object, 'chat.completion');
    assert.ok(response.choices);
    assert.ok(response.choices[0].message);
  });

  test('should generate error response', async () => {
    const mock = new ProxyMock({ enabled: true, latencyMs: 0 });

    const error = await mock.generateErrorResponse('rate_limit');

    assert.ok(error.error);
    assert.strictEqual(error.error.type, 'rate_limit_error');
  });

  test('should return null when disabled', async () => {
    const mock = new ProxyMock({ enabled: false });

    const response = await mock.generateResponse({}, 'https://api.example.com');

    assert.strictEqual(response, null);
  });
});
```

- [ ] **Step 2: 验证语法**

运行: `node -c cli/src/tests/proxy-mock.test.mjs`
预期: 无语法错误

- [ ] **Step 3: 提交**

```bash
git add cli/src/tests/proxy-mock.test.mjs
git commit -m "test(proxy): add mock service tests"
```

---

## Task 23: 创建集成测试

**文件:**
- 创建: `cli/src/tests/proxy-server.test.mjs`

- [ ] **Step 1: 创建集成测试**

创建 `cli/src/tests/proxy-server.test.mjs`:

```javascript
// cli/src/tests/proxy-server.test.mjs
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert';
import { ProxyServer } from '../services/proxy-server.mjs';

describe('ProxyServer Integration', () => {
  let server;

  before(async () => {
    const config = {
      enabled: true,
      port: 3456,
      mode: 'standalone',
      cache: { enabled: true, ttl: 60, maxSize: 10 },
      rateLimit: { enabled: true, requestsPerMinute: 60, burst: 10 },
      retry: { enabled: false, maxRetries: 0 },
      mock: { enabled: true, latencyMs: 0 },
      logging: { enabled: false },
      timeout: 5000
    };

    server = new ProxyServer(config, 'test-config');
    await server.start();
  });

  after(async () => {
    await server.stop();
  });

  test('should start and listen on port', async () => {
    assert.ok(server.server);
    assert.strictEqual(server.server.listening, true);
  });

  test('should respond to health check', async () => {
    const response = await fetch('http://localhost:3456/health');
    const data = await response.json();

    assert.strictEqual(response.status, 200);
    assert.strictEqual(data.status, 'ok');
  });

  test('should return mock response in mock mode', async () => {
    const response = await fetch('http://localhost:3456/https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'claude-3-opus', max_tokens: 10 })
    });

    const data = await response.json();

    assert.strictEqual(response.status, 200);
    assert.strictEqual(data.type, 'message');
  });

  test('should collect metrics', () => {
    const stats = server.metrics.getStats();

    assert.ok(stats.uptime > 0);
    assert.ok(stats.requests);
    assert.strictEqual(typeof stats.requests.total, 'number');
  });
});
```

- [ ] **Step 2: 验证语法**

运行: `node -c cli/src/tests/proxy-server.test.mjs`
预期: 无语法错误

- [ ] **Step 3: 运行测试**

运行: `cd cli && node --test src/tests/proxy-server.test.mjs`
预期: 测试通过

- [ ] **Step 4: 提交**

```bash
git add cli/src/tests/proxy-server.test.mjs
git commit -m "test(proxy): add integration tests"
```

---

## 验收标准

完成所有任务后，代理服务器应该具备：

1. ✅ 跨平台支持（Windows/Linux/macOS）
2. ✅ HTTP 代理功能（转发 Claude API 请求）
3. ✅ Token 追踪（从响应中提取）
4. ✅ 请求缓存（SQLite 持久化）
5. ✅ 滑动窗口限流
6. ✅ 自动重试（指数退避 + 抖动）
7. ✅ Mock 模式（测试支持）
8. ✅ 请求日志（彩色输出）
9. ✅ 指标收集（百分位数）
10. ✅ 配置验证（Zod schemas）
11. ✅ 安全过滤（敏感数据保护）
12. ✅ CLI 命令完整（start/stop/status/cache/mock）
