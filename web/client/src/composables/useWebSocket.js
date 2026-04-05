import { ref, onMounted, onUnmounted } from 'vue';

export function useWebSocket(options = {}) {
  const {
    onNotification = null,
    onTokenUpdate = null
  } = options;

  const ws = ref(null);
  const isConnected = ref(false);
  let reconnectTimer = null;

  function connect() {
    // 清理重连定时器
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }

    // 构建 WebSocket URL
    // 开发环境直接连接后端，生产环境使用当前域名
    const wsUrl = import.meta.env.DEV
      ? `ws://localhost:3001/ws/notify`
      : `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws/notify`;

    try {
      ws.value = new WebSocket(wsUrl);

      ws.value.onopen = () => {
        isConnected.value = true;
        console.log('WebSocket 已连接');
      };

      ws.value.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);

          // 连接确认消息
          if (data.type === 'connected') {
            console.log('WebSocket 连接确认:', data.message);
            return;
          }

          // Token 更新消息
          if (data.type === 'token-update') {
            if (onTokenUpdate) {
              onTokenUpdate(data.data);
            }
            return;
          }

          // 通知消息（兼容旧逻辑）
          if (onNotification) {
            onNotification(data);
          }
        } catch (err) {
          console.error('WebSocket 消息解析失败:', err);
        }
      };

      ws.value.onerror = (err) => {
        console.error('WebSocket 错误:', err);
      };

      ws.value.onclose = () => {
        isConnected.value = false;
        ws.value = null;
        console.log('WebSocket 已断开，3秒后重连');
        // 自动重连
        reconnectTimer = setTimeout(connect, 3000);
      };
    } catch (err) {
      console.error('WebSocket 连接失败:', err);
      reconnectTimer = setTimeout(connect, 3000);
    }
  }

  onMounted(connect);

  onUnmounted(() => {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
    }
    if (ws.value) {
      ws.value.close();
    }
  });

  return { isConnected, reconnect: connect };
}
