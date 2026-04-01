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