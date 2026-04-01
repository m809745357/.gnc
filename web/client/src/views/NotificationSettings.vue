<template>
  <div class="notification-settings relative">
    <!-- 页面头部 -->
    <header class="relative z-10 mb-8">
      <div class="max-w-7xl mx-auto px-6">
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
          <!-- 标题区域 -->
          <div class="flex items-center gap-4">
            <div class="relative">
              <div class="absolute -inset-2 bg-[#00f0ff]/20 rounded-lg blur-md"></div>
              <div class="relative w-12 h-12 flex items-center justify-center bg-[#0d1525] border border-[#00f0ff]/40 rounded-lg">
                <span class="text-[#00f0ff] text-2xl">🔔</span>
              </div>
            </div>
            <div>
              <h1 class="text-3xl font-bold text-white font-mono tracking-tight">
                NOTIFICATION_SETTINGS
              </h1>
              <div class="flex items-center gap-2 mt-1">
                <span class="w-1.5 h-1.5 bg-[#00f0ff] animate-pulse"></span>
                <span class="text-xs text-[#00f0ff]/60 font-mono">GNC NOTIFICATION SYSTEM</span>
              </div>
            </div>
          </div>

          <!-- 连接状态 -->
          <div class="flex items-center gap-3">
            <div class="status-badge" :class="{ connected: wsConnected }">
              <span class="status-dot"></span>
              <span>{{ wsConnected ? 'CONNECTED' : 'DISCONNECTED' }}</span>
            </div>
          </div>
        </div>
      </div>
    </header>

    <!-- 主内容区 -->
    <main class="relative z-10 max-w-7xl mx-auto px-6 pb-20">
      <div class="space-y-6">
        <!-- 基本设置 -->
        <section class="settings-card">
          <div class="settings-header">
            <span class="section-icon">⚙</span>
            <h2>BASIC_SETTINGS</h2>
          </div>

          <div class="settings-body">
            <div class="setting-item">
              <label class="checkbox-label">
                <input type="checkbox" v-model="settings.enabled" class="custom-checkbox" />
                <span class="checkmark"></span>
                <span class="label-text">ENABLE_NOTIFICATION_SYSTEM</span>
              </label>
            </div>

            <div class="setting-item">
              <label class="checkbox-label">
                <input type="checkbox" v-model="settings.soundEnabled" class="custom-checkbox" />
                <span class="checkmark"></span>
                <span class="label-text">ENABLE_SOUND_NOTIFICATIONS</span>
              </label>
            </div>

            <div class="setting-item" v-if="settings.soundEnabled">
              <div class="select-wrapper">
                <label class="select-label">NOTIFICATION_SOUND</label>
                <select v-model="settings.soundFile" class="custom-select">
                  <option value="default">DEFAULT</option>
                  <option value="notify">NOTIFICATION</option>
                  <option value="complete">COMPLETE</option>
                  <option value="error">ERROR</option>
                </select>
                <div class="select-arrow">▼</div>
              </div>
            </div>
          </div>
        </section>

        <!-- 通知渠道 -->
        <section class="settings-card">
          <div class="settings-header">
            <span class="section-icon">📡</span>
            <h2>NOTIFICATION_CHANNELS</h2>
          </div>

          <div class="settings-body">
            <div v-for="(config, name) in settings.channels" :key="name" class="channel-item">
              <label class="checkbox-label">
                <input type="checkbox" v-model="config.enabled" class="custom-checkbox" />
                <span class="checkmark"></span>
                <span class="label-text">{{ getChannelLabel(name) }}</span>
              </label>
              <div class="priority-control" v-if="config.enabled">
                <span class="priority-label">PRIORITY: {{ config.priority }}</span>
                <button @click="changePriority(name, -1)" :disabled="config.priority <= 1" class="priority-btn">▲</button>
                <button @click="changePriority(name, 1)" :disabled="config.priority >= 3" class="priority-btn">▼</button>
              </div>
            </div>
          </div>
        </section>

        <!-- Hook 配置 -->
        <section class="settings-card">
          <div class="settings-header">
            <span class="section-icon">⚡</span>
            <h2>EVENT_CONFIGURATION</h2>
          </div>

          <div class="settings-body">
            <div class="hook-table">
              <div class="hook-header">
                <span>EVENT_TYPE</span>
                <span>ENABLE</span>
                <span>SOUND</span>
              </div>
              <div v-for="(config, name) in settings.hooks" :key="name" class="hook-row">
                <span class="hook-name">{{ getHookLabel(name) }}</span>
                <div class="hook-checkbox">
                  <input type="checkbox" v-model="config.enabled" class="custom-checkbox" />
                  <span class="checkmark"></span>
                </div>
                <div class="hook-checkbox">
                  <input type="checkbox" v-model="config.sound" :disabled="!config.enabled" class="custom-checkbox" />
                  <span class="checkmark"></span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- 操作按钮 -->
        <div class="settings-actions">
          <button class="btn-primary" @click="saveSettings" :disabled="saving">
            <span v-if="!saving">SAVE_SETTINGS</span>
            <span v-else>SAVING...</span>
          </button>
          <button class="btn-secondary" @click="resetSettings">RESET</button>
          <button class="btn-test" @click="sendTest">TEST_NOTIFICATION</button>
        </div>
      </div>
    </main>

    <!-- Toast 提示 -->
    <Transition name="toast">
      <div v-if="toast.show" class="toast-message" :class="toast.type">
        <span class="toast-icon">{{ toast.type === 'success' ? '✓' : toast.type === 'error' ? '✕' : 'ℹ' }}</span>
        <span class="toast-text">{{ toast.message }}</span>
      </div>
    </Transition>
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
  system: 'SYSTEM_NOTIFICATION',
  desktop: 'DESKTOP_POPUP',
  web: 'WEB_PUSH'
};

const hookLabels = {
  'user-prompt-submit': 'USER_SEND_MESSAGE',
  'tool-use-start': 'TOOL_START',
  'tool-use-end': 'TOOL_COMPLETE',
  'notification': 'CLAUDE_NOTIFICATION',
  'stop': 'TASK_STOP_COMPLETE'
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
    showToast('LOAD_CONFIG_FAILED', 'error');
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
    showToast('SETTINGS_SAVED', 'success');
  } catch (err) {
    showToast('SAVE_FAILED: ' + err.message, 'error');
  } finally {
    saving.value = false;
  }
}

function resetSettings() {
  loadSettings();
  showToast('RESET_TO_SAVED_CONFIG', 'info');
}

async function sendTest() {
  try {
    await sendTestNotification('stop', 'test-workspace', 'This is a test notification');
    showToast('TEST_NOTIFICATION_SENT', 'success');
  } catch (err) {
    showToast('SEND_FAILED: ' + err.message, 'error');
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
  min-height: 100vh;
}

/* 状态徽章 */
.status-badge {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  border-radius: 6px;
  font-size: 12px;
  font-family: 'JetBrains Mono', monospace;
  background: #1a1a2e;
  color: #666;
  border: 1px solid #333;
}

.status-badge.connected {
  background: #065f46;
  color: #10b981;
  border-color: rgba(16, 185, 129, 0.5);
}

.status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #666;
  animation: pulse 2s ease-in-out infinite;
}

.status-badge.connected .status-dot {
  background: #10b981;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
}

/* 设置卡片 */
.settings-card {
  position: relative;
  background: rgba(13, 21, 37, 0.8);
  backdrop-filter: blur(8px);
  border-radius: 12px;
  border: 1px solid rgba(0, 240, 255, 0.2);
  overflow: hidden;
}

.settings-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 1px;
  background: linear-gradient(90deg, rgba(0, 240, 255, 0.3), transparent, rgba(0, 240, 255, 0.3));
}

.settings-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 20px 24px;
  border-bottom: 1px solid rgba(0, 240, 255, 0.1);
}

.section-icon {
  font-size: 20px;
}

.settings-header h2 {
  color: #fff;
  font-size: 16px;
  font-weight: 600;
  font-family: 'JetBrains Mono', monospace;
  letter-spacing: 0.5px;
}

.settings-body {
  padding: 20px 24px;
}

/* 设置项 */
.setting-item {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}

.setting-item:last-child {
  margin-bottom: 0;
}

/* 复选框 */
.checkbox-label {
  display: flex;
  align-items: center;
  gap: 12px;
  cursor: pointer;
  user-select: none;
}

.custom-checkbox {
  position: relative;
  width: 20px;
  height: 20px;
  appearance: none;
  border: 2px solid rgba(0, 240, 255, 0.4);
  border-radius: 4px;
  background: transparent;
  cursor: pointer;
  transition: all 0.2s;
}

.custom-checkbox:checked {
  background: #00f0ff;
  border-color: #00f0ff;
}

.custom-checkbox:checked::after {
  content: '✓';
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  color: #0a0e27;
  font-size: 12px;
  font-weight: bold;
}

.custom-checkbox:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.checkmark {
  display: none;
}

.label-text {
  color: #e0e0e0;
  font-size: 14px;
  font-family: 'JetBrains Mono', monospace;
}

/* 下拉选择 */
.select-wrapper {
  position: relative;
  width: 100%;
}

.select-label {
  display: block;
  color: #e0e0e0;
  font-size: 14px;
  font-family: 'JetBrains Mono', monospace;
  margin-bottom: 8px;
}

.custom-select {
  width: 100%;
  padding: 10px 36px 10px 12px;
  background: #0a0e27;
  border: 1px solid rgba(0, 240, 255, 0.2);
  border-radius: 6px;
  color: #fff;
  font-family: inherit;
  font-size: 14px;
  appearance: none;
  cursor: pointer;
  transition: border-color 0.2s;
}

.custom-select:focus {
  outline: none;
  border-color: #00f0ff;
}

.custom-select option {
  background: #0a0e27;
  color: #fff;
}

.select-arrow {
  position: absolute;
  right: 12px;
  top: 50%;
  transform: translateY(-50%);
  pointer-events: none;
  color: rgba(0, 240, 255, 0.6);
  font-size: 12px;
}

/* 渠道项 */
.channel-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px;
  background: rgba(10, 14, 39, 0.5);
  border-radius: 8px;
  border: 1px solid rgba(0, 240, 255, 0.1);
  margin-bottom: 12px;
}

.channel-item:last-child {
  margin-bottom: 0;
}

.priority-control {
  display: flex;
  align-items: center;
  gap: 12px;
}

.priority-label {
  color: #aaa;
  font-size: 12px;
  font-family: 'JetBrains Mono', monospace;
}

.priority-btn {
  width: 28px;
  height: 28px;
  background: #1a1a2e;
  border: 1px solid rgba(0, 240, 255, 0.2);
  color: #00f0ff;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
}

.priority-btn:hover:not(:disabled) {
  background: rgba(0, 240, 255, 0.1);
  border-color: #00f0ff;
}

.priority-btn:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

/* Hook 表格 */
.hook-table {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.hook-header, .hook-row {
  display: grid;
  grid-template-columns: 1fr 60px 60px;
  gap: 12px;
  padding: 12px 16px;
  align-items: center;
}

.hook-header {
  background: rgba(10, 14, 39, 0.5);
  border-radius: 8px 8px 0 0;
  color: #aaa;
  font-size: 12px;
  font-weight: 600;
  font-family: 'JetBrains Mono', monospace;
  text-transform: uppercase;
}

.hook-row {
  background: transparent;
  border-radius: 0 0 8px 8px;
  border: 1px solid rgba(0, 240, 255, 0.1);
}

.hook-name {
  color: #e0e0e0;
  font-family: 'JetBrains Mono', monospace;
  font-size: 14px;
}

.hook-checkbox {
  display: flex;
  align-items: center;
  justify-content: center;
}

/* 操作按钮 */
.settings-actions {
  display: flex;
  gap: 12px;
  margin-top: 24px;
}

.btn-primary, .btn-secondary, .btn-test {
  padding: 12px 24px;
  border-radius: 6px;
  font-size: 14px;
  font-family: 'JetBrains Mono', monospace;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
  border: none;
}

.btn-primary {
  background: #00f0ff;
  color: #0a0e27;
  box-shadow: 0 0 20px rgba(0, 240, 255, 0.2);
}

.btn-primary:hover:not(:disabled) {
  background: #00f0ff;
  box-shadow: 0 0 30px rgba(0, 240, 255, 0.4);
  transform: translateY(-1px);
}

.btn-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-secondary {
  background: transparent;
  color: #aaa;
  border: 1px solid rgba(0, 240, 255, 0.3);
}

.btn-secondary:hover {
  border-color: #00f0ff;
  color: #00f0ff;
}

.btn-test {
  background: #065f46;
  color: #10b981;
  border: 1px solid #10b981;
  box-shadow: 0 0 15px rgba(16, 185, 129, 0.2);
}

.btn-test:hover {
  background: #10b981;
  color: #fff;
  box-shadow: 0 0 25px rgba(16, 185, 129, 0.4);
  transform: translateY(-1px);
}

/* Toast */
.toast-message {
  position: fixed;
  bottom: 24px;
  left: 50%;
  transform: translateX(-50%);
  padding: 12px 24px;
  border-radius: 6px;
  font-size: 14px;
  font-family: 'JetBrains Mono', monospace;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 12px;
  z-index: 1000;
  backdrop-filter: blur(8px);
}

.toast-message.success {
  background: rgba(6, 95, 70, 0.9);
  color: #10b981;
  border: 1px solid #10b981;
  box-shadow: 0 0 20px rgba(16, 185, 129, 0.3);
}

.toast-message.error {
  background: rgba(127, 29, 29, 0.9);
  color: #ef4444;
  border: 1px solid #ef4444;
  box-shadow: 0 0 20px rgba(239, 68, 68, 0.3);
}

.toast-message.info {
  background: rgba(30, 58, 95, 0.9);
  color: #3b82f6;
  border: 1px solid #3b82f6;
  box-shadow: 0 0 20px rgba(59, 130, 246, 0.3);
}

.toast-enter-active, .toast-leave-active {
  transition: all 0.3s ease;
}

.toast-enter-from, .toast-leave-to {
  opacity: 0;
  transform: translateX(-50%) translateY(20px);
}
</style>