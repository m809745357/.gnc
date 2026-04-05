<template>
  <Teleport to="body">
    <TransitionGroup name="toast" tag="div" class="gnc-toast-container" :position="position">
      <div
        v-for="toast in toastsList"
        :key="toast.id"
        class="gnc-toast"
        :class="toastClasses(toast)"
        @click="handleClick(toast)"
      >
        <!-- 装饰性边框 -->
        <div class="gnc-toast-border"></div>

        <!-- 图标 -->
        <div class="gnc-toast-icon">
          <component :is="getIcon(toast.type)" />
        </div>

        <!-- 内容 -->
        <div class="gnc-toast-content">
          <div v-if="toast.title" class="gnc-toast-title">{{ toast.title }}</div>
          <div class="gnc-toast-message">{{ toast.message }}</div>
        </div>

        <!-- 关闭按钮 -->
        <button
          v-if="toast.closable !== false"
          class="gnc-toast-close"
          @click.stop="remove(toast.id)"
          aria-label="Close"
        >
          <span class="gnc-toast-close-icon"></span>
        </button>

        <!-- 进度条 -->
        <div
          v-if="toast.duration && toast.duration > 0"
          class="gnc-toast-progress"
          :style="{ animationDuration: `${toast.duration}ms` }"
        ></div>
      </div>
    </TransitionGroup>
  </Teleport>
</template>

<script setup>
import { h, computed, ref } from 'vue'

// Toast 状态管理（全局共享）
const toasts = ref([])

let idCounter = 0
const generateId = () => `toast-${++idCounter}`

// 图标组件
const SuccessIcon = () => h('span', { class: 'icon-success' }, '✓')
const ErrorIcon = () => h('span', { class: 'icon-error' }, '✕')
const WarningIcon = () => h('span', { class: 'icon-warning' }, '⚠')
const InfoIcon = () => h('span', { class: 'icon-info' }, 'ⓘ')

const props = defineProps({
  position: {
    type: String,
    default: 'top-right',
    validator: (value) => ['top-right', 'top-left', 'bottom-right', 'bottom-left', 'top-center', 'bottom-center'].includes(value)
  }
})

const emit = defineEmits(['close'])

const toastClasses = (toast) => ({
  [`gnc-toast--${toast.type}`]: toast.type,
  'gnc-toast--clickable': toast.onClick
})

const getIcon = (type) => {
  const icons = {
    success: SuccessIcon,
    error: ErrorIcon,
    warning: WarningIcon,
    info: InfoIcon
  }
  return icons[type] || InfoIcon
}

const remove = (id) => {
  const index = toasts.value.findIndex(t => t.id === id)
  if (index !== -1) {
    const toast = toasts.value[index]
    toasts.value.splice(index, 1)
    emit('close', toast)
  }
}

const handleClick = (toast) => {
  if (toast.onClick) {
    toast.onClick(toast)
  }
}

// 公共 API
const show = ({ message, title, type = 'info', duration = 4000, closable = true, onClick }) => {
  const toast = {
    id: generateId(),
    message,
    title,
    type,
    duration,
    closable,
    onClick
  }

  toasts.value.push(toast)

  if (duration > 0) {
    setTimeout(() => {
      remove(toast.id)
    }, duration)
  }

  return toast.id
}

const success = (options) => show({ ...options, type: 'success' })
const error = (options) => show({ ...options, type: 'error' })
const warning = (options) => show({ ...options, type: 'warning' })
const info = (options) => show({ ...options, type: 'info' })

// 暴露给模板 - 使用 computed 确保 ref 正确解包
const toastsList = computed(() => toasts.value)

defineExpose({
  show,
  success,
  error,
  warning,
  info,
  remove,
  toasts: toastsList
})
</script>

<script>
// 全局单例访问器
let toastInstance = null

export const setToastInstance = (instance) => {
  toastInstance = instance
}

export const useToast = () => {
  return toastInstance || {
    success: (msg) => console.log('[Toast]', msg),
    error: (msg) => console.error('[Toast]', msg),
    warning: (msg) => console.warn('[Toast]', msg),
    info: (msg) => console.info('[Toast]', msg)
  }
}
</script>

<style scoped>
/* Container */
.gnc-toast-container {
  position: fixed;
  z-index: var(--gnc-z-notification);
  display: flex;
  flex-direction: column;
  gap: var(--gnc-spacing-3);
  pointer-events: none;
}

.gnc-toast-container[position="top-right"] {
  top: var(--gnc-spacing-4);
  right: var(--gnc-spacing-4);
}

.gnc-toast-container[position="top-left"] {
  top: var(--gnc-spacing-4);
  left: var(--gnc-spacing-4);
}

.gnc-toast-container[position="bottom-right"] {
  bottom: var(--gnc-spacing-4);
  right: var(--gnc-spacing-4);
}

.gnc-toast-container[position="bottom-left"] {
  bottom: var(--gnc-spacing-4);
  left: var(--gnc-spacing-4);
}

.gnc-toast-container[position="top-center"] {
  top: var(--gnc-spacing-4);
  left: 50%;
  transform: translateX(-50%);
}

.gnc-toast-container[position="bottom-center"] {
  bottom: var(--gnc-spacing-4);
  left: 50%;
  transform: translateX(-50%);
}

/* Toast Item */
.gnc-toast {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: var(--gnc-spacing-3);
  min-width: 320px;
  max-width: 420px;
  padding: var(--gnc-spacing-4);
  background: var(--gnc-bg-elevated);
  border: 1px solid var(--gnc-border-default);
  border-radius: var(--gnc-radius-lg);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.4);
  pointer-events: auto;
  overflow: hidden;
}

/* Border Decoration */
.gnc-toast-border {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 3px;
  background: var(--gnc-primary);
}

.gnc-toast--success .gnc-toast-border {
  background: var(--gnc-success);
}

.gnc-toast--error .gnc-toast-border {
  background: var(--gnc-error);
}

.gnc-toast--warning .gnc-toast-border {
  background: var(--gnc-warning);
}

.gnc-toast--info .gnc-toast-border {
  background: var(--gnc-info);
}

/* Icon */
.gnc-toast-icon {
  flex-shrink: 0;
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--gnc-text-lg);
  font-weight: var(--gnc-font-bold);
}

.gnc-toast--success .gnc-toast-icon {
  color: var(--gnc-success);
  text-shadow: 0 0 10px var(--gnc-success);
}

.gnc-toast--error .gnc-toast-icon {
  color: var(--gnc-error);
  text-shadow: 0 0 10px var(--gnc-error);
}

.gnc-toast--warning .gnc-toast-icon {
  color: var(--gnc-warning);
  text-shadow: 0 0 10px var(--gnc-warning);
}

.gnc-toast--info .gnc-toast-icon {
  color: var(--gnc-info);
  text-shadow: 0 0 10px var(--gnc-info);
}

/* Content */
.gnc-toast-content {
  flex: 1;
  min-width: 0;
}

.gnc-toast-title {
  font-family: var(--gnc-font-display);
  font-size: var(--gnc-text-sm);
  font-weight: var(--gnc-font-semibold);
  color: var(--gnc-text-primary);
  margin-bottom: var(--gnc-spacing-1);
  text-transform: uppercase;
  letter-spacing: var(--gnc-tracking-wide);
}

.gnc-toast-message {
  font-family: var(--gnc-font-mono);
  font-size: var(--gnc-text-sm);
  color: var(--gnc-text-secondary);
  line-height: var(--gnc-leading-normal);
  word-break: break-word;
}

/* Close Button */
.gnc-toast-close {
  flex-shrink: 0;
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: none;
  cursor: pointer;
  opacity: 0.6;
  transition: opacity var(--gnc-duration-fast) var(--gnc-ease-default);
}

.gnc-toast-close:hover {
  opacity: 1;
}

.gnc-toast-close-icon {
  position: relative;
  width: 14px;
  height: 14px;
}

.gnc-toast-close-icon::before,
.gnc-toast-close-icon::after {
  content: '';
  position: absolute;
  top: 50%;
  left: 50%;
  width: 12px;
  height: 2px;
  background: currentColor;
  border-radius: 1px;
}

.gnc-toast-close-icon::before {
  transform: translate(-50%, -50%) rotate(45deg);
}

.gnc-toast-close-icon::after {
  transform: translate(-50%, -50%) rotate(-45deg);
}

.gnc-toast-close {
  color: var(--gnc-text-muted);
}

/* Progress Bar */
.gnc-toast-progress {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 2px;
  background: currentColor;
  opacity: 0.3;
  animation-name: toast-progress;
  animation-timing-function: linear;
  animation-fill-mode: forwards;
}

.gnc-toast--success .gnc-toast-progress {
  color: var(--gnc-success);
}

.gnc-toast--error .gnc-toast-progress {
  color: var(--gnc-error);
}

.gnc-toast--warning .gnc-toast-progress {
  color: var(--gnc-warning);
}

.gnc-toast--info .gnc-toast-progress {
  color: var(--gnc-info);
}

@keyframes toast-progress {
  from {
    transform: translateX(0);
  }
  to {
    transform: translateX(100%);
  }
}

/* Clickable State */
.gnc-toast--clickable {
  cursor: pointer;
}

.gnc-toast--clickable:hover {
  border-color: var(--gnc-primary);
  box-shadow: 0 0 20px var(--gnc-primary-dim);
}

/* Transitions */
.toast-enter-active,
.toast-leave-active {
  transition: all var(--gnc-duration-base) cubic-bezier(0.4, 0, 0.2, 1);
}

.toast-enter-from {
  opacity: 0;
  transform: translateX(100%) scale(0.9);
}

.toast-leave-to {
  opacity: 0;
  transform: translateX(100%) scale(0.9);
}

.toast-move {
  transition: transform var(--gnc-duration-base) cubic-bezier(0.4, 0, 0.2, 1);
}
</style>
