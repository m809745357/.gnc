// cli/src/services/proxy-queue.mjs

/**
 * 异步队列（带持久化）
 */
export class ProxyQueue {
  constructor(db, options = {}) {
    this.db = db;
    this.concurrency = options.concurrency || 5;
    this.queue = [];
    this.processing = new Set();
    this.running = false;
  }

  /**
   * 启动工作池
   */
  async startWorkers() {
    this.running = true;

    // 启动时恢复未完成的任务
    await this.recoverPendingTasks();

    // 启动处理循环
    this.startProcessingLoop();

    console.log(`[Queue] Started processing queue`);
  }

  /**
   * 恢复未完成的任务
   */
  async recoverPendingTasks() {
    try {
      const pendingTasks = this.db.db.prepare('SELECT * FROM proxy_queue_tasks WHERE status = ?').all('pending');

      for (const task of pendingTasks) {
        const payload = JSON.parse(task.payload);
        this.queue.push({
          id: task.id,
          ...payload
        });
      }

      if (pendingTasks.length > 0) {
        console.log(`[Queue] Recovered ${pendingTasks.length} pending tasks`);
      }
    } catch (error) {
      console.error('[Queue] Recovery error:', error.message);
    }
  }

  /**
   * 启动处理循环
   */
  startProcessingLoop() {
    setInterval(() => {
      this.processQueue();
    }, 1000);
  }

  /**
   * 添加任务到队列（带持久化）
   */
  async enqueue(task) {
    return new Promise(async (resolve, reject) => {
      const payload = JSON.stringify(task);

      try {
        // 1. 先写入持久化存储
        const result = this.db.db.prepare('INSERT INTO proxy_queue_tasks (task_type, payload, status, created_at) VALUES (?, ?, ?, ?)').run(
          task.type,
          payload,
          'pending',
          Date.now()
        );

        const taskId = result.lastInsertRowid;

        // 2. 再加入内存队列
        this.queue.push({
          taskId,
          task,
          resolve,
          reject
        });

        // 触发处理
        this.processQueue();
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * 处理队列
   */
  async processQueue() {
    if (!this.running || this.queue.length === 0) return;

    // 检查并发限制
    while (this.queue.length > 0 && this.processing.size < this.concurrency) {
      const taskData = this.queue.shift();
      if (!taskData) break;

      // 标记为处理中
      this.processing.add(taskData.taskId);

      // 异步处理任务
      this.processTask(taskData).catch(error => {
        console.error('[Queue] Task error:', error.message);
        taskData.reject?.(error);
      }).finally(() => {
        this.processing.delete(taskData.taskId);
      });
    }
  }

  /**
   * 处理单个任务
   */
  async processTask(taskData) {
    const { taskId, task } = taskData;

    try {
      // 更新状态为处理中
      this.db.db.prepare('UPDATE proxy_queue_tasks SET status = ?, started_at = ? WHERE id = ?').run('processing', Date.now(), taskId);

      // 处理任务
      await this.handleTask(task);

      // 更新状态为完成
      this.db.db.prepare('UPDATE proxy_queue_tasks SET status = ?, completed_at = ? WHERE id = ?').run('completed', Date.now(), taskId);

      taskData.resolve?.();
    } catch (error) {
      // 更新状态为失败
      this.db.db.prepare('UPDATE proxy_queue_tasks SET status = ?, error_message = ?, completed_at = ? WHERE id = ?').run('failed', error.message, Date.now(), taskId);
      throw error;
    }
  }

  /**
   * 处理任务
   */
  async handleTask(task) {
    // Token 提取任务
    if (task.type === 'token_extraction') {
      await this.extractTokens(task);
    }
  }

  /**
   * 提取 Token
   */
  async extractTokens(task) {
    // TODO: 实现 Token 提取逻辑
    console.log('[Queue] Processing token extraction:', task.configName, task.workspace);
  }

  /**
   * 停止工作池
   */
  async stopWorkers() {
    this.running = false;

    // 等待所有处理中的任务完成
    while (this.processing.size > 0) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }
}
