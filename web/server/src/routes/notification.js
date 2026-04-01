const express = require('express');
const router = express.Router();
const fs = require('fs').promises;
const path = require('path');
const { exec } = require('child_process');
const { promisify } = require('util');
const execAsync = promisify(exec);

const NOTIFICATION_CONFIG_PATH = path.join(process.env.USERPROFILE || process.env.HOME, '.gnc', 'configs', 'notifications.json');
const SCRIPTS_PATH = path.join(process.env.USERPROFILE || process.env.HOME, '.gnc', 'scripts');

// 默认配置
const DEFAULT_CONFIG = {
  enabled: true,
  channels: {
    system: { enabled: true, priority: 1 },
    desktop: { enabled: true, priority: 2 },
    web: { enabled: true, priority: 3 }
  },
  hooks: {
    'user-prompt-submit': { enabled: true, sound: false },
    'tool-use-start': { enabled: true, sound: false },
    'tool-use-end': { enabled: true, sound: false },
    'notification': { enabled: true, sound: true },
    'stop': { enabled: true, sound: true }
  },
  soundEnabled: true,
  soundFile: 'default'
};

// 辅助函数：获取配置
async function getNotificationSettings() {
  try {
    const data = await fs.readFile(NOTIFICATION_CONFIG_PATH, 'utf8');
    return JSON.parse(data);
  } catch (err) {
    await fs.writeFile(NOTIFICATION_CONFIG_PATH, JSON.stringify(DEFAULT_CONFIG, null, 2));
    return DEFAULT_CONFIG;
  }
}

// 辅助函数：生成唯一 ID
function generateId() {
  return `notif-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

// 辅助函数：获取启用的渠道（按优先级排序）
function getEnabledChannels(channels) {
  return Object.entries(channels)
    .filter(([_, config]) => config.enabled)
    .map(([name, config]) => ({ name, priority: config.priority }))
    .sort((a, b) => a.priority - b.priority);
}

// 辅助函数：获取通知标题
function getNotificationTitle(type) {
  const titles = {
    'user-prompt-submit': '交互等待',
    'tool-use-start': '进度更新',
    'tool-use-end': '进度更新',
    'notification': 'Claude 通知',
    'stop': '任务完成'
  };
  return titles[type] || 'GNC 通知';
}

// 辅助函数：分发到渠道
async function dispatchToChannel(channel, notification) {
  const { getWss } = require('../utils/websocket');
  const { wss } = getWss();

  switch (channel) {
    case 'system':
      await sendSystemNotification(notification);
      break;
    case 'desktop':
      await sendDesktopNotification(notification);
      break;
    case 'web':
      sendWebNotification(notification, wss);
      break;
  }
}

async function sendSystemNotification(notification) {
  const title = getNotificationTitle(notification.type);
  const scriptPath = path.join(SCRIPTS_PATH, 'system-toast.ps1');
  const cmd = `powershell -File "${scriptPath}" -Title "${title}" -Message "${notification.message}" -Workspace "${notification.workspace}"`;
  try {
    await execAsync(cmd);
  } catch (err) {
    console.error('系统通知发送失败:', err.message);
  }
}

async function sendDesktopNotification(notification) {
  const title = getNotificationTitle(notification.type);
  const scriptPath = path.join(SCRIPTS_PATH, 'desktop-toast.ps1');
  const cmd = `powershell -File "${scriptPath}" -Title "${title}" -Workspace "${notification.workspace}" -Message "${notification.message}" -Timestamp "${notification.timestamp}"`;
  try {
    await execAsync(cmd);
  } catch (err) {
    console.error('桌面弹窗发送失败:', err.message);
  }
}

function sendWebNotification(notification, wss) {
  if (!wss) return;
  wss.clients.forEach(client => {
    if (client.readyState === 1) {
      client.send(JSON.stringify(notification));
    }
  });
}

// POST /notifications - 接收通知
router.post('/notifications', async (req, res, next) => {
  try {
    const { type, workspace, timestamp, message } = req.body;

    if (!type || !workspace) {
      return res.status(400).json({
        error: '缺少必要参数',
        code: 'MISSING_PARAMS',
        details: { required: ['type', 'workspace'] }
      });
    }

    const settings = await getNotificationSettings();

    if (!settings.enabled) {
      return res.json({ status: 'disabled' });
    }

    if (!settings.hooks[type]?.enabled) {
      return res.json({ status: 'hook_disabled' });
    }

    const notification = {
      id: generateId(),
      type,
      workspace,
      timestamp: timestamp || new Date().toISOString(),
      message: message || getNotificationTitle(type),
      sound: settings.hooks[type].sound && settings.soundEnabled
    };

    if (notification.sound) {
      const soundScriptPath = path.join(SCRIPTS_PATH, 'play-sound.ps1');
      execAsync(`powershell -File "${soundScriptPath}" -SoundFile "${settings.soundFile}"`).catch(() => {});
    }

    const channels = getEnabledChannels(settings.channels);
    for (const channel of channels) {
      try {
        await dispatchToChannel(channel.name, notification);
      } catch (err) {
        console.error(`渠道 ${channel.name} 发送失败:`, err.message);
      }
    }

    res.json({ status: 'sent', channels: channels.length });
  } catch (err) {
    next(err);
  }
});

// GET /notifications/settings - 获取配置
router.get('/notifications/settings', async (req, res, next) => {
  try {
    const settings = await getNotificationSettings();
    res.json(settings);
  } catch (err) {
    next(err);
  }
});

// PUT /notifications/settings - 更新配置
router.put('/notifications/settings', async (req, res, next) => {
  try {
    const newSettings = req.body;

    if (!newSettings || typeof newSettings !== 'object') {
      return res.status(400).json({
        error: '配置格式错误',
        code: 'INVALID_CONFIG'
      });
    }

    const mergedSettings = { ...DEFAULT_CONFIG, ...newSettings };
    await fs.writeFile(NOTIFICATION_CONFIG_PATH, JSON.stringify(mergedSettings, null, 2));
    res.json(mergedSettings);
  } catch (err) {
    next(err);
  }
});

// GET /notifications/status - WebSocket 连接状态
router.get('/notifications/status', (req, res) => {
  const { getWss } = require('../utils/websocket');
  const { wss } = getWss();
  const connectedClients = wss ? wss.clients.size : 0;
  res.json({
    websocket: {
      connected: connectedClients > 0,
      clients: connectedClients
    }
  });
});

module.exports = router;