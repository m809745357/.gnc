import { ref, onMounted, onUnmounted } from 'vue';

export function useWebSocket(onNotification) {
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
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host;
    const wsUrl = `${protocol}//${host}/ws`;

    try {
      ws.value = new WebSocket(wsUrl);

      ws.value.onopen = () => {
        isConnected.value = true;
        console.log('WebSocket 已连接');
      };

      ws.value.onmessage = (event) => {
        const data = JSON.parse(event.data);

        // 连接确认消息不触发通知回调
        if (data.type === 'connected') return;

        // 调用外部通知处理回调
        if (onNotification) {
          onNotification(data);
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