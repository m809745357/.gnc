// cli/src/commands/dialogue.mjs
import fs from 'fs';
import path from 'path';
import { homedir } from 'os';
import { logger } from '../utils/logger.mjs';

const CONFIG = {
  apiUrl: 'http://localhost:3001/api/dialogue/dialogue',
  queueFile: path.join(homedir(), '.gnc', 'data', 'dialogue-queue.json'),
  maxQueueSize: 1000,
  maxRetries: 3,
  retryDelay: 5000
};

/**
 * 从 stdin 读取 hook 数据
 */
function readHookData() {
  return new Promise((resolve) => {
    if (process.stdin.isTTY) {
      resolve({});
      return;
    }

    let data = '';
    const timeout = setTimeout(() => {
      resolve(data.trim() ? JSON.parse(data) : {});
    }, 50);

    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk) => {
      data += chunk;
    });
    process.stdin.on('end', () => {
      clearTimeout(timeout);
      try {
        resolve(data.trim() ? JSON.parse(data) : {});
      } catch {
        resolve({});
      }
    });
  });
}

/**
 * 获取工作区信息
 */
function getWorkspaceInfo(hookData) {
  const cwd = hookData.cwd || process.cwd();
  const workspace = path.basename(cwd);
  const workspaceId = Buffer.from(cwd).toString('base64').substring(0, 32);

  return { workspace, workspace_id: workspaceId, cwd };
}

/**
 * 获取会话 ID
 */
function getSessionId(hookData) {
  if (hookData.session_id) {
    return hookData.session_id;
  }
  const today = new Date().toISOString().split('T')[0];
  return `session-${today}`;
}

/**
 * 获取配置名称
 */
function getConfigName(hookData) {
  return hookData.config_name || 'default';
}

/**
 * 队列操作
 */
function loadQueue() {
  try {
    if (fs.existsSync(CONFIG.queueFile)) {
      logger.debug('加载对话队列');
      return JSON.parse(fs.readFileSync(CONFIG.queueFile, 'utf8'));
    }
  } catch (error) {
    logger.error(`加载队列失败: ${error.message}`);
  }
  return [];
}

function saveQueue(queue) {
  try {
    const dir = path.dirname(CONFIG.queueFile);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(CONFIG.queueFile, JSON.stringify(queue, null, 2));
    logger.debug(`队列已保存 (${queue.length} 项)`);
  } catch (error) {
    logger.error(`保存队列失败: ${error.message}`);
  }
}

function addToQueue(item) {
  const queue = loadQueue();
  if (queue.length >= CONFIG.maxQueueSize) {
    queue.shift();
  }
  queue.push({ ...item, timestamp: new Date().toISOString(), retry_count: 0 });
  saveQueue(queue);
}

/**
 * 发送到 API
 */
async function sendToApi(data, retryCount = 0) {
  try {
    logger.debug(`发送对话记录到 API (重试: ${retryCount})`);
    const response = await fetch(CONFIG.apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(10000)
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    logger.info('对话记录已成功发送');
    return true;
  } catch (error) {
    if (retryCount < CONFIG.maxRetries) {
      logger.warning(`API 请求失败，重试中 (${retryCount + 1}/${CONFIG.maxRetries})`);
      await new Promise(resolve => setTimeout(resolve, CONFIG.retryDelay));
      return sendToApi(data, retryCount + 1);
    }
    logger.error(`API 请求失败: ${error.message}`);
    return false;
  }
}

/**
 * 处理队列
 */
async function processQueue() {
  const queue = loadQueue();
  if (queue.length === 0) {
    logger.debug('队列为空，跳过处理');
    return;
  }

  logger.info(`开始处理队列 (${queue.length} 项)`);
  const failed = [];
  for (const item of queue) {
    const { timestamp, retry_count, ...data } = item;
    const success = await sendToApi(data, 0);
    if (!success) {
      failed.push({ ...item, retry_count: (item.retry_count || 0) + 1 });
    }
  }

  saveQueue(failed);
  if (failed.length > 0) {
    logger.warning(`队列处理完成，失败 ${failed.length}/${queue.length} 项`);
  } else {
    logger.success('队列处理完成，所有项目已成功发送');
  }
}

/**
 * 执行命令
 */
export async function dialogueCommand() {
  try {
    logger.info('对话记录命令启动');
    const hookData = await readHookData();
    const userPrompt = hookData.user_prompt || hookData.content || '';

    if (!userPrompt || typeof userPrompt !== 'string') {
      logger.debug('无有效用户输入，跳过记录');
      logger.flush();
      process.exit(0);
      return;
    }

    const trimmedPrompt = userPrompt.trim();
    if (trimmedPrompt.length === 0 || trimmedPrompt.startsWith('!') || trimmedPrompt.startsWith('/') || trimmedPrompt.length < 2) {
      logger.debug('输入被过滤，跳过记录');
      logger.flush();
      process.exit(0);
      return;
    }

    const requestData = {
      content: trimmedPrompt,
      ...getWorkspaceInfo(hookData),
      session_id: getSessionId(hookData),
      config_name: getConfigName(hookData)
    };

    logger.info(`记录对话: ${requestData.workspace} - ${trimmedPrompt.substring(0, 50)}...`);
    logger.debug(`会话ID: ${requestData.session_id}, 配置: ${requestData.config_name}`);

    // Fire-and-forget: 不等待 API 响应
    sendToApi(requestData).catch(() => {
      logger.warning('API 发送失败，添加到队列');
      addToQueue(requestData);
    });

    logger.flush();
    process.exit(0);
  } catch (error) {
    logger.error(`对话记录错误: ${error.message}`);
    logger.flush();
    process.exit(0);
  }
}
