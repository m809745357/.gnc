<template>
  <Transition
    enter-active-class="transition ease-out duration-200"
    enter-from-class="opacity-0"
    enter-to-class="opacity-100"
    leave-active-class="transition ease-in duration-150"
    leave-from-class="opacity-100"
    leave-to-class="opacity-0"
  >
    <div v-if="show" class="confirm-dialog-overlay" @click="handleOverlayClick" @keydown.esc="handleEsc">
      <div class="confirm-dialog-backdrop"></div>

      <Transition
        enter-active-class="transition ease-out duration-200"
        enter-from-class="opacity-0 scale-95"
        enter-to-class="opacity-100 scale-100"
        leave-active-class="transition ease-in duration-150"
        leave-from-class="opacity-100 scale-100"
        leave-to-class="opacity-0 scale-95"
      >
        <div v-if="show" class="confirm-dialog" @click.stop>
          <!-- 顶部装饰线 -->
          <div class="confirm-dialog-line confirm-dialog-line--top"></div>

          <!-- 图标 -->
          <div class="confirm-icon" :class="`confirm-icon--${type}`">
            {{ iconMap[type] }}
          </div>

          <!-- 标题 -->
          <h3 class="confirm-title">{{ title }}</h3>

          <!-- 内容 -->
          <p v-if="message" class="confirm-message">{{ message }}</p>

          <!-- 自定义内容插槽 -->
          <div v-if="$slots.default" class="confirm-content">
            <slot></slot>
          </div>

          <!-- 确认输入框 -->
          <div v-if="requireConfirm" class="confirm-input-wrapper">
            <label class="confirm-input-label">
              Type <span class="confirm-highlight">{{ confirmValue }}</span> to confirm:
            </label>
            <input
              ref="confirmInputRef"
              v-model="inputConfirmValue"
              type="text"
              class="confirm-input"
              :placeholder="confirmPlaceholder"
              @input="handleInputChange"
            >
          </div>

          <!-- 详细信息 -->
          <div v-if="details && details.length > 0" class="confirm-details">
            <div v-for="(detail, index) in details" :key="index" class="detail-item">
              <span class="detail-label">{{ detail.label }}:</span>
              <span class="detail-value">{{ detail.value }}</span>
            </div>
          </div>

          <!-- 按钮组 -->
          <div class="confirm-actions">
            <Button
              v-if="showCancel"
              variant="ghost"
              size="md"
              @click="handleCancel"
            >
              {{ cancelText }}
            </Button>
            <Button
              :variant="confirmVariant"
              size="md"
              :disabled="requireConfirm && !canConfirm"
              @click="handleConfirm"
            >
              {{ confirmText }}
            </Button>
          </div>

          <!-- 底部装饰线 -->
          <div class="confirm-dialog-line confirm-dialog-line--bottom"></div>
        </div>
      </Transition>
    </div>
  </Transition>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import Button from './Button.vue'

const props = defineProps({
  show: {
    type: Boolean,
    default: false
  },
  title: {
    type: String,
    default: 'Confirm Action'
  },
  message: {
    type: String,
    default: ''
  },
  type: {
    type: String,
    default: 'warning',
    validator: (value) => ['info', 'warning', 'error', 'danger'].includes(value)
  },
  confirmText: {
    type: String,
    default: 'Confirm'
  },
  cancelText: {
    type: String,
    default: 'Cancel'
  },
  showCancel: {
    type: Boolean,
    default: true
  },
  closeOnOverlay: {
    type: Boolean,
    default: true
  },
  details: {
    type: Array,
    default: () => []
  },
  requireConfirm: {
    type: Boolean,
    default: false
  },
  confirmValue: {
    type: String,
    default: ''
  },
  confirmPlaceholder: {
    type: String,
    default: 'Type to confirm'
  }
})

const emit = defineEmits(['confirm', 'cancel', 'close'])

const confirmInputRef = ref(null)
const inputConfirmValue = ref('')

// 监听 show 变化，自动聚焦输入框
watch(() => props.show, (newValue) => {
  if (newValue && props.requireConfirm) {
    setTimeout(() => {
      confirmInputRef.value?.focus()
    }, 100)
  } else if (!newValue) {
    inputConfirmValue.value = ''
  }
})

const iconMap = {
  info: 'ℹ',
  warning: '⚠',
  error: '✕',
  danger: '⚠'
}

const confirmVariant = computed(() => {
  if (props.type === 'danger' || props.type === 'error') return 'error'
  if (props.type === 'warning') return 'warning'
  return 'primary'
})

const canConfirm = computed(() => {
  if (!props.requireConfirm) return true
  return inputConfirmValue.value === props.confirmValue
})

const handleConfirm = () => {
  if (!canConfirm.value) return
  emit('confirm')
}

const handleInputChange = () => {
  // 输入变化时可以做些验证或其他处理
}

const handleCancel = () => {
  emit('cancel')
}

const handleClose = () => {
  emit('close')
}

const handleOverlayClick = () => {
  if (props.closeOnOverlay) {
    handleClose()
  }
}

const handleEsc = () => {
  handleClose()
}

// 暴露方法给父组件
defineExpose({
  confirm: handleConfirm,
  cancel: handleCancel,
  close: handleClose
})
</script>

<style scoped>
.confirm-dialog-overlay {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}

.confirm-dialog-backdrop {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.8);
  backdrop-filter: blur(4px);
}

.confirm-dialog {
  position: relative;
  width: 100%;
  max-width: 450px;
  background: rgba(13, 21, 37, 0.95);
  border: 1px solid rgba(0, 240, 255, 0.3);
  border-radius: 12px;
  padding: 2rem;
  box-shadow: 0 0 40px rgba(0, 240, 255, 0.15),
              0 0 80px rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(20px);
}

.confirm-dialog-line {
  position: absolute;
  left: 0;
  right: 0;
  height: 1px;
  background: linear-gradient(
    90deg,
    transparent,
    rgba(0, 240, 255, 0.5),
    transparent
  );
}

.confirm-dialog-line--top {
  top: 0;
}

.confirm-dialog-line--bottom {
  bottom: 0;
}

.confirm-icon {
  width: 64px;
  height: 64px;
  margin: 0 auto 1.5rem;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 2rem;
  border-radius: 50%;
  position: relative;
}

.confirm-icon::before {
  content: '';
  position: absolute;
  inset: -4px;
  border-radius: 50%;
  background: inherit;
  opacity: 0.2;
  filter: blur(8px);
  animation: icon-pulse 2s ease-in-out infinite;
}

@keyframes icon-pulse {
  0%, 100% {
    transform: scale(1);
    opacity: 0.2;
  }
  50% {
    transform: scale(1.1);
    opacity: 0.3;
  }
}

.confirm-icon--info {
  background: rgba(0, 240, 255, 0.1);
  border: 2px solid rgba(0, 240, 255, 0.3);
  color: #00f0ff;
}

.confirm-icon--warning {
  background: rgba(255, 214, 10, 0.1);
  border: 2px solid rgba(255, 214, 10, 0.3);
  color: #ffd60a;
}

.confirm-icon--error,
.confirm-icon--danger {
  background: rgba(255, 159, 28, 0.1);
  border: 2px solid rgba(255, 159, 28, 0.3);
  color: #ff9f1c;
  animation: icon-pulse 1s ease-in-out infinite;
}

.confirm-title {
  font-family: 'Orbitron', -apple-system, sans-serif;
  font-size: 1.25rem;
  font-weight: 700;
  text-align: center;
  color: #ffffff;
  margin: 0 0 1rem 0;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.confirm-message {
  text-align: center;
  color: #9ca3af;
  font-size: 0.9375rem;
  line-height: 1.5;
  margin: 0 0 1.5rem 0;
  font-family: 'JetBrains Mono', monospace;
}

.confirm-content {
  margin-bottom: 1.5rem;
}

.confirm-input-wrapper {
  margin-bottom: 1.5rem;
}

.confirm-input-label {
  display: block;
  font-size: 0.875rem;
  color: #9ca3af;
  margin-bottom: 0.5rem;
  font-family: 'JetBrains Mono', monospace;
}

.confirm-highlight {
  color: #00f0ff;
  font-weight: 700;
  background: rgba(0, 240, 255, 0.1);
  padding: 0.125rem 0.375rem;
  border-radius: 4px;
}

.confirm-input {
  width: 100%;
  padding: 0.75rem 1rem;
  background: rgba(0, 240, 255, 0.05);
  border: 1px solid rgba(0, 240, 255, 0.2);
  border-radius: 8px;
  color: #ffffff;
  font-size: 0.9375rem;
  font-family: 'JetBrains Mono', monospace;
  transition: all 0.3s ease;
  outline: none;
}

.confirm-input:focus {
  border-color: #00f0ff;
  box-shadow: 0 0 0 3px rgba(0, 240, 255, 0.1);
}

.confirm-input::placeholder {
  color: #6b7280;
}

.confirm-details {
  background: rgba(0, 240, 255, 0.05);
  border: 1px solid rgba(0, 240, 255, 0.1);
  border-radius: 8px;
  padding: 1rem;
  margin-bottom: 1.5rem;
}

.detail-item {
  display: flex;
  justify-content: space-between;
  padding: 0.5rem 0;
  font-size: 0.875rem;
  font-family: 'JetBrains Mono', monospace;
}

.detail-item:not(:last-child) {
  border-bottom: 1px solid rgba(0, 240, 255, 0.1);
}

.detail-label {
  color: #6b7280;
}

.detail-value {
  color: #00f0ff;
  font-weight: 600;
}

.confirm-actions {
  display: flex;
  gap: 0.75rem;
  justify-content: center;
}

/* Type-specific styles */
.confirm-dialog:has(.confirm-icon--danger) {
  border-color: rgba(255, 159, 28, 0.3);
}

.confirm-dialog:has(.confirm-icon--danger) .confirm-dialog-line {
  background: linear-gradient(
    90deg,
    transparent,
    rgba(255, 159, 28, 0.5),
    transparent
  );
}

.confirm-dialog:has(.confirm-icon--warning) {
  border-color: rgba(255, 214, 10, 0.3);
}

.confirm-dialog:has(.confirm-icon--warning) .confirm-dialog-line {
  background: linear-gradient(
    90deg,
    transparent,
    rgba(255, 214, 10, 0.5),
    transparent
  );
}
</style>
