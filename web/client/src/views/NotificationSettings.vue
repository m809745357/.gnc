<template>
  <div class="notification-settings relative">
    <!-- 页面头部 -->
    <PageHeader
      title="NOTIFICATION_SETTINGS"
      subtitle="GNC NOTIFICATION SYSTEM"
      icon="🔔"
    >
      <template #actions>
        <div class="status-badge" :class="{ connected: wsConnected }">
          <span class="status-dot"></span>
          <span>{{ wsConnected ? 'CONNECTED' : 'DISCONNECTED' }}</span>
        </div>
      </template>
    </PageHeader>

    <!-- 主内容区 -->
    <main class="relative z-10 max-w-7xl mx-auto px-6 pb-20">
      <div class="space-y-6">
        <!-- 基本设置 -->
        <SettingsCard title="BASIC_SETTINGS" icon="⚙">
          <SettingsItem
            v-model="settings.enabled"
            label="ENABLE_NOTIFICATION_SYSTEM"
            @update:modelValue="handleSettingChange"
          />
          <SettingsItem
            v-model="settings.soundEnabled"
            label="ENABLE_SOUND_NOTIFICATIONS"
            @update:modelValue="handleSettingChange"
          />
          <div v-if="settings.soundEnabled" class="setting-item">
            <Select
              v-model="settings.soundFile"
              label="NOTIFICATION_SOUND"
              :options="soundOptions"
              @update:modelValue="handleSettingChange"
            />
          </div>
        </SettingsCard>

        <!-- 通知渠道 -->
        <SettingsCard title="NOTIFICATION_CHANNELS" icon="📡">
          <div v-for="(config, name) in settings.channels" :key="name" class="channel-item">
            <SettingsItem
              v-model="config.enabled"
              :label="getChannelLabel(name)"
              @update:modelValue="handleSettingChange"
            />
            <PriorityControl
              v-if="config.enabled"
              :value="config.priority"
              @update:value="(val) => changePriority(name, val)"
            />
          </div>
        </SettingsCard>

        <!-- Hook 配置 -->
        <SettingsCard title="EVENT_CONFIGURATION" icon="⚡">
          <div class="hook-table">
            <div class="hook-header">
              <span>EVENT_TYPE</span>
              <span>ENABLE</span>
              <span>SOUND</span>
            </div>
            <div v-for="(config, name) in settings.hooks" :key="name" class="hook-row">
              <span class="hook-name">{{ getHookLabel(name) }}</span>
              <div class="hook-checkbox">
                <Checkbox v-model="config.enabled" @update:modelValue="handleSettingChange" />
              </div>
              <div class="hook-checkbox">
                <Checkbox v-model="config.sound" :disabled="!config.enabled" @update:modelValue="handleSettingChange" />
              </div>
            </div>
          </div>
        </SettingsCard>

        <!-- 操作按钮 -->
        <div class="settings-actions">
          <Button @click="saveSettings" :disabled="saving" variant="primary">
            {{ saving ? 'SAVING...' : 'SAVE_SETTINGS' }}
          </Button>
          <Button @click="resetSettings" variant="secondary">
            RESET
          </Button>
          <Button @click="sendTest" variant="success">
            TEST_NOTIFICATION
          </Button>
        </div>
      </div>
    </main>

    <!-- Toast 组件 -->
    <Toast ref="toastRef" />
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { getSettings, updateSettings, getStatus, sendTestNotification } from '../api/notification'
import PageHeader from '@/components/base/PageHeader.vue'
import Button from '@/components/base/Button.vue'
import SettingsCard from '@/components/base/SettingsCard.vue'
import SettingsItem from '@/components/base/SettingsItem.vue'
import PriorityControl from '@/components/base/PriorityControl.vue'
import Select from '@/components/base/Select.vue'
import Checkbox from '@/components/base/Checkbox.vue'
import Toast from '@/components/base/Toast.vue'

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
})

const wsConnected = ref(false)
const saving = ref(false)
const toastRef = ref(null)

const channelLabels = {
  system: 'SYSTEM_NOTIFICATION',
  desktop: 'DESKTOP_POPUP',
  web: 'WEB_PUSH'
}

const hookLabels = {
  'user-prompt-submit': 'USER_SEND_MESSAGE',
  'tool-use-start': 'TOOL_START',
  'tool-use-end': 'TOOL_COMPLETE',
  'notification': 'CLAUDE_NOTIFICATION',
  'stop': 'TASK_STOP_COMPLETE'
}

const soundOptions = [
  { value: 'default', label: 'DEFAULT' },
  { value: 'notify', label: 'NOTIFICATION' },
  { value: 'complete', label: 'COMPLETE' },
  { value: 'error', label: 'ERROR' }
]

function getChannelLabel(name) {
  return channelLabels[name] || name
}

function getHookLabel(name) {
  return hookLabels[name] || name
}

function changePriority(channel, value) {
  const current = settings.channels[channel].priority
  if (value >= 1 && value <= 3 && value !== current) {
    // 交换优先级
    Object.keys(settings.channels).forEach(key => {
      if (settings.channels[key].priority === value) {
        settings.channels[key].priority = current
      }
    })
    settings.channels[channel].priority = value
  }
}

function handleSettingChange() {
  // 设置变更时的处理
}

async function loadSettings() {
  try {
    const data = await getSettings()
    Object.assign(settings, data)
  } catch (err) {
    showToast('error', 'Error', 'LOAD_CONFIG_FAILED')
  }
}

async function loadStatus() {
  try {
    const data = await getStatus()
    wsConnected.value = data.websocket.connected
  } catch (err) {
    wsConnected.value = false
  }
}

async function saveSettings() {
  saving.value = true
  try {
    await updateSettings(settings)
    showToast('success', 'Success', 'SETTINGS_SAVED')
  } catch (err) {
    showToast('error', 'Error', 'SAVE_FAILED: ' + err.message)
  } finally {
    saving.value = false
  }
}

function resetSettings() {
  loadSettings()
  showToast('info', 'Info', 'RESET_TO_SAVED_CONFIG')
}

async function sendTest() {
  try {
    await sendTestNotification('stop', 'test-workspace', 'This is a test notification')
    showToast('success', 'Success', 'TEST_NOTIFICATION_SENT')
  } catch (err) {
    showToast('error', 'Error', 'SEND_FAILED: ' + err.message)
  }
}

function showToast(type, title, message) {
  if (toastRef.value) {
    toastRef.value[type]({ title, message })
  }
}

onMounted(() => {
  loadSettings()
  loadStatus()
  // 定期检查连接状态
  setInterval(loadStatus, 5000)
})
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

.setting-item {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}

.setting-item:last-child {
  margin-bottom: 0;
}
</style>
