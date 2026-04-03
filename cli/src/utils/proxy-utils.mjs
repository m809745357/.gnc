// cli/src/utils/proxy-utils.mjs
import crypto from 'crypto';

/**
 * 解析代理 URL，提取配置名、工作区和真实 API 地址
 * URL 格式: /{config_name}/{workspace}/base64/{api_url}
 * 或直接: /api/* (透明转发，使用默认配置)
 */
export function parseProxyUrl(reqUrl) {
  try {
    if (!reqUrl || typeof reqUrl !== 'string') {
      return null;
    }

    const segments = reqUrl.substring(1).split('/');

    // 处理 /api/* 路径 - 透明转发
    if (segments[0] === 'api') {
      const pathParts = segments.slice(1).filter(s => s.length > 0);
      const path = pathParts.join('/');

      // 确保生成的 URL 有效
      if (!path) {
        return null;
      }

      // 检查是否为本地 API 路径（不代理到上游）
      const localApiPaths = ['notifications', 'config', 'workspace', 'dialogue', 'stats', 'budget'];
      const firstPathPart = pathParts[0];

      if (localApiPaths.includes(firstPathPart)) {
        // 本地 API 路径，标记为 localApi
        return {
          configName: 'default',
          workspace: 'unknown',
          sessionId: 'unknown',
          apiUrl: 'https://' + path,
          transparent: true,
          localApi: true  // 标记为本地 API
        };
      }

      return {
        configName: 'default',
        workspace: 'unknown',
        sessionId: 'unknown',
        apiUrl: 'https://' + path,
        transparent: true
      };
    }

    if (segments.length < 3) {
      return null;
    }

    const gncConfig = segments[0];
    const gncWorkspace = 'unknown';
    const sessionId = 'unknown';

    // 处理 base64 编码的工作区
    if (segments.length >= 3 && segments[2] === 'base64') {
      try {
        const workspaceBytes = Buffer.from(segments[1], 'base64');
        gncWorkspace = workspaceBytes.toString('utf-8');
      } catch {
        // 解码失败，使用原始值
      }

      // URL 部分从 segments[3] 开始
      // 例如: /glm-pro/ZGVmYXVsdA==/base64/https://open.bigmodel.cn/api/anthropic
      // segments[3] = 'https:', segments[4] = '', segments[5] = 'open.bigmodel.cn', ...
      if (segments.length > 3) {
        // 直接从原始 URL 提取 API URL 部分
        // 找到 '/base64/' 后面的部分
        const base64Index = reqUrl.indexOf('/base64/');
        if (base64Index !== -1) {
          let apiUrlPart = reqUrl.substring(base64Index + 8); // 跳过 '/base64/' (8个字符)

          // 处理 URL 协议
          // 检查是否已经有完整的协议（https:// 或 http://）
          if (apiUrlPart.startsWith('https://') || apiUrlPart.startsWith('http://')) {
            // 已经有完整协议，直接使用
            // 什么都不做
          } else if (apiUrlPart.startsWith('https:') || apiUrlPart.startsWith('http:')) {
            // 有协议但没有 //，添加 //
            apiUrlPart = apiUrlPart.replace(/^https:/, 'https://').replace(/^http:/, 'http://');
          } else if (!apiUrlPart.startsWith('http')) {
            // 没有协议，添加 https://
            apiUrlPart = 'https://' + apiUrlPart;
          }

          // 验证构建的 URL
          if (apiUrlPart.length >= 15 && !apiUrlPart.includes(':///')) {
            return {
              configName: gncConfig,
              workspace: gncWorkspace,
              sessionId,
              apiUrl: apiUrlPart
            };
          } else {
            console.error('[parseProxyUrl] Constructed URL failed validation:', { apiUrlPart, length: apiUrlPart.length });
            return null;
          }
        }
      }
    }

    // 如果不是 base64 模式或处理失败，返回 null
    return null;
  } catch (error) {
    console.error('[parseProxyUrl] Exception:', error.message, { reqUrl });
    return null;
  }
}

/**
 * 生成缓存键（排除敏感头部）
 */
export function generateCacheKey(method, url, headers, body) {
  // 确保必需参数存在
  const safeMethod = method || 'GET';
  const safeUrl = url || '';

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

  try {
    // 生成最终缓存键
    return crypto.createHash('sha256')
      .update(safeMethod)
      .update(safeUrl)
      .update(JSON.stringify(relevantHeaders))
      .update(bodyHash)
      .digest('hex');
  } catch (error) {
    // 如果哈希失败，返回一个后备键
    return `fallback_${Date.now()}_${Math.random()}`;
  }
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
