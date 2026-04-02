#!/usr/bin/env node
/**
 * GNC Dialogue Tracker Hook
 * 捕获用户输入并发送到 GNC API 进行统计分析
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 配置
const CONFIG = {
  apiUrl: 'http://localhost:3000/api/dialogue/dialogue',
  queueFile: path.join(process.env.HOME || process.env.USERPROFILE || '.', '.gnc', 'data', 'dialogue-queue.json'),
  maxQueueSize: 1000,
  maxRetries: 3,
  retryDelay: 5000 // 5 seconds
};

/**
 * 从 stdin 读取 hook 数据
 */
async function readHookData() {
  return new Promise((resolve) => {
    let data = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk) => {
      data += chunk;
    });
    process.stdin.on('end', () => {
      try {
        const hookData = data.trim() ? JSON.parse(data) : {};
        resolve(hookData);
      } catch (error) {
        console.error('[GNC Dialogue Tracker] Failed to parse hook data:', error.message);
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

  return {
    workspace,
    workspace_id: workspaceId,
    cwd
  };
}

/**
 * 获取会话 ID
 */
function getSessionId(hookData) {
  // 使用环境变量或时间戳生成会话 ID
  if (hookData.session_id) {
    return hookData.session_id;
  }

  // 生成基于日期的会话 ID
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
 * 加载队列
 */
function loadQueue() {
  try {
    if (fs.existsSync(CONFIG.queueFile)) {
      const data = fs.readFileSync(CONFIG.queueFile, 'utf8');
      return JSON.parse(data);
    }
  } catch (error) {
    console.error('[GNC Dialogue Tracker] Failed to load queue:', error.message);
  }
  return [];
}

/**
 * 保存队列
 */
function saveQueue(queue) {
  try {
    const dir = path.dirname(CONFIG.queueFile);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(CONFIG.queueFile, JSON.stringify(queue, null, 2));
  } catch (error) {
    console.error('[GNC Dialogue Tracker] Failed to save queue:', error.message);
  }
}

/**
 * 添加到队列
 */
function addToQueue(item) {
  const queue = loadQueue();

  // 检查队列大小
  if (queue.length >= CONFIG.maxQueueSize) {
    // 移除最旧的项
    queue.shift();
  }

  queue.push({
    ...item,
    timestamp: new Date().toISOString(),
    retry_count: 0
  });

  saveQueue(queue);
  console.log('[GNC Dialogue Tracker] Added to queue (size:', queue.length + ')');
}

/**
 * 发送到 API
 */
async function sendToApi(data, retryCount = 0) {
  try {
    const response = await fetch(CONFIG.apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(10000) // 10 second timeout
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const result = await response.json();
    return result.success;
  } catch (error) {
    console.error('[GNC Dialogue Tracker] API error:', error.message);

    // 重试逻辑
    if (retryCount < CONFIG.maxRetries) {
      console.log(`[GNC Dialogue Tracker] Retrying (${retryCount + 1}/${CONFIG.maxRetries})...`);
      await new Promise(resolve => setTimeout(resolve, CONFIG.retryDelay));
      return sendToApi(data, retryCount + 1);
    }

    return false;
  }
}

/**
 * 处理队列
 */
async function processQueue() {
  const queue = loadQueue();
  if (queue.length === 0) {
    return;
  }

  console.log(`[GNC Dialogue Tracker] Processing queue (${queue.length} items)...`);

  const processed = [];
  const failed = [];

  for (const item of queue) {
    const { timestamp, retry_count, ...data } = item;
    const success = await sendToApi(data, 0);

    if (success) {
      processed.push(item);
    } else {
      // 增加重试计数
      failed.push({
        ...item,
        retry_count: (item.retry_count || 0) + 1
      });
    }
  }

  // 更新队列（只保留失败的项）
  if (processed.length > 0) {
    console.log(`[GNC Dialogue Tracker] Processed ${processed.length} items`);
  }

  if (failed.length > 0) {
    console.log(`[GNC Dialogue Tracker] ${failed.length} items failed, keeping in queue`);
    saveQueue(failed);
  } else {
    // 清空队列
    saveQueue([]);
  }
}

/**
 * 主函数
 */
async function main() {
  try {
    // 读取 hook 数据
    const hookData = await readHookData();

    // 检查是否有用户输入内容
    const userPrompt = hookData.user_prompt || hookData.content || '';
    if (!userPrompt || typeof userPrompt !== 'string') {
      // 没有用户输入，尝试处理队列
      await processQueue();
      return;
    }

    // 跳过空输入
    const trimmedPrompt = userPrompt.trim();
    if (trimmedPrompt.length === 0) {
      await processQueue();
      return;
    }

    // 跳过系统指令
    if (trimmedPrompt.startsWith('!') || trimmedPrompt.startsWith('/')) {
      await processQueue();
      return;
    }

    // 跳过太短的输入（少于2个字符）
    if (trimmedPrompt.length < 2) {
      await processQueue();
      return;
    }

    // 构建请求数据
    const requestData = {
      content: trimmedPrompt,
      ...getWorkspaceInfo(hookData),
      session_id: getSessionId(hookData),
      config_name: getConfigName(hookData)
    };

    // 先尝试处理队列
    await processQueue();

    // 发送当前输入
    const success = await sendToApi(requestData);

    if (!success) {
      // 添加到队列
      addToQueue(requestData);
    } else {
      console.log('[GNC Dialogue Tracker] Recorded successfully');
    }
  } catch (error) {
    console.error('[GNC Dialogue Tracker] Error:', error.message);
    console.error(error.stack);
  }
}

// 运行主函数
main().catch(console.error);
