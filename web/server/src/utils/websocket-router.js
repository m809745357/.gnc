const WebSocket = require('ws');
const url = require('url');

/**
 * 创建一个支持多路径的 WebSocket 路由器
 * @param {http.Server} server - HTTP 服务器实例
 */
function createWebSocketRouter(server) {
  const routers = new Map();

  const wss = new WebSocket.Server({ noServer: true });

  // 处理 HTTP 服务器的升级事件
  server.on('upgrade', (request, socket, head) => {
    const { pathname } = url.parse(request.url);

    // 查找匹配的路由
    const handler = routers.get(pathname);

    if (handler) {
      wss.handleUpgrade(request, socket, head, (ws) => {
        handler(ws, request);
      });
    } else {
      // 没有匹配的路由，销毁套接字
      socket.destroy();
    }
  });

  return {
    /**
     * 注册路径处理器
     * @param {string} path - WebSocket 路径
     * @param {Function} handler - 连接处理函数
     */
    register(path, handler) {
      routers.set(path, handler);
    },

    /**
     * 获取 WebSocket 服务器实例
     */
    getServer() {
      return wss;
    }
  };
}

module.exports = { createWebSocketRouter };
