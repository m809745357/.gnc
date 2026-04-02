/**
 * Queue Processor Script
 * 定时处理对话统计队列中的待发送记录
 */

const fs = require('fs');
const path = require('path');

// 配置
const CONFIG = {
  apiUrl: 'http://localhost:3000/api/dialogue/dialogue',
  queueFile: path.join(
    process.env.HOME || process.env.USERPROFILE || '.',
    '.gnc',
    'data',
    'dialogue-queue.json'
  ),
  processInterval: 5 * 60 * 1000, // 5 minutes
  maxRetries: 5,
  batchSize: 10
};

/**
 * 加载队列
 */
function loadQueue() {
  try {
    if (fs.existsSync(CONFIG.queueFile)) {
      const data = fs.readFileSync(CONFIG.queueFile, 'utf8');
      const queue = JSON.parse(data);
      console.log(`[Queue Processor] Loaded ${queue.length} items from queue`);
      return queue;
    }
  } catch (error) {
    console.error('[Queue Processor] Failed to load queue:', error.message);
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
    console.error('[Queue Processor] Failed to save queue:', error.message);
  }
}

/**
 * 发送单条记录到 API
 */
async function sendItem(item) {
  try {
    const { timestamp, retry_count, ...data } = item;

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
    if (result.success) {
      console.log(`[Queue Processor] ✓ Sent: ${data.content.substring(0, 30)}...`);
      return true;
    }

    return false;
  } catch (error) {
    console.error(`[Queue Processor] ✗ Failed: ${error.message}`);
    return false;
  }
}

/**
 * 处理队列
 */
async function processQueue() {
  const queue = loadQueue();

  if (queue.length === 0) {
    console.log('[Queue Processor] Queue is empty');
    return { processed: 0, failed: 0, remaining: 0 };
  }

  console.log(`[Queue Processor] Processing ${queue.length} items...`);

  const processed = [];
  const failed = [];

  // 批量处理
  for (let i = 0; i < Math.min(queue.length, CONFIG.batchSize); i++) {
    const item = queue[i];

    // 检查重试次数
    if (item.retry_count >= CONFIG.maxRetries) {
      console.log(`[Queue Processor] ✗ Skipped (max retries): ${item.content.substring(0, 30)}...`);
      failed.push(item);
      continue;
    }

    // 发送到 API
    const success = await sendItem(item);

    if (success) {
      processed.push(item);
    } else {
      // 增加重试计数
      failed.push({
        ...item,
        retry_count: (item.retry_count || 0) + 1
      });
    }

    // 避免请求过快
    await new Promise(resolve => setTimeout(resolve, 500));
  }

  // 保留未处理和失败的项
  const remainingQueue = [
    ...failed,
    ...queue.slice(CONFIG.batchSize)
  ];

  saveQueue(remainingQueue);

  console.log(`[Queue Processor] Processed: ${processed.length}, Failed: ${failed.length}, Remaining: ${remainingQueue.length}`);

  return { processed: processed.length, failed: failed.length, remaining: remainingQueue.length };
}

/**
 * 主函数
 */
async function main() {
  console.log('[Queue Processor] Starting queue processor...');
  console.log(`[Queue Processor] Queue file: ${CONFIG.queueFile}`);
  console.log(`[Queue Processor] API URL: ${CONFIG.apiUrl}`);
  console.log(`[Queue Processor] Process interval: ${CONFIG.processInterval / 1000}s`);
  console.log('');

  // 立即处理一次
  await processQueue();

  // 定时处理
  setInterval(async () => {
    try {
      await processQueue();
    } catch (error) {
      console.error('[Queue Processor] Error in processQueue:', error.message);
      console.error(error.stack);
    }
  }, CONFIG.processInterval);

  // 优雅退出
  process.on('SIGINT', () => {
    console.log('\n[Queue Processor] Received SIGINT, exiting...');
    process.exit(0);
  });

  process.on('SIGTERM', () => {
    console.log('\n[Queue Processor] Received SIGTERM, exiting...');
    process.exit(0);
  });
}

// 如果直接运行此脚本
if (require.main === module) {
  main().catch(error => {
    console.error('[Queue Processor] Fatal error:', error);
    process.exit(1);
  });
}

module.exports = { processQueue };
