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
