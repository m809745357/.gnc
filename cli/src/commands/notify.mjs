// cli/src/commands/notify.mjs
import notifier from 'node-notifier';
import { logger } from '../utils/logger.mjs';

/**
 * 获取通知标签
 */
function getNotificationLabel(eventType) {
  const labels = {
    'Notification': '[通知]',
    'Stop': '[完成]',
    'Start': '[启动]',
    'Error': '[错误]',
    'Warning': '[警告]',
    'Success': '[成功]',
    'Info': '[信息]',
    'TaskComplete': '[任务完成]',
    'AgentComplete': '[代理完成]',
    'ToolSuccess': '[工具成功]',
    'ToolError': '[工具失败]'
  };
  return labels[eventType] || '[通知]';
}

/**
 * 获取默认消息
 */
function getDefaultMessage(eventType) {
  const messages = {
    'Notification': 'Notification received',
    'Stop': 'Task completed',
    'Start': 'Task started',
    'Error': 'An error occurred',
    'Warning': 'Warning',
    'Success': 'Operation successful',
    'TaskComplete': 'Task completed successfully',
    'AgentComplete': 'Agent finished'
  };
  return messages[eventType] || eventType || 'Notification';
}

/**
 * 显示系统通知
 */
function showNotification(title, message) {
  return new Promise((resolve) => {
    logger.info(`显示系统通知: ${title} - ${message}`);
    notifier.notify(
      {
        title,
        message,
        sound: false,
        wait: false
      },
      (error, response) => {
        if (error) {
          logger.error(`通知显示失败: ${error.message}`);
          resolve(false);
        } else {
          logger.success('系统通知已显示');
          resolve(true);
        }
      }
    );
  });
}

/**
 * 发送通知到 API
 */
async function sendToApi(type, workspace, message) {
  try {
    logger.debug(`发送通知到 API: ${type}`);
    const notification = {
      type,
      workspace,
      timestamp: Date.now(),
      message
    };

    const response = await fetch(`${API_BASE_URL}/api/notifications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(notification),
      signal: AbortSignal.timeout(1000) // 1秒超时
    });

    if (response.ok) {
      logger.info('API 通知已发送');
    } else {
      logger.warning('API 通知发送失败');
    }
  } catch (error) {
    // API 调用失败不影响主流程
    logger.warning('API 通知已跳过（网络错误）');
  }
}

/**
 * 从 stdin 读取数据
 */
function readStdin() {
  return new Promise((resolve) => {
    if (process.stdin.isTTY) {
      resolve('');
      return;
    }

    const chunks = [];
    let finished = false;

    const finish = () => {
      if (finished) return;
      finished = true;
      process.stdin.pause();
      process.stdin.removeAllListeners('data');
      process.stdin.removeAllListeners('end');
      process.stdin.removeAllListeners('error');
      resolve(chunks.join(''));
    };

    process.stdin.resume();
    process.stdin.setEncoding('utf8');

    process.stdin.on('data', (chunk) => {
      if (!finished) chunks.push(chunk);
    });

    process.stdin.once('end', finish);
    process.stdin.once('error', finish);

    // 短暂超时确保不会一直等待
    setTimeout(finish, 50);
  });
}

/**
 * 执行通知命令
 */
export function notifyCommand(options = {}) {
  logger.info('通知命令启动');

  let event = null;
  let message = null;
  let workspace = null;

  // 从 stdin 读取 JSON 数据（同步方式）
  try {
    let stdinData = '';
    if (!process.stdin.isTTY) {
      const chunk = Buffer.from(process.stdin.read() || '');
      stdinData = chunk.toString();
    }

    if (stdinData.trim()) {
      logger.info('从 stdin 读取数据');
      const hookData = JSON.parse(stdinData);
      event = hookData.hook_event_name || null;
      message = hookData.message || null;
      workspace = hookData.cwd || null;
      logger.debug(`Hook数据: event=${event}, message=${message}, workspace=${workspace}`);
    }
  } catch (error) {
    logger.warning(`JSON 解析失败: ${error.message}`);
  }

  // 支持命令行参数
  if (options.type) {
    event = options.type;
    logger.debug(`使用命令行参数 type: ${event}`);
  }
  if (options.message) {
    message = options.message;
    logger.debug(`使用命令行参数 message: ${message}`);
  }
  if (options.workspace) {
    workspace = options.workspace;
    logger.debug(`使用命令行参数 workspace: ${workspace}`);
  }

  // 确定最终消息内容
  const finalMessage = message || getDefaultMessage(event);

  // 显示系统通知
  const label = getNotificationLabel(event);
  const title = event ? `GNC ${label}` : 'GNC Notification';

  logger.info(`发送通知: ${title} - ${finalMessage}`);

  notifier.notify(
    {
      title,
      message: finalMessage,
      sound: false,
      wait: false
    },
    (error, response) => {
      if (error) {
        logger.error(`通知显示失败: ${error.message}`);
        logger.flush();
        process.exit(1);
      } else {
        logger.success('系统通知已显示');
        logger.debug(`通知响应: ${JSON.stringify(response)}`);
        logger.flush();
        process.exit(0);
      }
    }
  );
}
