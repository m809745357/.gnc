const WebSocket = require('ws');

let wssInstance = null;

function initWebSocket(server) {
  wssInstance = new WebSocket.Server({ server, path: '/ws' });

  wssInstance.on('connection', (ws) => {
    ws.isAlive = true;

    ws.on('pong', () => { ws.isAlive = true; });

    ws.on('close', () => {
      // 连接关闭时无需额外处理，心跳检测会自动清理
    });

    // 发送连接确认
    ws.send(JSON.stringify({ type: 'connected', message: 'WebSocket 连接成功' }));
  });

  // 心跳检测（30秒间隔）
  const heartbeatInterval = setInterval(() => {
    wssInstance.clients.forEach(ws => {
      if (!ws.isAlive) {
        return ws.terminate();
      }
      ws.isAlive = false;
      ws.ping();
    });
  }, 30000);

  // 服务器关闭时清理
  wssInstance.on('close', () => {
    clearInterval(heartbeatInterval);
  });

  return wssInstance;
}

function getWss() {
  return { wss: wssInstance };
}

module.exports = {
  initWebSocket,
  getWss
};