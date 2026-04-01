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