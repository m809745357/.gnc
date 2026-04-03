import { ref, computed, onMounted, onUnmounted } from 'vue';
import { terminalApi } from '@/api/terminal';

/**
 * 终端会话信息
 */
export function useTerminal() {
  // 会话列表
  const sessions = ref([]);
  const currentSessionId = ref(null);
  const loading = ref(false);
  const error = ref(null);

  // WebSocket 连接映射
  const wsConnections = new Map();

  /**
   * 加载会话列表
   */
  async function loadSessions() {
    loading.value = true;
    error.value = null;

    try {
      const data = await terminalApi.getSessions();
      sessions.value = data;
    } catch (err) {
      error.value = err.message;
      console.error('Failed to load sessions:', err);
    } finally {
      loading.value = false;
    }
  }

  /**
   * 创建新会话
   * @param {Object} options - 会话选项
   */
  async function createSession(options = {}) {
    loading.value = true;
    error.value = null;

    try {
      const session = await terminalApi.createSession(options);
      sessions.value.push(session);
      return session;
    } catch (err) {
      error.value = err.message;
      console.error('Failed to create session:', err);
      throw err;
    } finally {
      loading.value = false;
    }
  }

  /**
   * 关闭会话
   * @param {string} sessionId - 会话 ID
   */
  async function closeSession(sessionId) {
    try {
      await terminalApi.closeSession(sessionId);
      sessions.value = sessions.value.filter(s => s.sessionId !== sessionId);

      // 关闭 WebSocket 连接
      const ws = wsConnections.get(sessionId);
      if (ws) {
        ws.close();
        wsConnections.delete(sessionId);
      }

      if (currentSessionId.value === sessionId) {
        currentSessionId.value = null;
      }
    } catch (err) {
      error.value = err.message;
      console.error('Failed to close session:', err);
    }
  }

  /**
   * 重命名会话
   * @param {string} sessionId - 会话 ID
   * @param {string} name - 新名称
   */
  async function renameSession(sessionId, name) {
    try {
      await terminalApi.renameSession(sessionId, name);

      // 更新本地会话列表
      const session = sessions.value.find(s => s.sessionId === sessionId);
      if (session) {
        session.name = name;
      }
    } catch (err) {
      error.value = err.message;
      console.error('Failed to rename session:', err);
    }
  }

  /**
   * 建立 WebSocket 连接
   * @param {string} sessionId - 会话 ID
   * @param {Object} handlers - 事件处理器
   * @param {Function} handlers.onData - 数据处理器
   * @param {Function} handlers.onClose - 关闭处理器
   * @param {Function} handlers.onError - 错误处理器
   */
  function connect(sessionId, handlers = {}) {
    const { onData, onClose, onError } = handlers;

    // 如果已存在连接，先关闭
    const existingWs = wsConnections.get(sessionId);
    if (existingWs) {
      existingWs.close();
    }

    const wsUrl = `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/terminal?sessionId=${sessionId}`;
    const ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      console.log(`WebSocket connected to session ${sessionId}`);
    };

    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);

        switch (message.type) {
          case 'data':
            if (onData && message.data) {
              onData(message.data);
            }
            break;
          case 'session_closed':
            if (onClose) {
              onClose(message);
            }
            break;
          case 'error':
            if (onError) {
              onError(message);
            }
            break;
          case 'connected':
            console.log('Connected to terminal session');
            break;
        }
      } catch (err) {
        console.error('Failed to parse WebSocket message:', err);
      }
    };

    ws.onerror = (err) => {
      console.error('WebSocket error:', err);
      if (onError) {
        onError(err);
      }
    };

    ws.onclose = () => {
      console.log(`WebSocket disconnected from session ${sessionId}`);
      wsConnections.delete(sessionId);
    };

    wsConnections.set(sessionId, ws);
    return ws;
  }

  /**
   * 向终端发送数据
   * @param {string} sessionId - 会话 ID
   * @param {string} data - 输入数据
   */
  function sendInput(sessionId, data) {
    const ws = wsConnections.get(sessionId);

    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({
        type: 'input',
        sessionId,
        data,
      }));
    }
  }

  /**
   * 调整终端大小
   * @param {string} sessionId - 会话 ID
   * @param {number} cols - 列数
   * @param {number} rows - 行数
   */
  function resize(sessionId, cols, rows) {
    const ws = wsConnections.get(sessionId);

    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({
        type: 'resize',
        sessionId,
        cols,
        rows,
      }));
    }
  }

  /**
   * 获取当前会话
   */
  const currentSession = computed(() => {
    if (!currentSessionId.value) return null;
    return sessions.value.find(s => s.sessionId === currentSessionId.value);
  });

  // 组件挂载时加载会话列表
  onMounted(() => {
    loadSessions();
  });

  // 组件卸载时关闭所有 WebSocket 连接
  onUnmounted(() => {
    wsConnections.forEach(ws => ws.close());
    wsConnections.clear();
  });

  return {
    // 状态
    sessions,
    currentSession,
    currentSessionId,
    loading,
    error,

    // 方法
    loadSessions,
    createSession,
    closeSession,
    renameSession,
    connect,
    sendInput,
    resize,
    setCurrentSession: (id) => { currentSessionId.value = id; },
  };
}
