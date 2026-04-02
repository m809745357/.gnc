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
