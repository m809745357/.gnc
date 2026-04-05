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
      console.log('[useTerminal] 关闭会话:', sessionId);
      await terminalApi.closeSession(sessionId);

      console.log('[useTerminal] 从本地列表移除会话:', sessionId);
      sessions.value = sessions.value.filter(s => s.sessionId !== sessionId);

      // 关闭 WebSocket 连接
      const ws = wsConnections.get(sessionId);
      if (ws) {
        console.log('[useTerminal] 关闭 WebSocket 连接:', sessionId);
        ws.close();
        wsConnections.delete(sessionId);
      }

      if (currentSessionId.value === sessionId) {
        currentSessionId.value = null;
      }

      console.log('[useTerminal] 会话关闭完成:', sessionId);
    } catch (err) {
      error.value = err.message;
      console.error('[useTerminal] 关闭会话失败:', err);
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

    // 关闭所有其他会话的连接（只保留当前会话）
    console.log('[WebSocket] 当前连接数:', wsConnections.size, '切换到会话:', sessionId);
    wsConnections.forEach((ws, id) => {
      if (id !== sessionId) {
        console.log('[WebSocket] 关闭旧连接:', id);
        ws.close();
        wsConnections.delete(id);
      }
    });

    // 如果当前会话已有连接，先关闭
    const existingWs = wsConnections.get(sessionId);
    if (existingWs) {
      console.log('[WebSocket] 关闭当前会话的旧连接:', sessionId);
      existingWs.close();
      wsConnections.delete(sessionId);
    }

    // 开发环境直接连接后端，生产环境使用当前域名
    const wsUrl = import.meta.env.DEV
      ? `ws://localhost:3001/ws/terminal?sessionId=${sessionId}`
      : `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws/terminal?sessionId=${sessionId}`;
    console.log('[WebSocket] 连接到:', wsUrl);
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

    console.log('[useTerminal] 发送输入:', { sessionId, data, wsState: ws?.readyState });

    if (ws && ws.readyState === WebSocket.OPEN) {
      const message = JSON.stringify({
        type: 'input',
        sessionId,
        data,
      });
      console.log('[useTerminal] 发送 WebSocket 消息:', message);
      ws.send(message);
    } else {
      console.error('[useTerminal] WebSocket 未连接或已关闭');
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
