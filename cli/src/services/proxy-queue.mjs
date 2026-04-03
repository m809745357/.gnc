// cli/src/services/proxy-queue.mjs
import { getPool } from './mysql-pool.mjs';
import { TokenExtractor } from './token-extractor.mjs';
import { join } from 'path';
import { homedir } from 'os';
import { existsSync, mkdirSync, appendFileSync } from 'fs';

// 日志文件路径
const LOG_DIR = join(homedir(), '.gnc', 'logs');
const LOG_FILE = join(LOG_DIR, 'queue.log');

/**
 * 确保日志目录存在
 */
function ensureLogDir() {
  if (!existsSync(LOG_DIR)) {
    mkdirSync(LOG_DIR, { recursive: true });
  }
}

/**
 * 写入日志到文件
 */
function writeLog(message) {
  try {
    ensureLogDir();
    const timestamp = new Date().toISOString();
    appendFileSync(LOG_FILE, `[${timestamp}] ${message}\n`);
  } catch (error) {
    // 忽略写入错误
  }
}

/**
 * 异步队列（带持久化）- MySQL 版本
 */
export class ProxyQueue {
  constructor(db, options = {}) {
    this.db = db;
    this.pool = getPool();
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

    const msg = '[Queue] Started processing queue';
    console.log(msg);
    writeLog(msg);
  }

  /**
   * 恢复未完成的任务
   */
  async recoverPendingTasks() {
    try {
      const [rows] = await this.pool.execute(
        'SELECT * FROM proxy_queue_tasks WHERE status = ?',
        ['pending']
      );

      if (rows && rows.length > 0) {
        for (const task of rows) {
          const payload = JSON.parse(task.payload);
          this.queue.push({
            id: task.id,
            task: payload,
            resolve: null,
            reject: null
          });
        }

        const msg = `[Queue] Recovered ${rows.length} pending tasks`;
        console.log(msg);
        writeLog(msg);
      }
    } catch (error) {
      // 表不存在或其他错误，忽略
      if (error.code === 'ER_NO_SUCH_TABLE') {
        const msg = '[Queue] Queue table not found, skipping recovery';
        console.log(msg);
        writeLog(msg);
      } else {
        const errMsg = `[Queue] Recovery error: ${error.message}`;
        console.error(errMsg);
        writeLog(errMsg);
      }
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
      // 验证任务对象
      if (!task || typeof task !== 'object') {
        return reject(new Error('Invalid task: task must be an object'));
      }

      if (!task.type || typeof task.type !== 'string') {
        const errMsg = `[Queue] Invalid task object: ${JSON.stringify(task)}`;
        console.error(errMsg);
        writeLog(errMsg);
        return reject(new Error('Invalid task: task.type is required and must be a string'));
      }

      const payload = JSON.stringify(task);
      const now = Date.now();

      try {
        // 写入持久化存储
        const [result] = await this.pool.execute(
          'INSERT INTO proxy_queue_tasks (task_type, payload, status, created_at) VALUES (?, ?, ?, ?)',
          [task.type, payload, 'pending', now]
        );

        const taskId = result.insertId;

        // 加入内存队列
        this.queue.push({
          taskId,
          task,
          resolve,
          reject
        });

        // 触发处理
        this.processQueue();

        const msg = `[Queue] Task enqueued: ${task.type} (ID: ${taskId})`;
        writeLog(msg);

        resolve();
      } catch (error) {
        const errMsg = `[Queue] Insert error: ${error.message}`;
        console.error(errMsg);
        writeLog(errMsg);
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
        const errMsg = `[Queue] Task ${taskData.taskId} error: ${error.message}`;
        console.error(errMsg);
        writeLog(errMsg);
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
      await this.pool.execute(
        'UPDATE proxy_queue_tasks SET status = ?, started_at = ? WHERE id = ?',
        ['processing', Date.now(), taskId]
      );

      // 处理任务
      await this.handleTask(task);

      // 更新状态为完成
      await this.pool.execute(
        'UPDATE proxy_queue_tasks SET status = ?, completed_at = ? WHERE id = ?',
        ['completed', Date.now(), taskId]
      );

      const msg = `[Queue] ✓ Task ${taskId} completed`;
      writeLog(msg);

      taskData.resolve?.();
    } catch (error) {
      // 更新状态为失败
      await this.pool.execute(
        'UPDATE proxy_queue_tasks SET status = ?, error_message = ?, completed_at = ? WHERE id = ?',
        ['failed', error.message, Date.now(), taskId]
      );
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
   * 提取 Token 并写入数据库
   */
  async extractTokens(task) {
    try {
      const { response, configName, workspace, sessionId } = task;

      const msg = `[Queue] Processing token extraction task: config=${configName}, workspace=${workspace}, hasResponse=${!!response}, hasBody=${!!response?.response_body}`;
      console.log(msg);
      writeLog(msg);

      if (!response || !response.response_body) {
        const skipMsg = '[Queue] Skipping token extraction: no response body';
        console.log(skipMsg);
        writeLog(skipMsg);
        return;
      }

      // 解析 Token
      const tokenData = TokenExtractor.extract({
        url: response.url,
        response_body: response.response_body
      });

      if (!tokenData) {
        const noDataMsg = '[Queue] No token data found in response';
        console.log(noDataMsg);
        writeLog(noDataMsg);
        return;
      }

      // 准备写入数据
      // 优先使用 response 中传递的 model_name，其次使用解析的 model
      const modelName = response.model_name || tokenData.model || 'unknown';
      const workspaceId = workspace || 'default';
      const inputTokens = tokenData.input_tokens || 0;
      const outputTokens = tokenData.output_tokens || 0;
      const totalTokens = tokenData.total_tokens || (inputTokens + outputTokens);

      const tokenMsg = `[Queue] Extracted tokens: config=${configName}, workspace=${workspaceId}, model=${modelName}, input=${inputTokens}, output=${outputTokens}, total=${totalTokens}, session=${sessionId?.substring(0, 8)}...`;
      console.log(tokenMsg);
      writeLog(tokenMsg);

      // 写入数据库
      await this.pool.execute(
        `INSERT INTO token_usage (
          workspace_id, config_name, model_name, session_id,
          input_tokens, output_tokens, total_tokens,
          event_type
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          workspaceId,
          configName,
          modelName,
          sessionId || null,
          inputTokens,
          outputTokens,
          totalTokens,
          'api_call'
        ]
      );

      const successMsg = '[Queue] ✓ Token usage recorded to database';
      console.log(successMsg);
      writeLog(successMsg);
    } catch (error) {
      const errMsg = `[Queue] Token extraction error: ${error.message}`;
      console.error(errMsg);
      writeLog(errMsg);
      // 不抛出错误，避免影响队列处理
    }
  }

  /**
   * 停止工作池
   */
  async stopWorkers() {
    this.running = false;

    const msg = '[Queue] Stopping workers...';
    console.log(msg);
    writeLog(msg);

    // 等待所有处理中的任务完成
    while (this.processing.size > 0) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    const doneMsg = '[Queue] All workers stopped';
    console.log(doneMsg);
    writeLog(doneMsg);
  }
}
