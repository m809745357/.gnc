<template>
  <div class="gnc-spinner" :class="spinnerClasses">
    <!-- Circle 变体 -->
    <div v-if="variant === 'circle'" class="spinner-circle">
      <div class="spinner-circle-inner"></div>
      <div class="spinner-circle-glow"></div>
    </div>

    <!-- Dots 变体 -->
    <div v-else-if="variant === 'dots'" class="spinner-dots">
      <span class="dot" v-for="i in 3" :key="i" :style="{ animationDelay: `${i * 0.15}s` }"></span>
    </div>

    <!-- Bar 变体 -->
    <div v-else-if="variant === 'bar'" class="spinner-bar">
      <div class="spinner-bar-track"></div>
      <div class="spinner-bar-fill"></div>
    </div>

    <!-- Pulse 变体 -->
    <div v-else-if="variant === 'pulse'" class="spinner-pulse">
      <div class="spinner-pulse-core"></div>
      <div class="spinner-pulse-ring"></div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  variant: {
    type: String,
    default: 'circle',
    validator: (value) => ['dots', 'bar', 'pulse', 'circle'].includes(value)
  },
  size: {
    type: String,
    default: 'md',
    validator: (value) => ['sm', 'md', 'lg'].includes(value)
  }
})

const spinnerClasses = computed(() => ({
  [`gnc-spinner--${props.variant}`]: props.variant,
  [`gnc-spinner--${props.size}`]: props.size
}))
</script>

<style scoped>
.gnc-spinner {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

/* 尺寸定义 */
.gnc-spinner--sm {
  --spinner-size: 1rem;
}

.gnc-spinner--md {
  --spinner-size: 1.5rem;
}

.gnc-spinner--lg {
  --spinner-size: 2rem;
}

/* Circle 变体 - 科技环形旋转 */
.spinner-circle {
  position: relative;
  width: var(--spinner-size);
  height: var(--spinner-size);
}

.spinner-circle-inner {
  width: 100%;
  height: 100%;
  border: 2px solid transparent;
  border-top-color: var(--gnc-primary);
  border-radius: var(--gnc-radius-full);
  animation: circle-spin 0.8s linear infinite;
}

.spinner-circle-glow {
  position: absolute;
  inset: -2px;
  border-radius: var(--gnc-radius-full);
  background: conic-gradient(from 0deg, transparent, var(--gnc-primary), transparent);
  opacity: 0.2;
  animation: circle-spin 0.8s linear infinite;
  filter: blur(4px);
}

@keyframes circle-spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

/* Dots 变体 - 科技点阵 */
.spinner-dots {
  display: flex;
  gap: var(--gnc-spacing-2);
}

.spinner-dots .dot {
  width: calc(var(--spinner-size) * 0.3);
  height: calc(var(--spinner-size) * 0.3);
  border-radius: var(--gnc-radius-full);
  background: radial-gradient(circle, var(--gnc-primary) 0%, rgba(0, 240, 255, 0.3) 100%);
  box-shadow: 0 0 8px var(--gnc-primary),
              0 0 12px var(--gnc-primary-dim);
  animation: dots-bounce 1.4s ease-in-out infinite both;
}

@keyframes dots-bounce {
  0%, 80%, 100% {
    transform: scale(0.4);
    opacity: 0.5;
  }
  40% {
    transform: scale(1);
    opacity: 1;
  }
}

/* Bar 变体 - 数据流动条 */
.spinner-bar {
  position: relative;
  width: calc(var(--spinner-size) * 2);
  height: calc(var(--spinner-size) * 0.3);
  overflow: hidden;
  background: var(--gnc-bg-secondary);
  border: 1px solid var(--gnc-border-default);
  border-radius: var(--gnc-radius-full);
}

.spinner-bar-track {
  position: absolute;
  inset: 0;
  background-image: repeating-linear-gradient(
    90deg,
    transparent 0px,
    rgba(0, 240, 255, 0.05) 1px,
    transparent 2px,
    transparent 8px
  );
  animation: track-move 1s linear infinite;
}

.spinner-bar-fill {
  width: 40%;
  height: 100%;
  background: linear-gradient(90deg, transparent, var(--gnc-primary), transparent);
  background-size: 200% 100%;
  animation: bar-flow 1.5s ease-in-out infinite;
  position: relative;
  z-index: 1;
}

.spinner-bar-fill::after {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: inherit;
  filter: blur(4px);
}

@keyframes track-move {
  0% { transform: translateX(-100%); }
  100% { transform: translateX(100%); }
}

@keyframes bar-flow {
  0% {
    background-position: 200% 0;
  }
  100% {
    background-position: -200% 0;
  }
}

/* Pulse 变体 - 能量脉冲 */
.spinner-pulse {
  position: relative;
  width: var(--spinner-size);
  height: var(--spinner-size);
}

.spinner-pulse-core {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 40%;
  height: 40%;
  background: radial-gradient(circle, var(--gnc-primary) 0%, transparent 70%);
  border-radius: var(--gnc-radius-full);
  animation: pulse-core 1.5s ease-in-out infinite;
}

.spinner-pulse-ring {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 100%;
  height: 100%;
  border: 1px solid var(--gnc-primary-border);
  border-radius: var(--gnc-radius-full);
  animation: pulse-ring 1.5s ease-in-out infinite;
}

.spinner-pulse-ring::before,
.spinner-pulse-ring::after {
  content: '';
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 100%;
  height: 100%;
  border: 1px solid var(--gnc-primary-border);
  border-radius: var(--gnc-radius-full);
}

.spinner-pulse-ring::before {
  animation: pulse-ring-expand 1.5s ease-in-out infinite 0s;
}

.spinner-pulse-ring::after {
  animation: pulse-ring-expand 1.5s ease-in-out infinite 0.3s;
}

@keyframes pulse-core {
  0%, 100% {
    opacity: 0.6;
    transform: translate(-50%, -50%) scale(0.8);
  }
  50% {
    opacity: 1;
    transform: translate(-50%, -50%) scale(1);
  }
}

@keyframes pulse-ring {
  0%, 100% {
    transform: translate(-50%, -50%) scale(1);
    opacity: 0.3;
  }
  50% {
    transform: translate(-50%, -50%) scale(1.1);
    opacity: 0.6;
  }
}

@keyframes pulse-ring-expand {
  0% {
    transform: translate(-50%, -50%) scale(1);
    opacity: 0.5;
  }
  100% {
    transform: translate(-50%, -50%) scale(1.5);
    opacity: 0;
  }
}
</style>
