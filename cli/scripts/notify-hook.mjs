#!/usr/bin/env node
/**
 * GNC Notification Hook
 * 接收 Claude Code 通知事件并显示系统通知
 */

// 动态导入 node-notifier（从 CLI 的 node_modules）
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const notifier = require('node-notifier');

import { appendFile } from 'fs/promises';
import { join } from 'path';
import { homedir } from 'os';

const CONFIG_DIR = join(homedir(), '.gnc');
const LOG_FILE = join(CONFIG_DIR, 'logs', 'hook-debug.log');
const API_BASE_URL = 'http://localhost:3001';

/**
 * 写入日志
 */
async function writeLog(message) {
  const timestamp = new Date().toISOString();
  const logEntry = `[${timestamp}] ${message}\n`;
  try {
    await appendFile(LOG_FILE, logEntry);
  } catch (error) {
    // 忽略日志写入错误
  }
}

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
    notifier.notify(
      {
        title,
        message,
        sound: false,
        wait: false
      },
      (error, response) => {
        if (error) {
          console.error('Notification error:', error);
          writeLog(`[FAIL] Notification failed: ${error.message}`);
          resolve(false);
        } else {
          writeLog('[OK] System notification displayed');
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
      writeLog('[OK] API notification sent');
    } else {
      writeLog('[WARN] API notification failed');
    }
  } catch (error) {
    // API 调用失败不影响主流程
    writeLog('[WARN] API notification skipped');
  }
}

/**
 * 主函数
 */
async function main() {
  let event = null;
  let message = null;
  let workspace = null;

  // 从 stdin 读取 JSON 数据
  try {
    let stdinData = '';
    for await (const chunk of process.stdin) {
      stdinData += chunk;
    }

    if (stdinData.trim()) {
      const hookData = JSON.parse(stdinData);
      event = hookData.hook_event_name || null;
      message = hookData.message || null;
      workspace = hookData.cwd || null;
    }
  } catch (error) {
    // JSON 解析失败，忽略
  }

  // 确定最终消息内容
  const finalMessage = message || getDefaultMessage(event);

  // 显示系统通知
  const label = getNotificationLabel(event);
  const title = event ? `GNC ${label}` : 'GNC Notification';

  await showNotification(title, finalMessage);

  // 异步发送到 API（不等待）
  if (workspace) {
    sendToApi(event, workspace, finalMessage);
  }
}

// 执行主函数
main().catch(error => {
  console.error('Hook error:', error);
  process.exit(1);
});
