# GNC 通知系统设计文档

## 概述

为 GNC 配置管理系统添加实时通知功能，基于 Claude Code hooks + WebSocket 实现多渠道通知推送。

## 需求总结

| 需求项 | 决策 |
|--------|------|
| 通知类型 | 任务完成、交互等待、错误异常、进度更新（全部） |
| 通知渠道 | 系统通知（优先）→ 桌面弹窗 → Web 界面 |
| 触发时机 | 用户可在 Web 界面配置 |
| 通知内容 | 类型、时间、简短描述 + 工作区名称 |
| 历史记录 | 不保留，仅实时通知 |

### 通知类型与 Hook 事件映射表

| 通知类型 | Hook 事件 | 触发场景 | 默认消息模板 |
|----------|-----------|----------|--------------|
| 交互等待 | `user-prompt-submit` | 用户发送消息后，等待 Claude 响应 | "已发送消息，等待响应" |
| 进度更新 | `tool-use-start` | 工具开始执行（如 Read、Write、Bash） | "开始执行: {工具名}" |
| 进度更新 | `tool-use-end` | 工具执行完成 | "完成执行: {工具名}" |
| 错误异常 | `notification` | Claude Code 内部通知事件（含错误/警告） | 使用 Claude 提供的消息 |
| 任务完成 | `stop` | Claude Code 任务停止/完成 | "任务已完成" |

**说明：** Claude Code 的 `notification` hook 会传递 `$CLAUDE_NOTIFICATION` 环境变量，包含具体消息内容（可能为错误、警告或其他通知）。 |

## 系统架构

```
┌─────────────────┐     Hook 触发      ┌─────────────────┐
│  Claude Code    │  ───────────────> │  GNC Hook       │
│  (用户使用)     │                   │  Handler        │
└─────────────────┘                   └─────────────────┘
                                             │
                                             │ HTTP POST
                                             ▼
                                      ┌─────────────────┐
                                      │  GNC Server     │
                                      │  (Express)      │
                                      │                 │
                                      │  - 接收通知请求 │
                                      │  - 查询用户配置 │
                                      │  - 分发到渠道   │
                                      └─────────────────┘
                                             │
                        ┌────────────────────┼────────────────────┐
                        │                    │                    │
                        ▼                    ▼                    ▼
                 ┌──────────┐         ┌──────────┐         ┌──────────┐
                 │ 系统通知 │         │ 桌面弹窗 │         │ Web 推送 │
                 │ (Win API)│         │ (PS+WPF) │         │ (WebSocket│
                 └──────────┘         └──────────┘         └──────────┘
                        │                    │                    │
                        ▼                    ▼                    ▼
                   Windows 桌面          自定义窗口         Web 界面实时
                   原生弹窗              可交互弹窗         通知显示
```

## 一、Hook Handler 设计

### 1.1 Hook 配置存储

在现有 `configs/` 目录中新增 `notifications.json` 存储用户通知配置：

```json
{
  "enabled": true,
  "channels": {
    "system": { "enabled": true, "priority": 1 },
    "desktop": { "enabled": true, "priority": 2 },
    "web": { "enabled": true, "priority": 3 }
  },
  "hooks": {
    "user-prompt-submit": { "enabled": true, "sound": false },
    "tool-use-start": { "enabled": true, "sound": false },
    "tool-use-end": { "enabled": true, "sound": false },
    "notification": { "enabled": true, "sound": true },
    "stop": { "enabled": true, "sound": true }
  },
  "soundEnabled": true,
  "soundFile": "default"
}
```

### 1.2 Claude Code Settings 配置

用户需要在 Claude Code 配置文件中添加 hooks：

```json
{
  "hooks": {
    "user-prompt-submit": "powershell -File ~/.gnc/scripts/notify-hook.ps1 -Event user-prompt-submit -Workspace \"$CLAUDE_WORKSPACE\"",
    "tool-use-start": "powershell -File ~/.gnc/scripts/notify-hook.ps1 -Event tool-use-start -Workspace \"$CLAUDE_WORKSPACE\"",
    "tool-use-end": "powershell -File ~/.gnc/scripts/notify-hook.ps1 -Event tool-use-end -Workspace \"$CLAUDE_WORKSPACE\"",
    "notification": "powershell -File ~/.gnc/scripts/notify-hook.ps1 -Event notification -Workspace \"$CLAUDE_WORKSPACE\" -Message \"$CLAUDE_NOTIFICATION\"",
    "stop": "powershell -File ~/.gnc/scripts/notify-hook.ps1 -Event stop -Workspace \"$CLAUDE_WORKSPACE\""
  }
}
```

### 1.3 Hook Handler 脚本

**文件：** `scripts/notify-hook.ps1`

```powershell
param(
    [Parameter(Mandatory)] $Event,
    [Parameter(Mandatory)] $Workspace,
    $Message
)

# 构建通知数据
$notification = @{
    type = $Event
    workspace = $Workspace
    timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    message = if ($Message) { $Message } else { Get-DefaultMessage $Event }
}

# 发送到 GNC Server
Invoke-RestMethod -Uri "http://localhost:3000/api/notifications" -Method POST -Body ($notification | ConvertTo-Json) -ContentType "application/json"
```

## 二、后端通知服务设计

### 2.1 API 路由

**文件：** `server/src/routes/notification.js`

| 方法 | 路径 | 说明 |
|------|------|------|
| `POST` | `/api/notifications` | 接收 hook 发来的通知请求 |
| `GET` | `/api/notifications/settings` | 获取用户通知配置 |
| `PUT` | `/api/notifications/settings` | 更新用户通知配置 |
| `GET` | `/api/notifications/status` | 获取 WebSocket 连接状态 |

### 2.2 完整路由实现

```javascript
// server/src/routes/notification.js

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
    user-prompt-submit: { enabled: true, sound: false },
    tool-use-start: { enabled: true, sound: false },
    tool-use-end: { enabled: true, sound: false },
    notification: { enabled: true, sound: true },
    stop: { enabled: true, sound: true }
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
    // 配置文件不存在时返回默认配置并创建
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
  const { wss } = require('../utils/websocket').getWss();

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
  await execAsync(cmd);
}

async function sendDesktopNotification(notification) {
  const title = getNotificationTitle(notification.type);
  const scriptPath = path.join(SCRIPTS_PATH, 'desktop-toast.ps1');
  const cmd = `powershell -File "${scriptPath}" -Title "${title}" -Workspace "${notification.workspace}" -Message "${notification.message}" -Timestamp "${notification.timestamp}"`;
  await execAsync(cmd);
}

function sendWebNotification(notification, wss) {
  if (!wss) return;
  wss.clients.forEach(client => {
    if (client.readyState === 1) { // WebSocket.OPEN
      client.send(JSON.stringify(notification));
    }
  });
}

// POST /api/notifications - 接收通知
router.post('/', async (req, res, next) => {
  try {
    const { type, workspace, timestamp, message } = req.body;

    if (!type || !workspace) {
      return res.status(400).json({
        error: '缺少必要参数',
        code: 'MISSING_PARAMS',
        details: { required: ['type', 'workspace'] }
      });
    }

    // 1. 获取用户配置
    const settings = await getNotificationSettings();

    if (!settings.enabled) {
      return res.json({ status: 'disabled' });
    }

    // 2. 检查该 hook 类型是否启用
    if (!settings.hooks[type]?.enabled) {
      return res.json({ status: 'hook_disabled' });
    }

    // 3. 构建通知对象
    const notification = {
      id: generateId(),
      type,
      workspace,
      timestamp: timestamp || new Date().toISOString(),
      message: message || getNotificationTitle(type),
      sound: settings.hooks[type].sound && settings.soundEnabled
    };

    // 4. 播放声音（如果启用）
    if (notification.sound) {
      const soundScriptPath = path.join(SCRIPTS_PATH, 'play-sound.ps1');
      execAsync(`powershell -File "${soundScriptPath}" -SoundFile "${settings.soundFile}"`).catch(() => {});
    }

    // 5. 按优先级分发到各渠道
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

// GET /api/notifications/settings - 获取配置
router.get('/settings', async (req, res, next) => {
  try {
    const settings = await getNotificationSettings();
    res.json(settings);
  } catch (err) {
    next(err);
  }
});

// PUT /api/notifications/settings - 更新配置
router.put('/settings', async (req, res, next) => {
  try {
    const newSettings = req.body;

    // 验证配置结构
    if (!newSettings || typeof newSettings !== 'object') {
      return res.status(400).json({
        error: '配置格式错误',
        code: 'INVALID_CONFIG'
      });
    }

    // 合并默认配置（确保必要字段存在）
    const mergedSettings = { ...DEFAULT_CONFIG, ...newSettings };
    await fs.writeFile(NOTIFICATION_CONFIG_PATH, JSON.stringify(mergedSettings, null, 2));
    res.json(mergedSettings);
  } catch (err) {
    next(err);
  }
});

// GET /api/notifications/status - WebSocket 连接状态
router.get('/status', (req, res) => {
  const { wss } = require('../utils/websocket').getWss();
  const connectedClients = wss ? wss.clients.size : 0;
  res.json({
    websocket: {
      connected: connectedClients > 0,
      clients: connectedClients
    }
  });
});

module.exports = router;
```

### 2.3 渠道分发器

**文件：** `server/src/utils/dispatcher.js`

（分发逻辑已集成到 `notification.js` 路由中，此处仅定义常量和辅助映射）

```javascript
// server/src/utils/dispatcher.js

// 通知类型与标题映射
const NOTIFICATION_TITLES = {
  'user-prompt-submit': '交互等待',
  'tool-use-start': '进度更新',
  'tool-use-end': '进度更新',
  'notification': 'Claude 通知',
  'stop': '任务完成'
};

function getNotificationTitle(type) {
  return NOTIFICATION_TITLES[type] || 'GNC 通知';
}

module.exports = {
  NOTIFICATION_TITLES,
  getNotificationTitle
};
```

### 2.4 WebSocket 服务

**文件：** `server/src/utils/websocket.js`

```javascript
// server/src/utils/websocket.js

const WebSocket = require('ws');

let wssInstance = null;

function initWebSocket(server) {
  wssInstance = new WebSocket.Server({ server, path: '/ws' });

  wssInstance.on('connection', (ws) => {
    ws.isAlive = true;

    ws.on('pong', () => { ws.isAlive = true; });

    ws.on('close', () => {
      // 连接关闭时无需额外处理，心跳检测会自动清理
    });

    // 发送连接确认
    ws.send(JSON.stringify({ type: 'connected', message: 'WebSocket 连接成功' }));
  });

  // 心跳检测（30秒间隔）
  const heartbeatInterval = setInterval(() => {
    wssInstance.clients.forEach(ws => {
      if (!ws.isAlive) {
        return ws.terminate();
      }
      ws.isAlive = false;
      ws.ping();
    });
  }, 30000);

  // 服务器关闭时清理
  wssInstance.on('close', () => {
    clearInterval(heartbeatInterval);
  });

  return wssInstance;
}

function getWss() {
  return { wss: wssInstance };
}

module.exports = {
  initWebSocket,
  getWss
};
```

### 2.5 修改 index.js 集成 WebSocket

需修改 `server/src/index.js` 以集成 WebSocket：

```javascript
// server/src/index.js 新增内容

const { initWebSocket } = require('./utils/websocket');

// ... 原有代码 ...

const server = app.listen(PORT, '127.0.0.1', () => {
  console.log(`GNC Web 管理后台已启动: http://localhost:${PORT}`);
});

// 初始化 WebSocket（在 server 创建之后）
initWebSocket(server);
```

## 三、Web 界面通知配置

### 3.1 通知设置页面

**文件：** `client/src/views/NotificationSettings.vue`

```
┌─────────────────────────────────────────────────────────┐
│  Header: GNC 配置管理后台                                 │
│  [配置管理] [工作区] [通知设置]                            │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  通知系统状态: ● 运行中                                   │
│                                                         │
│  ┌─────────────────────────────────────────────────┐   │
│  │  基本设置                                        │   │
│  │  ┌─────────────────────────────────────────┐   │   │
│  │  │  启用通知系统  [✓]                        │   │   │
│  │  │  启用声音提醒  [✓]                        │   │   │
│  │  │  提示音选择   [默认 ▼]                    │   │   │
│  │  └─────────────────────────────────────────┘   │   │
│  └─────────────────────────────────────────────────┘   │
│                                                         │
│  ┌─────────────────────────────────────────────────┐   │
│  │  通知渠道                                        │   │
│  │  ┌─────────────────────────────────────────┐   │   │
│  │  │  系统通知  [✓]  优先级: 1 [▲][▼]        │   │   │
│  │  │  桌面弹窗  [✓]  优先级: 2 [▲][▼]        │   │   │
│  │  │  Web 推送  [✓]  优先级: 3 [▲][▼]        │   │   │
│  │  └─────────────────────────────────────────┘   │   │
│  └─────────────────────────────────────────────────┘   │
│                                                         │
│  ┌─────────────────────────────────────────────────┐   │
│  │  Hook 配置                                       │   │
│  │  ┌─────────────────────────────────────────┐   │   │
│  │  │  事件类型         启用    声音            │   │   │
│  │  │  ─────────────────────────────────────  │   │   │
│  │  │  用户发送消息      [✓]    [ ]            │   │   │
│  │  │  工具开始执行      [✓]    [ ]            │   │   │
│  │  │  工具执行完成      [✓]    [ ]            │   │   │
│  │  │  Claude 通知       [✓]    [✓]           │   │   │
│  │  │  任务停止/完成     [✓]    [✓]           │   │   │
│  │  └─────────────────────────────────────────┘   │   │
│  └─────────────────────────────────────────────────┘   │
│                                                         │
│                                    [保存设置] [重置]    │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

### 3.2 通知实时显示区域

**文件：** `client/src/components/NotificationToast.vue`

```
┌─────────────────────────────────────────────────────────┐
│  ┌─────────────────────────────────────────────────┐   │ ← 通知 Toast
│  │  🔔 任务完成                                    │   │
│  │  工作区: gnc-project                            │   │
│  │  代码编写已完成                                 │   │
│  │  2026-04-01 14:30:22            [×]             │   │
│  └─────────────────────────────────────────────────┘   │
│                                                         │
│  ...原有页面内容...                                      │
└─────────────────────────────────────────────────────────┘
```

### 3.3 WebSocket 连接管理

**文件：** `client/src/composables/useWebSocket.js`

```javascript
import { ref, onMounted, onUnmounted } from 'vue';

export function useWebSocket(onNotification) {
  const ws = ref(null);
  const isConnected = ref(false);
  let reconnectTimer = null;

  function connect() {
    // 清理重连定时器
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }

    ws.value = new WebSocket('ws://localhost:3000/ws');

    ws.value.onopen = () => {
      isConnected.value = true;
    };

    ws.value.onmessage = (event) => {
      const data = JSON.parse(event.data);

      // 连接确认消息不触发通知回调
      if (data.type === 'connected') return;

      // 调用外部通知处理回调
      if (onNotification) {
        onNotification(data);
      }
    };

    ws.value.onerror = (err) => {
      console.error('WebSocket 错误:', err);
    };

    ws.value.onclose = () => {
      isConnected.value = false;
      ws.value = null;
      // 自动重连（3秒后）
      reconnectTimer = setTimeout(connect, 3000);
    };
  }

  onMounted(connect);

  onUnmounted(() => {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
    }
    if (ws.value) {
      ws.value.close();
    }
  });

  return { isConnected, reconnect: connect };
}
```

### 3.4 新增组件列表

| 组件 | 文件 | 功能 |
|------|------|------|
| 通知设置页面 | `client/src/views/NotificationSettings.vue` | 用户配置界面 |
| 通知 Toast | `client/src/components/NotificationToast.vue` | 实时通知显示 |
| WebSocket 管理 | `client/src/composables/useWebSocket.js` | WebSocket 连接 |
| 通知 API | `client/src/api/notification.js` | 通知相关 API 调用 |

### 3.5 前端 API 封装

**文件：** `client/src/api/notification.js`

```javascript
// client/src/api/notification.js

import axios from 'axios';

const API_BASE = '/api/notifications';

export const notificationApi = {
  // 获取通知配置
  getSettings() {
    return axios.get(`${API_BASE}/settings`);
  },

  // 更新通知配置
  updateSettings(settings) {
    return axios.put(`${API_BASE}/settings`, settings);
  },

  // 获取 WebSocket 状态
  getStatus() {
    return axios.get(`${API_BASE}/status`);
  }
};
```

### 3.6 路由配置

在 `client/src/router/index.js` 中添加通知设置页面路由：

```javascript
// client/src/router/index.js

const routes = [
  // ... 现有路由 ...
  {
    path: '/notifications',
    name: 'NotificationSettings',
    component: () => import('@/views/NotificationSettings.vue'),
    meta: { title: '通知设置' }
  }
];
```

## 四、桌面弹窗设计

### 4.1 技术方案

采用 **PowerShell + WPF** 方案：
- 轻量，无需额外安装大型框架
- 仅 Windows 平台，符合当前场景
- 可快速启动和关闭

### 4.2 弹窗界面

**文件：** `scripts/desktop-toast.ps1`

```
┌──────────────────────────────┐
│  🔔 任务完成                  │  ← 标题栏（可拖动）
├──────────────────────────────┤
│                              │
│  工作区: gnc-project          │
│                              │
│  代码编写已完成               │
│                              │
│  2026-04-01 14:30:22         │
│                              │
│        [查看详情] [忽略]      │
│                              │
└──────────────────────────────┘
```

### 4.3 弹窗特性

- 位置：屏幕右下角（避免遮挡）
- 自动消失：10 秒后自动关闭
- 可手动关闭：点击 [×] 或 [忽略]
- 点击 [查看详情]：打开 Web 管理后台
- 多通知堆叠：同时多条通知时纵向排列

### 4.4 脚本结构

```powershell
# scripts/desktop-toast.ps1

param(
    [string]$Title,
    [string]$Workspace,
    [string]$Message,
    [string]$Timestamp,
    [string]$Type
)

# 加载 WPF assemblies
Add-Type -AssemblyName PresentationFramework, System.Windows.Forms

# 全局变量存储窗口位置（用于多通知堆叠）
$Global:NotificationOffset = 0
if ($Global:LastNotificationTime -and ((Get-Date) - $Global:LastNotificationTime).TotalSeconds < 5) {
    $Global:NotificationOffset += 160
} else {
    $Global:NotificationOffset = 0
}
$Global:LastNotificationTime = Get-Date

# 创建 XAML 窗口（不使用 Click 事件，改用代码绑定）
$xaml = @"
<Window xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
        xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"
        Width="300" Height="150"
        WindowStyle="None" AllowsTransparency="True"
        Background="#1a1a2e" Topmost="True"
        x:Name="MainWindow">
    <Grid Margin="10">
        <StackPanel>
            <DockPanel>
                <TextBlock Text="$Title" FontWeight="Bold" Foreground="White" DockPanel.Dock="Left"/>
                <Button Content="x" Width="20" Height="20" DockPanel.Dock="Right" x:Name="CloseBtn" Background="Transparent" Foreground="#666"/>
            </DockPanel>
            <TextBlock Text="工作区: $Workspace" Foreground="#aaa" Margin="0,5,0,0"/>
            <TextBlock Text="$Message" Foreground="White" Margin="0,10,0,0" TextWrapping="Wrap"/>
            <TextBlock Text="$Timestamp" Foreground="#666" FontSize="10" Margin="0,5,0,0"/>
            <StackPanel Orientation="Horizontal" Margin="0,10,0,0" HorizontalAlignment="Center">
                <Button Content="查看详情" Width="80" Margin="5,0" x:Name="DetailBtn" Background="#0f4c75" Foreground="White"/>
                <Button Content="忽略" Width="60" Margin="5,0" x:Name="IgnoreBtn" Background="#333" Foreground="White"/>
            </StackPanel>
        </StackPanel>
    </Grid>
</Window>
"@

# 解析 XAML
$window = [Windows.Markup.XamlReader]::Parse($xaml)

# 获取按钮引用
$closeBtn = $window.FindName('CloseBtn')
$detailBtn = $window.FindName('DetailBtn')
$ignoreBtn = $window.FindName('IgnoreBtn')

# 绑定事件
$closeBtn.Add_Click({ $window.Close() })
$ignoreBtn.Add_Click({ $window.Close() })
$detailBtn.Add_Click({
    Start-Process "http://localhost:3000"
    $window.Close()
})

# 设置位置（右下角，考虑堆叠偏移）
$screen = [System.Windows.Forms.Screen]::PrimaryScreen
$window.Left = $screen.WorkingArea.Right - 320
$window.Top = $screen.WorkingArea.Bottom - 170 - $Global:NotificationOffset

# 自动关闭计时器
$timer = New-Object System.Windows.Threading.DispatcherTimer
$timer.Interval = [TimeSpan]::FromSeconds(10)
$timer.Add_Tick({
    $window.Close()
    $Global:NotificationOffset = 0
})
$timer.Start()

# 窗口关闭时停止计时器
$window.Add_Closed({ $timer.Stop() })

# 显示窗口（非阻塞）
$window.Show()
```

## 五、系统通知设计

### 5.1 Windows Toast 实现

**文件：** `scripts/system-toast.ps1`

```powershell
param(
    [string]$Title,
    [string]$Message,
    [string]$Workspace
)

# 尝试使用 BurntToast 模块（推荐方式）
$burntToastAvailable = $false
try {
    Import-Module BurntToast -ErrorAction Stop
    $burntToastAvailable = $true
} catch {
    # BurntToast 未安装，使用替代方案
}

if ($burntToastAvailable) {
    # 方式一：BurntToast（推荐，功能丰富）
    New-BurntToastNotification -Text "$Title", "$Workspace", "$Message" -AppLogo "$env:USERPROFILE\.gnc\icons\gnc.png" -Silent $false
} else {
    # 方式二：使用 Windows PowerShell 5.1 的 Send-MailMessage 替代方案
    # 或使用 .NET Windows Forms MessageBox（简单弹窗）

    # 方式三：调用 Windows Toast Notifications via COM（Windows 10+）
    # 此方法需要注册 App ID，作为临时方案使用 MessageBox

    Add-Type -AssemblyName System.Windows.Forms
    [System.Windows.Forms.MessageBox]::Show(
        "$Workspace\n$Message",
        $Title,
        'OK',
        'Information'
    )

    # 建议：安装 BurntToast 以获得更好的体验
    Write-Host "建议安装 BurntToast 模块以获得 Windows Toast 通知: Install-Module -Name BurntToast -Scope CurrentUser"
}
```

### 5.2 BurntToast 安装（推荐）

```powershell
# 安装 BurntToast 模块（需管理员权限或当前用户范围）
Install-Module -Name BurntToast -Scope CurrentUser -Force

# 验证安装
Import-Module BurntToast
New-BurntToastNotification -Text "测试通知", "GNC 通知系统"
```

### 5.2 Toast 通知样式

```
┌─────────────────────────────────────────────┐
│  🔔 GNC 通知                        [×]     │
├─────────────────────────────────────────────┤
│  任务完成                                    │
│  gnc-project                                │
│  代码编写已完成                              │
├─────────────────────────────────────────────┤
│                              14:30          │
└─────────────────────────────────────────────┘
```

### 5.3 声音提醒

**文件：** `scripts/play-sound.ps1`

```powershell
param([string]$SoundFile = "default")

$soundPath = "$env:USERPROFILE\.gnc\sounds\$SoundFile.wav"

if (Test-Path $soundPath) {
    $player = New-Object System.Media.SoundPlayer $soundPath
    $player.Play()
}
```

**提示音目录结构：**

```
~/.gnc/
├── sounds/              # 提示音目录（新增）
│   ├── notify.wav       # 默认提示音
│   ├── error.wav        # 错误提示音
│   ├── complete.wav     # 完成提示音
│   └── wait.wav         # 等待提示音
```

## 六、文件结构变更

```
~/.gnc/
├── configs/
│   └── notifications.json    # 新增：通知配置
├── scripts/
│   ├── notify-hook.ps1       # 新增：Hook Handler
│   ├── system-toast.ps1      # 新增：系统通知
│   ├── desktop-toast.ps1     # 新增：桌面弹窗
│   └── play-sound.ps1        # 新增：声音播放
├── sounds/                   # 新增：提示音目录
│   ├── notify.wav
│   ├── error.wav
│   ├── complete.wav
│   └── wait.wav
├── web/
│   ├── server/
│   │   └── src/
│   │       ├── routes/
│   │       │   └── notification.js  # 新增：通知路由
│   │       └── utils/
│   │           ├── dispatcher.js    # 新增：渠道分发器
│   │           └── websocket.js     # 新增：WebSocket 服务
│   └── client/
│       └── src/
│           ├── views/
│           │   └── NotificationSettings.vue  # 新增：设置页面
│           ├── components/
│           │   └── NotificationToast.vue     # 新增：Toast 组件
│           └── composables/
│           │   └── useWebSocket.js           # 新增：WebSocket 管理
│           └── api/
│           │   └── notification.js           # 新增：通知 API
```

## 七、技术栈总结

| 层级 | 技术 | 说明 |
|------|------|------|
| Hook 触发 | Claude Code hooks | 事件捕获 |
| Hook Handler | PowerShell | 接收 hooks 并发送 HTTP |
| 后端框架 | Express + ws | RESTful API + WebSocket |
| 系统通知 | BurntToast / Windows Toast API | Windows 原生通知 |
| 桌面弹窗 | PowerShell + WPF | 自定义窗口 |
| 前端框架 | Vue 3 | 组合式 API |
| WebSocket 客户端 | 浏览器原生 WebSocket | 实时推送 |
| 声音播放 | System.Media.SoundPlayer | Windows 音频 |

## 八、依赖项

### 后端新增依赖

```json
{
  "dependencies": {
    "ws": "^8.0.0"
  }
}
```

### PowerShell 模块（可选）

```powershell
# BurntToast（推荐安装，简化 Toast 通知）
Install-Module -Name BurntToast -Scope CurrentUser
```

## 九、安全考虑

- **仅监听 localhost**：API 和 WebSocket 仅监听 127.0.0.1
- **无外部通信**：通知数据不发送到外部服务
- **配置文件权限**：notifications.json 与其他配置文件同级，权限一致
- **Hook 脚本路径**：固定在 ~/.gnc/scripts/，防止路径遍历

## 十、用户使用流程

1. **安装提示音文件**：将 wav 文件放入 `~/.gnc/sounds/` 目录
2. **（推荐）安装 BurntToast**：`Install-Module BurntToast -Scope CurrentUser`
3. **启动 Web 服务**：`gnc web` 或 `npm start`
4. **配置通知设置**：在 Web 界面"通知设置"页面配置
5. **配置 Claude Code hooks**：将 hooks 配置添加到 Claude Code 配置文件
6. **开始使用**：Claude Code 事件触发时自动收到通知

## 十一、测试计划

### 11.1 后端 API 测试

使用 Jest + Supertest 测试通知 API：

```javascript
// server/tests/notification.test.js

const request = require('supertest');
const app = require('../src/index');

describe('Notification API', () => {
  test('POST /api/notifications 应接收通知', async () => {
    const res = await request(app)
      .post('/api/notifications')
      .send({
        type: 'stop',
        workspace: 'test-workspace',
        message: '任务完成'
      });
    expect(res.status).toBe(200);
    expect(res.body.status).toBeDefined();
  });

  test('GET /api/notifications/settings 应返回配置', async () => {
    const res = await request(app).get('/api/notifications/settings');
    expect(res.status).toBe(200);
    expect(res.body.enabled).toBeDefined();
  });

  test('PUT /api/notifications/settings 应更新配置', async () => {
    const res = await request(app)
      .put('/api/notifications/settings')
      .send({ enabled: false });
    expect(res.status).toBe(200);
    expect(res.body.enabled).toBe(false);
  });

  test('GET /api/notifications/status 应返回 WebSocket 状态', async () => {
    const res = await request(app).get('/api/notifications/status');
    expect(res.status).toBe(200);
    expect(res.body.websocket).toBeDefined();
  });
});
```

### 11.2 前端组件测试

使用 Vitest 测试 Vue 组件：

```javascript
// client/tests/NotificationToast.test.js

import { mount } from '@vue/test-utils';
import NotificationToast from '@/components/NotificationToast.vue';

describe('NotificationToast', () => {
  test('应显示通知内容', () => {
    const notification = {
      id: 'test-1',
      type: 'stop',
      workspace: 'gnc-project',
      message: '任务完成',
      timestamp: '2026-04-01 14:30:00'
    };
    const wrapper = mount(NotificationToast, {
      props: { notification }
    });
    expect(wrapper.text()).toContain('任务完成');
    expect(wrapper.text()).toContain('gnc-project');
  });
});
```

### 11.3 PowerShell 脚本测试

```powershell
# tests/test-scripts.ps1

Describe "Notify Hook Script" {
    It "应正确构建通知数据" {
        $result = & "$PSScriptRoot\..\scripts\notify-hook.ps1" -Event "stop" -Workspace "test" -Message "测试"
        # 验证脚本执行成功
        $LASTEXITCODE | Should -Be 0
    }
}
```

## 十二、部署步骤

### 12.1 初始化通知系统

```powershell
# 1. 创建必要目录
$gncPath = "$env:USERPROFILE\.gnc"
New-Item -ItemType Directory -Force -Path "$gncPath\sounds"
New-Item -ItemType Directory -Force -Path "$gncPath\scripts"
New-Item -ItemType Directory -Force -Path "$gncPath\configs"

# 2. 创建默认通知配置
$defaultConfig = @{
    enabled = $true
    channels = @{
        system = @{ enabled = $true; priority = 1 }
        desktop = @{ enabled = $true; priority = 2 }
        web = @{ enabled = $true; priority = 3 }
    }
    hooks = @{
        user-prompt-submit = @{ enabled = $true; sound = $false }
        tool-use-start = @{ enabled = $true; sound = $false }
        tool-use-end = @{ enabled = $true; sound = $false }
        notification = @{ enabled = $true; sound = $true }
        stop = @{ enabled = $true; sound = $true }
    }
    soundEnabled = $true
    soundFile = "default"
}
$defaultConfig | ConvertTo-Json | Set-Content "$gncPath\configs\notifications.json"

# 3. 安装后端依赖
cd "$gncPath\web\server"
npm install ws

# 4. 安装 BurntToast（推荐）
Install-Module -Name BurntToast -Scope CurrentUser -Force
```

### 12.2 配置 Claude Code Hooks

将以下配置添加到 Claude Code 配置文件（`~/.claude/settings.json` 或项目级配置）：

```json
{
  "hooks": {
    "user-prompt-submit": "powershell -File \"$USERPROFILE\\.gnc\\scripts\\notify-hook.ps1\" -Event user-prompt-submit -Workspace \"$CLAUDE_WORKSPACE\"",
    "tool-use-start": "powershell -File \"$USERPROFILE\\.gnc\\scripts\\notify-hook.ps1\" -Event tool-use-start -Workspace \"$CLAUDE_WORKSPACE\"",
    "tool-use-end": "powershell -File \"$USERPROFILE\\.gnc\\scripts\\notify-hook.ps1\" -Event tool-use-end -Workspace \"$CLAUDE_WORKSPACE\"",
    "notification": "powershell -File \"$USERPROFILE\\.gnc\\scripts\\notify-hook.ps1\" -Event notification -Workspace \"$CLAUDE_WORKSPACE\" -Message \"$CLAUDE_NOTIFICATION\"",
    "stop": "powershell -File \"$USERPROFILE\\.gnc\\scripts\\notify-hook.ps1\" -Event stop -Workspace \"$CLAUDE_WORKSPACE\""
  }
}
```

## 十三、已知限制与兼容性

### 13.1 平台限制

| 限制项 | 说明 |
|--------|------|
| **仅支持 Windows** | 系统通知和桌面弹窗使用 PowerShell + WPF，仅 Windows 可用 |
| **需要 PowerShell 5.1+** | WPF 和 BurntToast 需要 PowerShell 5.1 或更高版本 |
| **BurntToast 推荐安装** | 未安装时降级为 MessageBox，体验较差 |

### 13.2 Claude Code Hooks 限制

| 限制项 | 说明 |
|--------|------|
| **Hook 执行时间** | Hook 命令执行可能影响 Claude Code 响应速度，建议保持脚本简洁 |
| **环境变量可用性** | `$CLAUDE_WORKSPACE` 和 `$CLAUDE_NOTIFICATION` 由 Claude Code 提供，需验证版本支持 |
| **Hook 失败处理** | Hook 失败不会阻断 Claude Code 主流程，但可能导致通知丢失 |

### 13.3 WebSocket 限制

| 限制项 | 说明 |
|--------|------|
| **仅本地连接** | WebSocket 仅监听 localhost，不支持远程访问 |
| **浏览器兼容性** | 需要支持 WebSocket 的现代浏览器 |
| **连接数限制** | 单用户场景，通常仅 1-2 个连接 |

### 13.4 声音播放限制

| 限制项 | 说明 |
|--------|------|
| **并发播放** | 多通知同时触发时，声音可能重叠 |
| **格式限制** | 仅支持 WAV 格式 |
| **音量控制** | 使用系统音量，无法独立控制 |

## 十四、错误处理与恢复

### 14.1 错误响应格式

与现有项目保持一致：

```json
{
  "error": "错误描述信息",
  "code": "ERROR_CODE",
  "details": {}
}
```

### 14.2 错误码定义

| 错误码 | 说明 | HTTP 状态码 |
|--------|------|-------------|
| `MISSING_PARAMS` | 缺少必要参数 | 400 |
| `INVALID_CONFIG` | 配置格式错误 | 400 |
| `HOOK_DISABLED` | Hook 类型未启用 | 200（正常响应） |
| `DISABLED` | 通知系统已禁用 | 200（正常响应） |
| `CHANNEL_ERROR` | 渠道发送失败 | 500（内部记录，不返回） |

### 14.3 配置文件损坏恢复

当 `notifications.json` 读取失败时：
- 自动创建默认配置文件
- 返回默认配置，不阻断服务

### 14.4 WebSocket 断线重连

- 客户端自动 3 秒后重连
- 服务端心跳检测 30 秒清理僵尸连接