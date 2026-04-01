# GNC 通知系统实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为 GNC 配置管理系统添加基于 Claude Code hooks + WebSocket 的多渠道实时通知功能。

**Architecture:** Hook Handler 脚本捕获 Claude Code 事件并通过 HTTP 发送到 Express 后端；后端根据用户配置分发通知到系统通知、桌面弹窗、Web WebSocket 三个渠道；前端提供配置界面和实时通知显示。

**Tech Stack:** Express + ws (后端), Vue 3 (前端), PowerShell + WPF (桌面通知), BurntToast (系统通知)

---

## 文件结构

### 新建文件

| 文件路径 | 职责 |
|----------|------|
| `scripts/notify-hook.ps1` | Hook Handler，接收 Claude Code hooks 并发送 HTTP |
| `scripts/system-toast.ps1` | 系统通知脚本（Windows Toast） |
| `scripts/desktop-toast.ps1` | 桌面弹窗脚本（WPF 窗口） |
| `scripts/play-sound.ps1` | 声音播放脚本 |
| `web/server/src/utils/websocket.js` | WebSocket 服务初始化和管理 |
| `web/server/src/routes/notification.js` | 通知 API 路由（接收、配置、状态） |
| `web/server/tests/notification.test.js` | 通知 API 单元测试 |
| `web/client/src/api/notification.js` | 前端通知 API 封装 |
| `web/client/src/composables/useWebSocket.js` | WebSocket 连接管理 composable |
| `web/client/src/components/NotificationToast.vue` | 通知 Toast 显示组件 |
| `web/client/src/views/NotificationSettings.vue` | 通知设置页面 |
| `configs/notifications.json` | 用户通知配置文件 |

### 修改文件

| 文件路径 | 修改内容 |
|----------|----------|
| `web/server/package.json` | 添加 ws 依赖 |
| `web/server/src/index.js` | 集成 WebSocket 和通知路由 |
| `web/client/src/router.js` | 添加通知设置页面路由 |
| `web/client/src/App.vue` | 添加全局通知 Toast 和 WebSocket 连接 |

---

## Task 1: 后端 WebSocket 服务

**Files:**
- Create: `web/server/src/utils/websocket.js`
- Modify: `web/server/package.json`
- Modify: `web/server/src/index.js`

- [ ] **Step 1: 安装 ws 依赖**

```bash
cd ~/.gnc/web/server && npm install ws --save
```

Expected: package.json 中添加 `"ws": "^8.x.x"`

- [ ] **Step 2: 创建 WebSocket 服务模块**

Create file: `web/server/src/utils/websocket.js`

```javascript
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

- [ ] **Step 3: 修改 index.js 集成 WebSocket**

Modify `web/server/src/index.js`:

```javascript
const express = require('express');
const path = require('path');
const cors = require('cors');
const errorHandler = require('./middleware/errorHandler');
const { initWebSocket } = require('./utils/websocket');

const app = express();
const PORT = process.env.PORT || 3000;

// 中间件
app.use(express.json());

// 开发模式 CORS
if (process.env.NODE_ENV === 'development') {
  app.use(cors({ origin: 'http://localhost:5173' }));
}

// 静态文件托管（构建后的前端）
const clientDistPath = path.join(__dirname, '../../client/dist');
app.use(express.static(clientDistPath));

// API 路由
app.use('/api', require('./routes/config'));
app.use('/api', require('./routes/workspace'));
app.use('/api', require('./routes/notification'));

// SPA 路由支持
app.get('*', (req, res) => {
  res.sendFile(path.join(clientDistPath, 'index.html'));
});

// 错误处理
app.use(errorHandler);

// 仅在非测试环境下启动服务器
if (process.env.NODE_ENV !== 'test') {
  const server = app.listen(PORT, '127.0.0.1', () => {
    console.log(`GNC Web 管理后台已启动: http://localhost:${PORT}`);
  });

  // 初始化 WebSocket
  initWebSocket(server);
}

module.exports = app;
```

- [ ] **Step 4: 验证 WebSocket 服务启动**

```bash
cd ~/.gnc/web/server && npm start &
sleep 2
curl -i -N -H "Connection: Upgrade" -H "Upgrade: websocket" -H "Sec-WebSocket-Key: test" -H "Sec-WebSocket-Version: 13" http://localhost:3000/ws
```

Expected: HTTP 101 Switching Protocols 响应

- [ ] **Step 5: 提交**

```bash
git add web/server/package.json web/server/package-lock.json web/server/src/utils/websocket.js web/server/src/index.js
git commit -m "feat(server): 添加 WebSocket 服务支持"
```

---

## Task 2: 后端通知 API 路由

**Files:**
- Create: `web/server/src/routes/notification.js`
- Create: `web/server/tests/notification.test.js`

**注意：** 此任务中的 `notification.js` 会调用 `system-toast.ps1`、`desktop-toast.ps1`、`play-sound.ps1` 脚本。这些脚本在 Task 4-6 创建。在脚本创建前，系统通知和桌面弹窗功能会静默失败，但不影响 API 测试和 Web 推送功能。

- [ ] **Step 1: 创建通知路由文件**

Create file: `web/server/src/routes/notification.js`

```javascript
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
```

- [ ] **Step 2: 创建测试文件**

Create file: `web/server/tests/notification.test.js`

```javascript
const request = require('supertest');
const app = require('../src/index');
const fs = require('fs').promises;
const path = require('path');

const CONFIG_PATH = path.join(process.env.USERPROFILE || process.env.HOME, '.gnc', 'configs', 'notifications.json');

describe('Notification API', () => {
  beforeEach(async () => {
    // 确保配置文件存在
    try {
      await fs.access(CONFIG_PATH);
    } catch {
      await fs.mkdir(path.dirname(CONFIG_PATH), { recursive: true });
      await fs.writeFile(CONFIG_PATH, JSON.stringify({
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
      }, null, 2));
    }
  });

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

  test('POST /api/notifications 应拒绝缺少参数的请求', async () => {
    const res = await request(app)
      .post('/api/notifications')
      .send({ type: 'stop' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('MISSING_PARAMS');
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

- [ ] **Step 3: 运行测试验证**

```bash
cd ~/.gnc/web/server && npm test -- tests/notification.test.js
```

Expected: 所有测试通过

- [ ] **Step 4: 提交**

```bash
git add web/server/src/routes/notification.js web/server/tests/notification.test.js
git commit -m "feat(server): 添加通知 API 路由"
```

---

## Task 3: PowerShell Hook Handler 脚本

**Files:**
- Create: `scripts/notify-hook.ps1`

- [ ] **Step 1: 创建 Hook Handler 脚本**

Create file: `scripts/notify-hook.ps1`

```powershell
param(
    [Parameter(Mandatory=$true)]
    [string]$Event,

    [Parameter(Mandatory=$true)]
    [string]$Workspace,

    [string]$Message
)

# 通知类型默认消息映射
$defaultMessages = @{
    'user-prompt-submit' = '已发送消息，等待响应'
    'tool-use-start'     = '开始执行工具'
    'tool-use-end'       = '工具执行完成'
    'notification'       = '收到通知'
    'stop'               = '任务已完成'
}

# 构建通知数据
$notification = @{
    type = $Event
    workspace = $Workspace
    timestamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
    message = if ($Message) { $Message } elseif ($defaultMessages[$Event]) { $defaultMessages[$Event] } else { $Event }
}

# 发送到 GNC Server
try {
    $jsonBody = $notification | ConvertTo-Json -Compress
    Invoke-RestMethod -Uri 'http://localhost:3000/api/notifications' -Method POST -Body $jsonBody -ContentType 'application/json' -ErrorAction Stop | Out-Null
} catch {
    # 静默失败，不影响 Claude Code 主流程
    Write-Debug "通知发送失败: $_"
}
```

- [ ] **Step 2: 测试脚本执行**

```powershell
powershell -File ~/.gnc/scripts/notify-hook.ps1 -Event stop -Workspace test-workspace -Message "测试通知"
```

Expected: 无错误输出，服务端收到通知

- [ ] **Step 3: 提交**

```bash
git add scripts/notify-hook.ps1
git commit -m "feat(scripts): 添加 Claude Code hook handler 脚本"
```

---

## Task 4: 系统通知脚本

**Files:**
- Create: `scripts/system-toast.ps1`

- [ ] **Step 1: 创建系统通知脚本**

Create file: `scripts/system-toast.ps1`

```powershell
param(
    [string]$Title,
    [string]$Message,
    [string]$Workspace
)

# 尝试使用 BurntToast 模块
$burntToastAvailable = $false
try {
    Import-Module BurntToast -ErrorAction Stop
    $burntToastAvailable = $true
} catch {
    # BurntToast 未安装
}

if ($burntToastAvailable) {
    # 使用 BurntToast
    $iconPath = Join-Path $env:USERPROFILE '.gnc\icons\gnc.png'
    if (Test-Path $iconPath) {
        New-BurntToastNotification -Text $Title, $Workspace, $Message -AppLogo $iconPath
    } else {
        New-BurntToastNotification -Text $Title, $Workspace, $Message
    }
} else {
    # 降级方案：Windows Forms MessageBox
    Add-Type -AssemblyName System.Windows.Forms
    [System.Windows.Forms.MessageBox]::Show(
        "$Workspace`n$Message",
        $Title,
        'OK',
        'Information'
    ) | Out-Null

    Write-Host "提示: 安装 BurntToast 可获得更好的通知体验: Install-Module -Name BurntToast -Scope CurrentUser"
}
```

- [ ] **Step 2: 测试脚本执行**

```powershell
powershell -File ~/.gnc/scripts/system-toast.ps1 -Title "测试通知" -Message "这是一条测试消息" -Workspace "test-workspace"
```

Expected: 显示系统通知或 MessageBox

- [ ] **Step 3: 提交**

```bash
git add scripts/system-toast.ps1
git commit -m "feat(scripts): 添加系统通知脚本"
```

---

## Task 5: 桌面弹窗脚本

**Files:**
- Create: `scripts/desktop-toast.ps1`

- [ ] **Step 1: 创建桌面弹窗脚本**

Create file: `scripts/desktop-toast.ps1`

```powershell
param(
    [string]$Title,
    [string]$Workspace,
    [string]$Message,
    [string]$Timestamp
)

# 加载 WPF assemblies
Add-Type -AssemblyName PresentationFramework, System.Windows.Forms

# 全局变量存储窗口位置（用于多通知堆叠）
$Global:NotificationOffset = 0
if ($Global:LastNotificationTime -and ((Get-Date) - $Global:LastNotificationTime).TotalSeconds -lt 5) {
    $Global:NotificationOffset += 160
} else {
    $Global:NotificationOffset = 0
}
$Global:LastNotificationTime = Get-Date

# 时间戳格式化
if (-not $Timestamp) {
    $Timestamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
}

# 创建 XAML 窗口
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
                <TextBlock Text="$Title" FontWeight="Bold" Foreground="White" FontSize="14" DockPanel.Dock="Left"/>
                <Button Content="x" Width="20" Height="20" DockPanel.Dock="Right" x:Name="CloseBtn" Background="Transparent" Foreground="#666" BorderThickness="0"/>
            </DockPanel>
            <TextBlock Text="工作区: $Workspace" Foreground="#aaa" Margin="0,5,0,0" FontSize="11"/>
            <TextBlock Text="$Message" Foreground="White" Margin="0,10,0,0" TextWrapping="Wrap" FontSize="12"/>
            <TextBlock Text="$Timestamp" Foreground="#666" FontSize="10" Margin="0,5,0,0"/>
            <StackPanel Orientation="Horizontal" Margin="0,10,0,0" HorizontalAlignment="Center">
                <Button Content="查看详情" Width="80" Margin="5,0" x:Name="DetailBtn" Background="#0f4c75" Foreground="White" BorderThickness="0"/>
                <Button Content="忽略" Width="60" Margin="5,0" x:Name="IgnoreBtn" Background="#333" Foreground="White" BorderThickness="0"/>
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

- [ ] **Step 2: 测试脚本执行**

```powershell
powershell -File ~/.gnc/scripts/desktop-toast.ps1 -Title "测试通知" -Workspace "test-workspace" -Message "这是一条测试消息"
```

Expected: 右下角显示桌面弹窗，10秒后自动关闭

- [ ] **Step 3: 提交**

```bash
git add scripts/desktop-toast.ps1
git commit -m "feat(scripts): 添加桌面弹窗脚本"
```

---

## Task 6: 声音播放脚本

**Files:**
- Create: `scripts/play-sound.ps1`

- [ ] **Step 1: 创建声音播放脚本**

Create file: `scripts/play-sound.ps1`

```powershell
param([string]$SoundFile = 'default')

# 构建声音文件路径
$soundsDir = Join-Path $env:USERPROFILE '.gnc\sounds'
$soundPath = Join-Path $soundsDir "$SoundFile.wav"

# 检查文件是否存在
if (-not (Test-Path $soundPath)) {
    # 尝试默认通知音
    $soundPath = Join-Path $soundsDir 'notify.wav'
    if (-not (Test-Path $soundPath)) {
        exit 0
    }
}

# 播放声音
try {
    $player = New-Object System.Media.SoundPlayer $soundPath
    $player.Play()
} catch {
    # 静默失败
}
```

- [ ] **Step 2: 创建 sounds 目录（用户数据目录，不提交到 git）**

```bash
mkdir -p ~/.gnc/sounds
echo "Place your .wav notification sound files here" > ~/.gnc/sounds/README.txt
```

- [ ] **Step 3: 提交**

```bash
git add scripts/play-sound.ps1
# 注意：sounds/ 目录为用户数据目录，不提交到 git
git commit -m "feat(scripts): 添加声音播放脚本"
```

---

## Task 7: 默认通知配置文件

**Files:**
- Create: `configs/notifications.json`

- [ ] **Step 1: 创建默认配置文件**

Create file: `configs/notifications.json`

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

- [ ] **Step 2: 提交**

```bash
git add configs/notifications.json
git commit -m "feat(config): 添加默认通知配置文件"
```

---

## Task 8: 前端通知 API 封装

**Files:**
- Create: `web/client/src/api/notification.js`

- [ ] **Step 1: 创建通知 API 文件（使用 fetch 风格，与项目现有风格一致）**

Create file: `web/client/src/api/notification.js`

```javascript
const API_BASE = '/api/notifications';

export async function getSettings() {
  const res = await fetch(`${API_BASE}/settings`);
  if (!res.ok) throw new Error(`获取配置失败: ${res.status}`);
  return res.json();
}

export async function updateSettings(settings) {
  const res = await fetch(`${API_BASE}/settings`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(settings)
  });
  if (!res.ok) throw new Error(`更新配置失败: ${res.status}`);
  return res.json();
}

export async function getStatus() {
  const res = await fetch(`${API_BASE}/status`);
  if (!res.ok) throw new Error(`获取状态失败: ${res.status}`);
  return res.json();
}

export async function sendTestNotification(type = 'stop', workspace = 'test-workspace', message = '测试通知') {
  const res = await fetch(`${API_BASE}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type, workspace, message })
  });
  if (!res.ok) throw new Error(`发送测试通知失败: ${res.status}`);
  return res.json();
}
```

- [ ] **Step 2: 提交**

```bash
git add web/client/src/api/notification.js
git commit -m "feat(client): 添加通知 API 封装"
```

---

## Task 9: 前端 WebSocket Composable

**Files:**
- Create: `web/client/src/composables/useWebSocket.js`

- [ ] **Step 1: 创建 WebSocket composable**

Create file: `web/client/src/composables/useWebSocket.js`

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

    // 构建 WebSocket URL
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host;
    const wsUrl = `${protocol}//${host}/ws`;

    try {
      ws.value = new WebSocket(wsUrl);

      ws.value.onopen = () => {
        isConnected.value = true;
        console.log('WebSocket 已连接');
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
        console.log('WebSocket 已断开，3秒后重连');
        // 自动重连
        reconnectTimer = setTimeout(connect, 3000);
      };
    } catch (err) {
      console.error('WebSocket 连接失败:', err);
      reconnectTimer = setTimeout(connect, 3000);
    }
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

- [ ] **Step 2: 提交**

```bash
git add web/client/src/composables/useWebSocket.js
git commit -m "feat(client): 添加 WebSocket 连接管理 composable"
```

---

## Task 10: 前端通知 Toast 组件

**Files:**
- Create: `web/client/src/components/NotificationToast.vue`

- [ ] **Step 1: 创建 Toast 组件**

Create file: `web/client/src/components/NotificationToast.vue`

```vue
<template>
  <TransitionGroup name="toast" tag="div" class="notification-container">
    <div
      v-for="notification in notifications"
      :key="notification.id"
      class="notification-toast"
      :class="getTypeClass(notification.type)"
    >
      <div class="toast-header">
        <span class="toast-icon">{{ getIcon(notification.type) }}</span>
        <span class="toast-title">{{ getTitle(notification.type) }}</span>
        <button class="toast-close" @click="removeNotification(notification.id)">×</button>
      </div>
      <div class="toast-body">
        <div class="toast-workspace">{{ notification.workspace }}</div>
        <div class="toast-message">{{ notification.message }}</div>
      </div>
      <div class="toast-time">{{ formatTime(notification.timestamp) }}</div>
    </div>
  </TransitionGroup>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
import { useWebSocket } from '../composables/useWebSocket';

const notifications = ref([]);
const maxNotifications = 5;

function addNotification(notification) {
  notifications.value.push(notification);

  // 超过最大数量时移除最早的
  if (notifications.value.length > maxNotifications) {
    notifications.value.shift();
  }

  // 10秒后自动移除
  setTimeout(() => {
    removeNotification(notification.id);
  }, 10000);
}

function removeNotification(id) {
  const index = notifications.value.findIndex(n => n.id === id);
  if (index !== -1) {
    notifications.value.splice(index, 1);
  }
}

function getIcon(type) {
  const icons = {
    'user-prompt-submit': '⏳',
    'tool-use-start': '⚙️',
    'tool-use-end': '✅',
    'notification': '🔔',
    'stop': '🎯'
  };
  return icons[type] || '📢';
}

function getTitle(type) {
  const titles = {
    'user-prompt-submit': '交互等待',
    'tool-use-start': '进度更新',
    'tool-use-end': '进度更新',
    'notification': 'Claude 通知',
    'stop': '任务完成'
  };
  return titles[type] || 'GNC 通知';
}

function getTypeClass(type) {
  if (type === 'notification') return 'toast-warning';
  if (type === 'stop') return 'toast-success';
  return 'toast-info';
}

function formatTime(timestamp) {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

// 初始化 WebSocket 连接
const { isConnected } = useWebSocket(addNotification);

// 暴露方法供外部调用
defineExpose({
  addNotification,
  removeNotification,
  isConnected
});
</script>

<style scoped>
.notification-container {
  position: fixed;
  top: 20px;
  right: 20px;
  z-index: 9999;
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-width: 350px;
}

.notification-toast {
  background: #1a1a2e;
  border-radius: 8px;
  padding: 12px 16px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
  border-left: 4px solid #0f4c75;
}

.toast-success {
  border-left-color: #10b981;
}

.toast-warning {
  border-left-color: #f59e0b;
}

.toast-info {
  border-left-color: #3b82f6;
}

.toast-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.toast-icon {
  font-size: 16px;
}

.toast-title {
  font-weight: 600;
  color: #fff;
  flex: 1;
}

.toast-close {
  background: transparent;
  border: none;
  color: #666;
  cursor: pointer;
  font-size: 18px;
  padding: 0;
  line-height: 1;
}

.toast-close:hover {
  color: #fff;
}

.toast-body {
  margin-bottom: 6px;
}

.toast-workspace {
  color: #aaa;
  font-size: 12px;
  margin-bottom: 4px;
}

.toast-message {
  color: #e0e0e0;
  font-size: 14px;
}

.toast-time {
  color: #666;
  font-size: 11px;
}

/* Transition animations */
.toast-enter-active,
.toast-leave-active {
  transition: all 0.3s ease;
}

.toast-enter-from {
  opacity: 0;
  transform: translateX(100%);
}

.toast-leave-to {
  opacity: 0;
  transform: translateX(100%);
}
</style>
```

- [ ] **Step 2: 提交**

```bash
git add web/client/src/components/NotificationToast.vue
git commit -m "feat(client): 添加通知 Toast 组件"
```

---

## Task 11: 前端通知设置页面

**Files:**
- Create: `web/client/src/views/NotificationSettings.vue`

- [ ] **Step 1: 创建 views 目录**

```bash
mkdir -p ~/.gnc/web/client/src/views
```

- [ ] **Step 2: 创建通知设置页面**

Create file: `web/client/src/views/NotificationSettings.vue`

```vue
<template>
  <div class="notification-settings">
    <div class="settings-header">
      <h1>通知设置</h1>
      <div class="status-badge" :class="{ connected: wsConnected }">
        {{ wsConnected ? '● 已连接' : '○ 未连接' }}
      </div>
    </div>

    <!-- 基本设置 -->
    <section class="settings-section">
      <h2>基本设置</h2>
      <div class="setting-item">
        <label>
          <input type="checkbox" v-model="settings.enabled" />
          启用通知系统
        </label>
      </div>
      <div class="setting-item">
        <label>
          <input type="checkbox" v-model="settings.soundEnabled" />
          启用声音提醒
        </label>
      </div>
      <div class="setting-item" v-if="settings.soundEnabled">
        <label>提示音选择</label>
        <select v-model="settings.soundFile">
          <option value="default">默认</option>
          <option value="notify">通知音</option>
          <option value="complete">完成音</option>
          <option value="error">错误音</option>
        </select>
      </div>
    </section>

    <!-- 通知渠道 -->
    <section class="settings-section">
      <h2>通知渠道</h2>
      <div class="channel-list">
        <div v-for="(config, name) in settings.channels" :key="name" class="channel-item">
          <label>
            <input type="checkbox" v-model="config.enabled" />
            {{ getChannelLabel(name) }}
          </label>
          <div class="priority-control" v-if="config.enabled">
            <span>优先级: {{ config.priority }}</span>
            <button @click="changePriority(name, -1)" :disabled="config.priority <= 1">↑</button>
            <button @click="changePriority(name, 1)" :disabled="config.priority >= 3">↓</button>
          </div>
        </div>
      </div>
    </section>

    <!-- Hook 配置 -->
    <section class="settings-section">
      <h2>事件配置</h2>
      <div class="hook-table">
        <div class="hook-header">
          <span>事件类型</span>
          <span>启用</span>
          <span>声音</span>
        </div>
        <div v-for="(config, name) in settings.hooks" :key="name" class="hook-row">
          <span class="hook-name">{{ getHookLabel(name) }}</span>
          <input type="checkbox" v-model="config.enabled" />
          <input type="checkbox" v-model="config.sound" :disabled="!config.enabled" />
        </div>
      </div>
    </section>

    <!-- 操作按钮 -->
    <div class="settings-actions">
      <button class="btn-primary" @click="saveSettings" :disabled="saving">
        {{ saving ? '保存中...' : '保存设置' }}
      </button>
      <button class="btn-secondary" @click="resetSettings">重置</button>
      <button class="btn-test" @click="sendTest">发送测试通知</button>
    </div>

    <!-- Toast 提示 -->
    <div v-if="toast.show" class="toast-message" :class="toast.type">
      {{ toast.message }}
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue';
import { getSettings, updateSettings, getStatus, sendTestNotification } from '../api/notification';

const settings = reactive({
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
});

const wsConnected = ref(false);
const saving = ref(false);
const toast = reactive({ show: false, message: '', type: 'success' });

const channelLabels = {
  system: '系统通知',
  desktop: '桌面弹窗',
  web: 'Web 推送'
};

const hookLabels = {
  'user-prompt-submit': '用户发送消息',
  'tool-use-start': '工具开始执行',
  'tool-use-end': '工具执行完成',
  'notification': 'Claude 通知',
  'stop': '任务停止/完成'
};

function getChannelLabel(name) {
  return channelLabels[name] || name;
}

function getHookLabel(name) {
  return hookLabels[name] || name;
}

function changePriority(channel, delta) {
  const current = settings.channels[channel].priority;
  const newPriority = current + delta;
  if (newPriority >= 1 && newPriority <= 3) {
    // 交换优先级
    Object.keys(settings.channels).forEach(key => {
      if (settings.channels[key].priority === newPriority) {
        settings.channels[key].priority = current;
      }
    });
    settings.channels[channel].priority = newPriority;
  }
}

async function loadSettings() {
  try {
    const data = await getSettings();
    Object.assign(settings, data);
  } catch (err) {
    showToast('加载配置失败', 'error');
  }
}

async function loadStatus() {
  try {
    const data = await getStatus();
    wsConnected.value = data.websocket.connected;
  } catch (err) {
    wsConnected.value = false;
  }
}

async function saveSettings() {
  saving.value = true;
  try {
    await updateSettings(settings);
    showToast('设置已保存', 'success');
  } catch (err) {
    showToast('保存失败: ' + err.message, 'error');
  } finally {
    saving.value = false;
  }
}

function resetSettings() {
  loadSettings();
  showToast('已重置为保存的配置', 'info');
}

async function sendTest() {
  try {
    await sendTestNotification('stop', 'test-workspace', '这是一条测试通知');
    showToast('测试通知已发送', 'success');
  } catch (err) {
    showToast('发送失败: ' + err.message, 'error');
  }
}

function showToast(message, type = 'success') {
  toast.message = message;
  toast.type = type;
  toast.show = true;
  setTimeout(() => {
    toast.show = false;
  }, 3000);
}

onMounted(() => {
  loadSettings();
  loadStatus();
  // 定期检查连接状态
  setInterval(loadStatus, 5000);
});
</script>

<style scoped>
.notification-settings {
  max-width: 800px;
  margin: 0 auto;
  padding: 20px;
}

.settings-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
}

.settings-header h1 {
  color: #fff;
  font-size: 24px;
}

.status-badge {
  padding: 6px 12px;
  border-radius: 4px;
  font-size: 12px;
  background: #333;
  color: #666;
}

.status-badge.connected {
  background: #065f46;
  color: #10b981;
}

.settings-section {
  background: #16213e;
  border-radius: 8px;
  padding: 20px;
  margin-bottom: 20px;
}

.settings-section h2 {
  color: #fff;
  font-size: 16px;
  margin-bottom: 16px;
  padding-bottom: 8px;
  border-bottom: 1px solid #333;
}

.setting-item {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.setting-item label {
  color: #e0e0e0;
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}

.setting-item select {
  background: #1a1a2e;
  color: #fff;
  border: 1px solid #333;
  padding: 8px 12px;
  border-radius: 4px;
}

.channel-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.channel-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px;
  background: #1a1a2e;
  border-radius: 6px;
}

.channel-item label {
  color: #e0e0e0;
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}

.priority-control {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #aaa;
  font-size: 12px;
}

.priority-control button {
  background: #333;
  border: none;
  color: #fff;
  width: 24px;
  height: 24px;
  border-radius: 4px;
  cursor: pointer;
}

.priority-control button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.hook-table {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.hook-header, .hook-row {
  display: grid;
  grid-template-columns: 1fr 60px 60px;
  gap: 12px;
  padding: 12px;
  align-items: center;
}

.hook-header {
  background: #1a1a2e;
  border-radius: 6px 6px 0 0;
  color: #aaa;
  font-size: 12px;
  font-weight: 600;
}

.hook-row {
  background: #0d1117;
  border-radius: 0 0 6px 6px;
}

.hook-name {
  color: #e0e0e0;
}

.settings-actions {
  display: flex;
  gap: 12px;
  margin-top: 24px;
}

.btn-primary, .btn-secondary, .btn-test {
  padding: 12px 24px;
  border-radius: 6px;
  font-size: 14px;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-primary {
  background: #0f4c75;
  color: #fff;
  border: none;
}

.btn-primary:hover:not(:disabled) {
  background: #1a5f8a;
}

.btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-secondary {
  background: transparent;
  color: #aaa;
  border: 1px solid #333;
}

.btn-secondary:hover {
  border-color: #666;
  color: #fff;
}

.btn-test {
  background: #065f46;
  color: #10b981;
  border: 1px solid #10b981;
}

.btn-test:hover {
  background: #10b981;
  color: #fff;
}

.toast-message {
  position: fixed;
  bottom: 20px;
  left: 50%;
  transform: translateX(-50%);
  padding: 12px 24px;
  border-radius: 6px;
  font-size: 14px;
  z-index: 1000;
}

.toast-message.success {
  background: #065f46;
  color: #10b981;
}

.toast-message.error {
  background: #7f1d1d;
  color: #ef4444;
}

.toast-message.info {
  background: #1e3a5f;
  color: #3b82f6;
}
</style>
```

- [ ] **Step 2: 提交**

```bash
git add web/client/src/views/NotificationSettings.vue
git commit -m "feat(client): 添加通知设置页面"
```

---

## Task 12: 前端路由配置

**Files:**
- Modify: `web/client/src/router.js`
- Modify: `web/client/src/App.vue`

- [ ] **Step 1: 添加通知设置路由**

Modify `web/client/src/router.js`:

```javascript
import { createRouter, createWebHistory } from 'vue-router';
import ConfigList from './components/ConfigList.vue';
import WorkspaceList from './components/WorkspaceList.vue';
import WorkspaceDetail from './components/WorkspaceDetail.vue';
import NotificationSettings from './views/NotificationSettings.vue';

const routes = [
  { path: '/', name: 'config-list', component: ConfigList },
  { path: '/workspaces', name: 'workspace-list', component: WorkspaceList },
  { path: '/workspaces/new', name: 'workspace-new', component: WorkspaceDetail },
  { path: '/workspaces/:id', name: 'workspace-detail', component: WorkspaceDetail },
  { path: '/notifications', name: 'notification-settings', component: NotificationSettings }
];

const router = createRouter({
  history: createWebHistory(),
  routes
});

export default router;
```

- [ ] **Step 2: 修改 App.vue 添加全局通知组件**

Read current `web/client/src/App.vue` and modify to add NotificationToast component:

```vue
<template>
  <div id="app" class="min-h-screen bg-gnc-bg">
    <NotificationToast />
    <nav class="flex gap-4 p-4 bg-gnc-card border-b border-gray-700">
      <router-link to="/" class="text-gray-300 hover:text-white">配置管理</router-link>
      <router-link to="/workspaces" class="text-gray-300 hover:text-white">工作区</router-link>
      <router-link to="/notifications" class="text-gray-300 hover:text-white">通知设置</router-link>
    </nav>
    <main class="p-4">
      <router-view />
    </main>
  </div>
</template>

<script setup>
import { RouterLink, RouterView } from 'vue-router';
import NotificationToast from './components/NotificationToast.vue';
</script>
```

**注意：** 根据现有 App.vue 结构调整，保留原有样式类名，仅需：
1. 导入 NotificationToast 组件
2. 在 template 顶部添加 `<NotificationToast />`
3. 在导航栏添加通知设置链接

- [ ] **Step 3: 提交**

```bash
git add web/client/src/router.js web/client/src/App.vue
git commit -m "feat(client): 添加通知设置路由和全局通知组件"
```

---

## Task 13: 构建和集成测试

**Files:**
- Test: 全系统集成测试

- [ ] **Step 1: 构建前端**

```bash
cd ~/.gnc/web/client && npm run build
```

Expected: 构建成功，dist 目录更新

- [ ] **Step 2: 启动后端服务**

```bash
cd ~/.gnc/web/server && npm start &
# Windows PowerShell: Start-Sleep -Seconds 3
# Git Bash / Linux: sleep 3
sleep 3
```

Expected: 服务启动在 http://localhost:3000

- [ ] **Step 3: 测试 API 端点**

```bash
# 测试获取配置
curl http://localhost:3000/api/notifications/settings

# 测试发送通知
curl -X POST http://localhost:3000/api/notifications \
  -H "Content-Type: application/json" \
  -d '{"type":"stop","workspace":"test","message":"集成测试通知"}'

# 测试 WebSocket 状态
curl http://localhost:3000/api/notifications/status
```

Expected: 所有 API 返回正确响应

- [ ] **Step 4: 测试 PowerShell 脚本**

```powershell
# 测试 Hook Handler
powershell -File ~/.gnc/scripts/notify-hook.ps1 -Event stop -Workspace "test" -Message "脚本测试"

# 测试系统通知
powershell -File ~/.gnc/scripts/system-toast.ps1 -Title "测试" -Message "系统通知测试" -Workspace "test"

# 测试桌面弹窗
powershell -File ~/.gnc/scripts/desktop-toast.ps1 -Title "测试" -Workspace "test" -Message "桌面弹窗测试"
```

Expected: 各脚本正常执行，显示对应通知

- [ ] **Step 5: 最终提交**

```bash
git add -A
git commit -m "feat: 完成 GNC 通知系统集成测试"
```

---

## 执行完成检查清单

- [ ] 后端 WebSocket 服务正常运行
- [ ] 通知 API 所有端点响应正确
- [ ] PowerShell Hook Handler 脚本可正常触发通知
- [ ] 系统通知脚本可显示 Windows Toast
- [ ] 桌面弹窗脚本可显示 WPF 窗口
- [ ] 声音播放脚本可播放提示音
- [ ] 前端通知设置页面可访问和保存配置
- [ ] 前端 WebSocket 可接收实时通知
- [ ] 前端 Toast 组件可显示通知

---

## 使用说明

### 配置 Claude Code Hooks

在 Claude Code 配置文件（`~/.claude/settings.json` 或项目级配置）中添加：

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

### 安装 BurntToast（推荐）

```powershell
Install-Module -Name BurntToast -Scope CurrentUser -Force
```

### 添加提示音文件

将 `.wav` 格式的音频文件放入 `~/.gnc/sounds/` 目录。