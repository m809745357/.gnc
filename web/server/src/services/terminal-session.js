const pty = require('node-pty');
const os = require('os');

/**
 * 获取默认 Shell
 */
function getDefaultShell() {
  const platform = os.platform();
  if (platform === 'win32') {
    return 'powershell.exe';
  }
  return process.env.SHELL || '/bin/bash';
}

/**
 * TerminalSession 类
 * 管理单个终端会话的生命周期
 */
class TerminalSession {
  /**
   * @param {string} id - 会话 ID
   * @param {Object} options - 配置选项
   * @param {string} options.shell - Shell 路径（可选）
   * @param {string} options.name - 会话名称（可选）
   * @param {number} options.cols - 列数（默认 80）
   * @param {number} options.rows - 行数（默认 24）
   * @param {number} options.timeout - 超时时间（毫秒，默认 30 分钟）
   */
  constructor(id, options = {}) {
    this.id = id;
    this.name = options.name || `会话 ${Math.floor(Math.random() * 1000)}`;
    this.shell = options.shell || getDefaultShell();
    this.cols = options.cols || 80;
    this.rows = options.rows || 24;
    this.timeout = options.timeout || (30 * 60 * 1000); // 30 分钟

    // 时间戳
    this.createdAt = Date.now();
    this.lastActivity = Date.now();

    // 超时检查定时器
    this._inactivityTimer = null;
    this._setupInactivityCheck();

    // 事件监听器
    this._listeners = {
      data: [],
      close: [],
    };

    // 数据缓存：PTY 在 WebSocket 连接前的输出缓存到这里
    this._dataBuffer = [];
    this._hasClient = false;

    // 滚动历史缓冲区：保存最近的 PTY 输出，用于页面刷新后恢复
    this._scrollback = [];
    this._scrollbackSize = 0;
    this._maxScrollbackSize = 200 * 1024; // 200KB

    // 创建 PTY
    this._createPty();
  }

  /**
   * 创建 PTY 进程
   * @private
   */
  _createPty() {
    try {
      this.pty = pty.spawn(this.shell, [], {
        name: 'xterm-color',
        cols: this.cols,
        rows: this.rows,
        cwd: process.env.HOME || process.env.USERPROFILE || '.',
        env: process.env,
      });

      // 监听 PTY 数据
      this.pty.on('data', (data) => {
        // 持续记录到滚动缓冲区（用于刷新后恢复）
        this._appendToScrollback(data);

        if (this._hasClient) {
          // 有客户端连接，直接分发
          this._emit('data', data);
        } else {
          // 没有客户端，缓存数据
          this._dataBuffer.push(data);
        }
      });

      // 监听 PTY 退出
      this.pty.on('exit', ({ exitCode, signal }) => {
        this._emit('close', { exitCode, signal });
        this.destroy();
      });
    } catch (error) {
      this._emit('close', { error: error.message });
      throw error;
    }
  }

  /**
   * 设置非活动检查定时器
   * @private
   */
  _setupInactivityCheck() {
    this._inactivityTimer = setInterval(() => {
      if (this.isTimedOut()) {
        console.log(`Session ${this.id} timed out, destroying...`);
        this.destroy();
      }
    }, 60000); // 每分钟检查一次
  }

  /**
   * 发射事件
   * @param {string} event - 事件名称
   * @param {*} data - 事件数据
   * @private
   */
  _emit(event, data) {
    const listeners = this._listeners[event] || [];
    listeners.forEach((callback) => callback(data));
  }

  /**
   * 写入数据到 PTY
   * @param {string} data - 输入数据
   */
  write(data) {
    if (this.pty) {
      this.pty.write(data);
      this.lastActivity = Date.now(); // 更新活动时间
    }
  }

  /**
   * 刷新缓存数据，标记有客户端连接
   * WebSocket 连接时调用，返回滚动历史 + 最新缓存数据
   * @returns {string[]} 完整的输出数据数组
   */
  flush() {
    this._hasClient = true;
    const buffer = [...this._scrollback, ...this._dataBuffer];
    this._dataBuffer = [];
    return buffer;
  }

  /**
   * 标记客户端断开，后续 PTY 输出将被缓存
   */
  detach() {
    this._hasClient = false;
  }

  /**
   * 追加数据到滚动缓冲区
   * 超过最大大小时丢弃最早的条目
   * @param {string} data - PTY 输出数据
   * @private
   */
  _appendToScrollback(data) {
    this._scrollback.push(data);
    this._scrollbackSize += data.length;

    // 超过最大大小时丢弃最早的条目
    while (this._scrollbackSize > this._maxScrollbackSize && this._scrollback.length > 1) {
      const removed = this._scrollback.shift();
      this._scrollbackSize -= removed.length;
    }
  }

  /**
   * 调整终端大小
   * @param {number} cols - 列数
   * @param {number} rows - 行数
   */
  resize(cols, rows) {
    if (this.pty) {
      this.pty.resize(cols, rows);
      this.cols = cols;
      this.rows = rows;
    }
  }

  /**
   * 监听事件
   * @param {string} event - 事件名称 ('data', 'close')
   * @param {Function} callback - 回调函数
   */
  on(event, callback) {
    if (this._listeners[event]) {
      this._listeners[event].push(callback);
    }
  }

  /**
   * 移除事件监听
   * @param {string} event - 事件名称
   * @param {Function} callback - 回调函数
   */
  off(event, callback) {
    if (this._listeners[event]) {
      this._listeners[event] = this._listeners[event].filter(cb => cb !== callback);
    }
  }

  /**
   * 检查是否超时
   * @returns {boolean}
   */
  isTimedOut() {
    return (Date.now() - this.lastActivity) > this.timeout;
  }

  /**
   * 销毁会话
   */
  destroy() {
    console.log(`[TerminalSession] 销毁会话: ${this.id}`);

    // 清除定时器
    if (this._inactivityTimer) {
      clearInterval(this._inactivityTimer);
      this._inactivityTimer = null;
    }

    // 杀死 PTY 进程
    if (this.pty) {
      this.pty.kill();
      this.pty = null;
    }

    // 发出关闭事件（在清空监听器之前）
    console.log(`[TerminalSession] 发出关闭事件: ${this.id}`);
    this._emit('close', { exitCode: 0, signal: 'TERM' });

    // 清空监听器
    this._listeners = { data: [], close: [] };
  }

  /**
   * 获取会话信息
   * @returns {Object}
   */
  toInfo() {
    return {
      sessionId: this.id, // 前端期望的字段名是 sessionId
      id: this.id,        // 兼容性：保留 id 字段
      name: this.name,
      shell: this.shell,
      createdAt: new Date(this.createdAt).toISOString(),
      lastActivity: new Date(this.lastActivity).toISOString(),
    };
  }
}

module.exports = { TerminalSession };
