<template>
  <TransitionGroup name="toast" tag="div" class="notification-container">
    <div
      v-for="notification in notifications"
      :key="notification.id"
      class="notification-toast"
      :class="getTypeClass(notification.type)"
    >
      <!-- 顶部装饰线 -->
      <div class="toast-decoration"></div>

      <div class="toast-header">
        <span class="toast-icon">{{ getIcon(notification.type) }}</span>
        <span class="toast-title">{{ getTitle(notification.type) }}</span>
        <button class="toast-close" @click="removeNotification(notification.id)">×</button>
      </div>
      <div class="toast-body">
        <div class="toast-workspace">
          <span class="workspace-prefix">&gt;</span>
          <span>{{ notification.workspace }}</span>
        </div>
        <div class="toast-message">{{ notification.message }}</div>
      </div>
      <div class="toast-time">{{ formatTime(notification.timestamp) }}</div>

      <!-- 底部装饰线 -->
      <div class="toast-decoration-bottom"></div>
    </div>
  </TransitionGroup>
</template>

<script setup>
import { ref } from 'vue';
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
    'tool-use-start': '⚙',
    'tool-use-end': '✓',
    'notification': '🔔',
    'stop': '▶'
  };
  return icons[type] || '📢';
}

function getTitle(type) {
  const titles = {
    'user-prompt-submit': 'WAITING_FOR_INPUT',
    'tool-use-start': 'PROGRESS_UPDATE',
    'tool-use-end': 'PROGRESS_UPDATE',
    'notification': 'CLAUDE_NOTIFICATION',
    'stop': 'TASK_COMPLETED'
  };
  return titles[type] || 'GNC_NOTIFICATION';
}

function getTypeClass(type) {
  if (type === 'notification') return 'toast-warning';
  if (type === 'stop') return 'toast-success';
  return 'toast-info';
}

function formatTime(timestamp) {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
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
  top: 100px;
  right: 24px;
  z-index: 9999;
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-width: 380px;
  pointer-events: none;
}

.notification-container > * {
  pointer-events: auto;
}

.notification-toast {
  position: relative;
  background: rgba(13, 21, 37, 0.95);
  backdrop-filter: blur(12px);
  border-radius: 12px;
  padding: 16px 20px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5);
  border: 1px solid rgba(0, 240, 255, 0.2);
  overflow: hidden;
}

.toast-decoration {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 2px;
  background: linear-gradient(90deg, transparent, #00f0ff, transparent);
}

.toast-decoration-bottom {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(0, 240, 255, 0.5), transparent);
}

.toast-success .toast-decoration {
  background: linear-gradient(90deg, transparent, #10b981, transparent);
}

.toast-success .toast-decoration-bottom {
  background: linear-gradient(90deg, transparent, rgba(16, 185, 129, 0.5), transparent);
}

.toast-warning .toast-decoration {
  background: linear-gradient(90deg, transparent, #f59e0b, transparent);
}

.toast-warning .toast-decoration-bottom {
  background: linear-gradient(90deg, transparent, rgba(245, 158, 11, 0.5), transparent);
}

.toast-info .toast-decoration {
  background: linear-gradient(90deg, transparent, #3b82f6, transparent);
}

.toast-info .toast-decoration-bottom {
  background: linear-gradient(90deg, transparent, rgba(59, 130, 246, 0.5), transparent);
}

.toast-header {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
}

.toast-icon {
  font-size: 18px;
}

.toast-title {
  font-weight: 600;
  color: #fff;
  flex: 1;
  font-family: 'JetBrains Mono', monospace;
  font-size: 12px;
  letter-spacing: 0.5px;
  text-transform: uppercase;
}

.toast-close {
  background: transparent;
  border: none;
  color: #666;
  cursor: pointer;
  font-size: 20px;
  padding: 0;
  line-height: 1;
  transition: color 0.2s;
}

.toast-close:hover {
  color: #00f0ff;
}

.toast-body {
  margin-bottom: 8px;
}

.toast-workspace {
  color: #aaa;
  font-size: 11px;
  margin-bottom: 6px;
  font-family: 'JetBrains Mono', monospace;
  display: flex;
  align-items: center;
  gap: 6px;
}

.workspace-prefix {
  color: #00f0ff/60;
}

.toast-message {
  color: #e0e0e0;
  font-size: 14px;
  line-height: 1.5;
}

.toast-time {
  color: #666;
  font-size: 10px;
  font-family: 'JetBrains Mono', monospace;
  text-align: right;
}

/* Transition animations */
.toast-enter-active,
.toast-leave-active {
  transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
}

.toast-enter-from {
  opacity: 0;
  transform: translateX(100%) scale(0.9);
}

.toast-leave-to {
  opacity: 0;
  transform: translateX(100%) scale(0.9);
}
</style>