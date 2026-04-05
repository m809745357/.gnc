<template>
  <Teleport to="body">
    <Transition name="modal">
      <div v-if="modelValue" class="gnc-modal-overlay" @click="handleOverlayClick" @keydown.esc="handleEsc">
        <div class="gnc-modal" :class="modalClasses" @click.stop>
          <!-- 装饰性边角 -->
          <span class="gnc-modal-corner gnc-modal-corner--tl"></span>
          <span class="gnc-modal-corner gnc-modal-corner--tr"></span>
          <span class="gnc-modal-corner gnc-modal-corner--bl"></span>
          <span class="gnc-modal-corner gnc-modal-corner--br"></span>

          <!-- 扫描线效果 -->
          <div class="gnc-modal-scan"></div>

          <!-- Header -->
          <div v-if="title || $slots.header" class="gnc-modal-header">
            <slot name="header">
              <div class="gnc-modal-title">
                <span class="gnc-modal-title-text">{{ title }}</span>
                <span class="gnc-modal-title-line"></span>
              </div>
            </slot>
            <button
              v-if="closable"
              class="gnc-modal-close"
              @click="handleClose"
              aria-label="Close"
            >
              <span class="gnc-modal-close-icon"></span>
            </button>
          </div>

          <!-- Body -->
          <div class="gnc-modal-body">
            <slot />
          </div>

          <!-- Footer -->
          <div v-if="$slots.footer" class="gnc-modal-footer">
            <slot name="footer" />
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { computed, watch } from 'vue'

const props = defineProps({
  modelValue: {
    type: Boolean,
    default: false
  },
  title: {
    type: String,
    default: ''
  },
  size: {
    type: String,
    default: 'md',
    validator: (value) => ['sm', 'md', 'lg', 'xl', 'full'].includes(value)
  },
  closable: {
    type: Boolean,
    default: true
  },
  closeOnOverlay: {
    type: Boolean,
    default: true
  },
  centered: {
    type: Boolean,
    default: true
  }
})

const emit = defineEmits(['update:modelValue', 'close', 'open'])

// 监听 modelValue 变化，触发 open 事件
watch(() => props.modelValue, (newValue) => {
  if (newValue) {
    emit('open')
  }
})

const modalClasses = computed(() => ({
  [`gnc-modal--${props.size}`]: props.size,
  'gnc-modal--centered': props.centered
}))

const handleClose = () => {
  emit('update:modelValue', false)
  emit('close')
}

const handleOverlayClick = () => {
  if (props.closeOnOverlay) {
    handleClose()
  }
}

const handleEsc = () => {
  if (props.closable) {
    handleClose()
  }
}
</script>

<style scoped>
/* Overlay */
.gnc-modal-overlay {
  position: fixed;
  inset: 0;
  z-index: var(--gnc-z-modal);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--gnc-spacing-4);
  background: rgba(0, 0, 0, 0.85);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  overflow-y: auto;
}

.gnc-modal-overlay:not(.gnc-modal--centered) {
  align-items: flex-start;
}

/* Modal Container */
.gnc-modal {
  position: relative;
  background: var(--gnc-bg-secondary);
  border: 1px solid var(--gnc-primary-border);
  border-radius: var(--gnc-radius-lg);
  box-shadow: 0 0 40px rgba(0, 240, 255, 0.15),
              0 0 80px rgba(0, 0, 0, 0.5);
  max-width: 100%;
  max-height: 90vh;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  animation: modal-appear 0.3s ease-out;
}

@keyframes modal-appear {
  from {
    opacity: 0;
    transform: scale(0.95) translateY(-20px);
  }
  to {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
}

/* Sizes */
.gnc-modal--sm {
  width: 400px;
}

.gnc-modal--md {
  width: 540px;
}

.gnc-modal--lg {
  width: 720px;
}

.gnc-modal--xl {
  width: 900px;
}

.gnc-modal--full {
  width: 100%;
  height: 100%;
  max-width: 100%;
  max-height: 100vh;
  border-radius: 0;
}

/* Decorative Corners */
.gnc-modal-corner {
  position: absolute;
  width: 8px;
  height: 8px;
  border: 2px solid var(--gnc-primary);
  opacity: 0.6;
  pointer-events: none;
}

.gnc-modal-corner--tl {
  top: -1px;
  left: -1px;
  border-right: none;
  border-bottom: none;
}

.gnc-modal-corner--tr {
  top: -1px;
  right: -1px;
  border-left: none;
  border-bottom: none;
}

.gnc-modal-corner--bl {
  bottom: -1px;
  left: -1px;
  border-right: none;
  border-top: none;
}

.gnc-modal-corner--br {
  bottom: -1px;
  right: -1px;
  border-left: none;
  border-top: none;
}

/* Scan Line Effect */
.gnc-modal-scan {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 2px;
  background: linear-gradient(
    90deg,
    transparent,
    var(--gnc-primary),
    transparent
  );
  opacity: 0.3;
  animation: modal-scan 3s linear infinite;
  pointer-events: none;
}

@keyframes modal-scan {
  0% {
    transform: translateY(0);
  }
  100% {
    transform: translateY(400px);
  }
}

/* Header */
.gnc-modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--gnc-spacing-6);
  border-bottom: 1px solid var(--gnc-border-default);
  background: linear-gradient(
    180deg,
    var(--gnc-bg-tertiary) 0%,
    var(--gnc-bg-secondary) 100%
  );
  position: relative;
  z-index: 1;
}

.gnc-modal-title {
  display: flex;
  align-items: center;
  gap: var(--gnc-spacing-4);
  flex: 1;
}

.gnc-modal-title-text {
  font-family: var(--gnc-font-display);
  font-size: var(--gnc-text-xl);
  font-weight: var(--gnc-font-bold);
  color: var(--gnc-primary);
  text-transform: uppercase;
  letter-spacing: var(--gnc-tracking-wider);
  text-shadow: 0 0 10px var(--gnc-primary-dim);
}

.gnc-modal-title-line {
  flex: 1;
  height: 1px;
  background: linear-gradient(
    90deg,
    var(--gnc-primary-border) 0%,
    transparent 100%
  );
}

/* Close Button */
.gnc-modal-close {
  position: relative;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: 1px solid var(--gnc-border-default);
  border-radius: var(--gnc-radius-base);
  cursor: pointer;
  transition: all var(--gnc-duration-base) var(--gnc-ease-default);
  flex-shrink: 0;
}

.gnc-modal-close:hover {
  background: var(--gnc-error-dim);
  border-color: var(--gnc-error);
  box-shadow: 0 0 10px rgba(239, 68, 68, 0.3);
}

.gnc-modal-close-icon {
  position: relative;
  width: 16px;
  height: 16px;
}

.gnc-modal-close-icon::before,
.gnc-modal-close-icon::after {
  content: '';
  position: absolute;
  top: 50%;
  left: 50%;
  width: 14px;
  height: 2px;
  background: currentColor;
  border-radius: 1px;
}

.gnc-modal-close-icon::before {
  transform: translate(-50%, -50%) rotate(45deg);
}

.gnc-modal-close-icon::after {
  transform: translate(-50%, -50%) rotate(-45deg);
}

.gnc-modal-close .gnc-modal-close-icon {
  color: var(--gnc-text-secondary);
}

.gnc-modal-close:hover .gnc-modal-close-icon {
  color: var(--gnc-error);
}

/* Body */
.gnc-modal-body {
  flex: 1;
  padding: var(--gnc-spacing-6);
  overflow-y: auto;
  overflow-x: hidden;
}

.gnc-modal-body::-webkit-scrollbar {
  width: 6px;
}

.gnc-modal-body::-webkit-scrollbar-track {
  background: transparent;
}

.gnc-modal-body::-webkit-scrollbar-thumb {
  background: var(--gnc-border-default);
  border-radius: var(--gnc-radius-full);
}

.gnc-modal-body::-webkit-scrollbar-thumb:hover {
  background: var(--gnc-border-strong);
}

/* Footer */
.gnc-modal-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--gnc-spacing-3);
  padding: var(--gnc-spacing-4) var(--gnc-spacing-6);
  border-top: 1px solid var(--gnc-border-default);
  background: var(--gnc-bg-tertiary);
}

/* Transition Styles */
.modal-enter-active,
.modal-leave-active {
  transition: all var(--gnc-duration-base) var(--gnc-ease-default);
}

.modal-enter-active .gnc-modal,
.modal-leave-active .gnc-modal {
  transition: all var(--gnc-duration-base) cubic-bezier(0.4, 0, 0.2, 1);
}

.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}

.modal-enter-from .gnc-modal,
.modal-leave-to .gnc-modal {
  transform: scale(0.95) translateY(-20px);
  opacity: 0;
}
</style>
