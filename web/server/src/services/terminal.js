const { TerminalSession } = require('./terminal-session');
const { v4: uuidv4 } = require('uuid');

/**
 * TerminalServer 类
 * 管理 WebSocket 连接和会话路由
 */
class TerminalServer {
  /**
   * @param {WebSocket.Server} wss - WebSocket 服务器实例
   */
  constructor(wss) {
    this.wss = wss;
    this.sessions = new Map(); // sessionId -> TerminalSession

    // WebSocket 连接映射: sessionId -> Set<WebSocket>
    this.connections = new Map();

    this._setupWebSocketHandler();
  }

  /**
   * 设置 WebSocket 处理器
   * @private
   */
  _setupWebSocketHandler() {
    // WebSocket 服务器错误处理
    this.wss.on('error', (error) => {
      console.error('[WebSocket Server] 错误:', error);
    });

    // 监听头部事件（用于调试）
    this.wss.on('headers', (headers, req) => {
      console.log('[WebSocket Server] 握手头部:', headers);
    });

    this.wss.on('connection', (ws, req) => {
      console.log('[WebSocket Server] 收到新连接');
      console.log('  URL:', req.url);
      console.log('  Headers:', JSON.stringify(req.headers, null, 2));

      // 从查询参数获取 sessionId
      const url = new URL(req.url, `http://${req.headers.host}`);
      const sessionId = url.searchParams.get('sessionId');

      console.log('[WebSocket Server] 解析的 sessionId:', sessionId);

      if (!sessionId) {
        ws.send(JSON.stringify({
          type: 'error',
          message: 'Missing sessionId parameter',
          code: 'MISSING_SESSION_ID',
        }));
        ws.close();
        return;
      }

      // 获取或创建会话
      let session = this.sessions.get(sessionId);

      if (!session) {
        ws.send(JSON.stringify({
          type: 'error',
          message: 'Session not found',
          code: 'SESSION_NOT_FOUND',
        }));
        ws.close();
        return;
      }

      // 记录连接
      if (!this.connections.has(sessionId)) {
        this.connections.set(sessionId, new Set());
      }
      this.connections.get(sessionId).add(ws);

      // 监听会话数据，转发到客户端
      const onData = (data) => {
        if (ws.readyState === ws.OPEN) {
          ws.send(JSON.stringify({
            type: 'data',
            sessionId,
            data,
          }));
        }
      };

      // 监听会话关闭
      const onClose = () => {
        if (ws.readyState === ws.OPEN) {
          ws.send(JSON.stringify({
            type: 'session_closed',
            sessionId,
          }));
          ws.close();
        }
      };

      session.on('data', onData);
      session.on('close', onClose);

      // 刷新 PTY 缓存的初始输出（解决 WebSocket 连接前 PTY 输出丢失的问题）
      const bufferedData = session.flush();
      if (bufferedData.length > 0) {
        console.log('[WebSocket Server] 发送缓存数据, 条数:', bufferedData.length);
        bufferedData.forEach((data) => {
          if (ws.readyState === ws.OPEN) {
            ws.send(JSON.stringify({
              type: 'data',
              sessionId,
              data,
            }));
          }
        });
      }

      // 监听 WebSocket 消息
      ws.on('message', (message) => {
        try {
          const msg = JSON.parse(message);
          this._handleMessage(sessionId, msg);
        } catch (error) {
          ws.send(JSON.stringify({
            type: 'error',
            message: 'Invalid JSON',
            code: 'INVALID_JSON',
          }));
        }
      });

      // 监听 WebSocket 关闭
      ws.on('close', () => {
        session.off('data', onData);
        session.off('close', onClose);

        const conns = this.connections.get(sessionId);
        if (conns) {
          conns.delete(ws);
          if (conns.size === 0) {
            this.connections.delete(sessionId);
            // 最后一个客户端断开，标记分离状态以便后续输出被缓存
            session.detach();
          }
        }
      });

      // 发送欢迎消息
      if (ws.readyState === ws.OPEN) {
        ws.send(JSON.stringify({
          type: 'connected',
          sessionId,
        }));
      }
    });
  }

  /**
   * 处理客户端消息
   * @param {string} sessionId - 会话 ID
   * @param {Object} message - 消息对象
   * @private
   */
  _handleMessage(sessionId, message) {
    const session = this.sessions.get(sessionId);

    if (!session) {
      console.log('[TerminalServer] 会话不存在:', sessionId);
      return;
    }

    console.log('[TerminalServer] 收到消息:', message.type, '数据:', message.data ? JSON.stringify(message.data).substring(0, 50) : '无');

    switch (message.type) {
      case 'input':
        if (message.data) {
          console.log('[TerminalServer] 写入数据到 PTY:', message.data);
          session.write(message.data);
        }
        break;

      case 'resize':
        if (message.cols && message.rows) {
          session.resize(message.cols, message.rows);
        }
        break;

      case 'ping':
      case 'pong':
        // 心跳消息，保持连接活跃
        break;

      default:
        // 忽略未知消息类型
        console.log('[TerminalServer] 未知消息类型:', message.type);
        break;
    }
  }

  /**
   * 创建新会话
   * @param {Object} options - 会话选项
   * @returns {TerminalSession}
   */
  createSession(options = {}) {
    const sessionId = uuidv4();
    const session = new TerminalSession(sessionId, options);

    // 监听会话关闭，自动清理
    session.on('close', () => {
      this.sessions.delete(sessionId);
      this._notifySessionClosed(sessionId);
    });

    this.sessions.set(sessionId, session);

    return session;
  }

  /**
   * 获取会话
   * @param {string} sessionId - 会话 ID
   * @returns {TerminalSession|undefined}
   */
  getSession(sessionId) {
    return this.sessions.get(sessionId);
  }

  /**
   * 获取所有会话信息
   * @returns {Array}
   */
  getSessions() {
    return Array.from(this.sessions.values()).map(s => s.toInfo());
  }

  /**
   * 关闭会话
   * @param {string} sessionId - 会话 ID
   * @returns {boolean} - 是否成功关闭
   */
  closeSession(sessionId) {
    const session = this.sessions.get(sessionId);

    if (session) {
      // 销毁会话（会触发 close 事件）
      session.destroy();

      // 确保从 Map 中删除会话（即使事件没有触发）
      if (this.sessions.has(sessionId)) {
        console.log('[TerminalServer] 手动删除会话:', sessionId);
        this.sessions.delete(sessionId);
      }

      // 关闭相关的 WebSocket 连接
      const conns = this.connections.get(sessionId);
      if (conns) {
        conns.forEach(ws => {
          if (ws.readyState === ws.OPEN) {
            ws.send(JSON.stringify({
              type: 'session_closed',
              sessionId,
            }));
            ws.close();
          }
        });
        this.connections.delete(sessionId);
      }

      return true;
    }

    return false;
  }

  /**
   * 重命名会话
   * @param {string} sessionId - 会话 ID
   * @param {string} name - 新名称
   * @returns {boolean} - 是否成功重命名
   */
  renameSession(sessionId, name) {
    const session = this.sessions.get(sessionId);

    if (session) {
      session.name = name;
      return true;
    }

    return false;
  }

  /**
   * 通知所有客户端会话已关闭
   * @param {string} sessionId - 会话 ID
   * @private
   */
  _notifySessionClosed(sessionId) {
    const conns = this.connections.get(sessionId);

    if (conns) {
      const message = JSON.stringify({
        type: 'session_closed',
        sessionId,
      });

      conns.forEach(ws => {
        if (ws.readyState === ws.OPEN) {
          ws.send(message);
        }
      });
    }
  }

  /**
   * 广播会话创建事件
   * @param {TerminalSession} session - 新创建的会话
   */
  broadcastSessionCreated(session) {
    const message = JSON.stringify({
      type: 'session_created',
      session: session.toInfo(),
    });

    this.wss.clients.forEach(ws => {
      if (ws.readyState === ws.OPEN) {
        ws.send(message);
      }
    });
  }

  /**
   * 清理所有会话
   */
  destroy() {
    this.sessions.forEach(session => session.destroy());
    this.sessions.clear();
    this.connections.clear();
  }
}

module.exports = { TerminalServer };
