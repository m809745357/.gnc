<template>
  <span class="gnc-badge" :class="badgeClasses">
    <!-- 发光背景 -->
    <div class="gnc-badge-glow"></div>
    <span v-if="dot" class="gnc-badge-dot"></span>
    <span v-if="$slots.default" class="gnc-badge-content">
      <slot />
    </span>
    <!-- 装饰性边角 -->
    <span class="gnc-badge-corner gnc-badge-corner--tl"></span>
    <span class="gnc-badge-corner gnc-badge-corner--tr"></span>
    <span class="gnc-badge-corner gnc-badge-corner--bl"></span>
    <span class="gnc-badge-corner gnc-badge-corner--br"></span>
  </span>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  variant: {
    type: String,
    default: 'primary',
    validator: (value) => ['primary', 'success', 'warning', 'error'].includes(value)
  },
  dot: {
    type: Boolean,
    default: false
  },
  size: {
    type: String,
    default: 'md',
    validator: (value) => ['sm', 'md', 'lg'].includes(value)
  }
})

const badgeClasses = computed(() => ({
  [`gnc-badge--${props.variant}`]: props.variant,
  [`gnc-badge--${props.size}`]: props.size,
  'gnc-badge--dot': props.dot
}))
</script>

<style scoped>
.gnc-badge {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: var(--gnc-spacing-2);
  padding: var(--gnc-spacing-2) var(--gnc-spacing-3);
  font-family: var(--gnc-font-mono);
  font-size: var(--gnc-text-xs);
  font-weight: var(--gnc-font-semibold);
  letter-spacing: var(--gnc-tracking-wide);
  text-transform: uppercase;
  border-radius: var(--gnc-radius-sm);
  transition: all var(--gnc-duration-base) var(--gnc-ease-default);
  overflow: hidden;
}

.gnc-badge--sm {
  padding: var(--gnc-spacing-1) var(--gnc-spacing-2);
  font-size: 0.625rem;
}

.gnc-badge--md {
  padding: var(--gnc-spacing-2) var(--gnc-spacing-3);
  font-size: var(--gnc-text-xs);
}

.gnc-badge--lg {
  padding: var(--gnc-spacing-3) var(--gnc-spacing-4);
  font-size: var(--gnc-text-sm);
}

/* Primary variant - 青色科技 */
.gnc-badge--primary {
  background: linear-gradient(135deg, rgba(0, 240, 255, 0.15) 0%, rgba(0, 240, 255, 0.05) 100%);
  color: var(--gnc-primary);
  border: 1px solid var(--gnc-primary-border);
  box-shadow: 0 0 10px var(--gnc-primary-dim),
              inset 0 0 10px rgba(0, 240, 255, 0.05);
}

/* Success variant - 绿色 */
.gnc-badge--success {
  background: linear-gradient(135deg, rgba(0, 240, 255, 0.15) 0%, rgba(0, 240, 255, 0.05) 100%);
  color: var(--gnc-success);
  border: 1px solid rgba(0, 240, 255, 0.3);
  box-shadow: 0 0 10px rgba(0, 240, 255, 0.1),
              inset 0 0 10px rgba(0, 240, 255, 0.05);
}

/* Warning variant - 橙色 */
.gnc-badge--warning {
  background: linear-gradient(135deg, rgba(255, 107, 0, 0.15) 0%, rgba(255, 107, 0, 0.05) 100%);
  color: var(--gnc-warning);
  border: 1px solid rgba(255, 107, 0, 0.3);
  box-shadow: 0 0 10px rgba(255, 107, 0, 0.1),
              inset 0 0 10px rgba(255, 107, 0, 0.05);
}

/* Error variant - 红色 */
.gnc-badge--error {
  background: linear-gradient(135deg, rgba(239, 68, 68, 0.15) 0%, rgba(239, 68, 68, 0.05) 100%);
  color: var(--gnc-error);
  border: 1px solid rgba(239, 68, 68, 0.3);
  box-shadow: 0 0 10px rgba(239, 68, 68, 0.1),
              inset 0 0 10px rgba(239, 68, 68, 0.05);
}

.gnc-badge:hover {
  transform: translateY(-1px);
  box-shadow: 0 0 20px var(--gnc-primary-dim),
              0 0 30px var(--gnc-primary-dim);
}

.gnc-badge-dot {
  display: inline-block;
  width: 0.5rem;
  height: 0.5rem;
  border-radius: var(--gnc-radius-full);
  background: currentColor;
  box-shadow: 0 0 8px currentColor;
  animation: badge-dot-pulse 2s ease-in-out infinite;
}

.gnc-badge--dot .gnc-badge-content {
  display: none;
}

.gnc-badge-content {
  position: relative;
  z-index: 1;
}

/* 发光效果 */
.gnc-badge-glow {
  position: absolute;
  inset: 0;
  background: radial-gradient(circle, var(--gnc-primary-dim) 0%, transparent 70%);
  opacity: 0;
  transition: opacity var(--gnc-duration-base) var(--gnc-ease-default);
  pointer-events: none;
}

.gnc-badge:hover .gnc-badge-glow {
  opacity: 1;
}

/* 装饰性边角 - 科技感 */
.gnc-badge-corner {
  position: absolute;
  width: 4px;
  height: 4px;
  border: 1px solid currentColor;
  opacity: 0.3;
  pointer-events: none;
}

.gnc-badge-corner--tl { top: 2px; left: 2px; border-right: none; border-bottom: none; }
.gnc-badge-corner--tr { top: 2px; right: 2px; border-left: none; border-bottom: none; }
.gnc-badge-corner--bl { bottom: 2px; left: 2px; border-right: none; border-top: none; }
.gnc-badge-corner--br { bottom: 2px; right: 2px; border-left: none; border-top: none; }

@keyframes badge-dot-pulse {
  0%, 100% {
    opacity: 1;
    transform: scale(1);
  }
  50% {
    opacity: 0.7;
    transform: scale(1.2);
  }
}
</style>
