<template>
  <component
    :is="tag"
    :type="tag === 'button' ? nativeType : undefined"
    :to="tag === 'router-link' ? to : undefined"
    :href="tag === 'a' ? to : undefined"
    class="gnc-btn-base"
    :class="buttonClasses"
    :disabled="disabled || loading"
    @click="handleClick"
  >
    <!-- 加载中状态 -->
    <span v-if="loading" class="gnc-btn-base__spinner">
      <svg class="animate-spin" viewBox="0 0 24 24">
        <circle
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          stroke-width="4"
          fill="none"
          class="opacity-25"
        />
        <path
          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
          fill="currentColor"
          class="opacity-75"
        />
      </svg>
    </span>

    <!-- 图标 -->
    <span v-if="icon && !loading" class="gnc-btn-base__icon">
      {{ icon }}
    </span>

    <!-- 内容 -->
    <span class="gnc-btn-base__content">
      <slot></slot>
    </span>

    <!-- 后置图标 -->
    <span v-if="iconRight && !loading" class="gnc-btn-base__icon-right">
      {{ iconRight }}
    </span>
  </component>
</template>

<script setup>
import { computed } from 'vue';
import { RouterLink } from 'vue-router';

const props = defineProps({
  variant: {
    type: String,
    default: 'primary',
    validator: (value) =>
      ['primary', 'secondary', 'success', 'warning', 'error', 'ghost', 'default'].includes(value)
  },
  size: {
    type: String,
    default: 'md',
    validator: (value) => ['sm', 'md', 'lg'].includes(value)
  },
  disabled: {
    type: Boolean,
    default: false
  },
  loading: {
    type: Boolean,
    default: false
  },
  block: {
    type: Boolean,
    default: false
  },
  icon: {
    type: String,
    default: ''
  },
  iconRight: {
    type: String,
    default: ''
  },
  to: {
    type: [String, Object],
    default: null
  },
  nativeType: {
    type: String,
    default: 'button'
  },
  tag: {
    type: String,
    default: 'button'
  }
});

const emit = defineEmits(['click']);

const buttonClasses = computed(() => ({
  [`gnc-btn-base--${props.variant}`]: props.variant,
  [`gnc-btn-base--${props.size}`]: props.size,
  'gnc-btn-base--block': props.block,
  'gnc-btn-base--loading': props.loading,
  'gnc-btn-base--disabled': props.disabled,
  'gnc-btn-base--has-icon': props.icon,
  'gnc-btn-base--has-icon-right': props.iconRight
}));

function handleClick(e) {
  if (!props.disabled && !props.loading) {
    emit('click', e);
  }
}
</script>

<style scoped>
.gnc-btn-base {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--gnc-spacing-2);
  font-family: var(--gnc-font-mono);
  font-weight: var(--gnc-font-medium);
  text-transform: uppercase;
  letter-spacing: var(--gnc-tracking-wide);
  border-radius: var(--gnc-radius-base);
  border: 1px solid transparent;
  cursor: pointer;
  text-decoration: none;
  transition: all var(--gnc-duration-base) var(--gnc-ease-default);
  overflow: hidden;
}

/* 尺寸 */
.gnc-btn-base--sm {
  padding: var(--gnc-spacing-2) var(--gnc-spacing-4);
  font-size: var(--gnc-text-xs);
}

.gnc-btn-base--md {
  padding: var(--gnc-spacing-3) var(--gnc-spacing-5);
  font-size: var(--gnc-text-sm);
}

.gnc-btn-base--lg {
  padding: var(--gnc-spacing-4) var(--gnc-spacing-6);
  font-size: var(--gnc-text-base);
}

/* 变体 */
.gnc-btn-base--primary {
  background: rgba(0, 240, 255, 0.1);
  color: var(--gnc-primary);
  border-color: rgba(0, 240, 255, 0.3);
}

.gnc-btn-base--primary:hover:not(.gnc-btn-base--disabled) {
  background: rgba(0, 240, 255, 0.2);
  border-color: rgba(0, 240, 255, 0.6);
  box-shadow: 0 0 20px rgba(0, 240, 255, 0.3);
}

.gnc-btn-base--secondary {
  background: rgba(255, 255, 255, 0.05);
  color: var(--gnc-text-secondary);
  border-color: rgba(107, 114, 128, 0.3);
}

.gnc-btn-base--secondary:hover:not(.gnc-btn-base--disabled) {
  background: rgba(255, 255, 255, 0.1);
  border-color: rgba(156, 163, 175, 0.5);
  color: var(--gnc-text-primary);
}

.gnc-btn-base--success {
  background: rgba(0, 240, 255, 0.1);
  color: var(--gnc-primary);
  border-color: rgba(0, 240, 255, 0.3);
}

.gnc-btn-base--warning {
  background: rgba(255, 107, 0, 0.1);
  color: var(--gnc-warning);
  border-color: rgba(255, 107, 0, 0.3);
}

.gnc-btn-base--warning:hover:not(.gnc-btn-base--disabled) {
  background: rgba(255, 107, 0, 0.2);
  border-color: rgba(255, 107, 0, 0.6);
  box-shadow: 0 0 20px rgba(255, 107, 0, 0.3);
}

.gnc-btn-base--error {
  background: rgba(239, 68, 68, 0.1);
  color: var(--gnc-error);
  border-color: rgba(239, 68, 68, 0.3);
}

.gnc-btn-base--error:hover:not(.gnc-btn-base--disabled) {
  background: rgba(239, 68, 68, 0.2);
  border-color: rgba(239, 68, 68, 0.6);
  box-shadow: 0 0 20px rgba(239, 68, 68, 0.3);
}

.gnc-btn-base--ghost {
  background: transparent;
  color: var(--gnc-text-secondary);
  border-color: transparent;
}

.gnc-btn-base--ghost:hover:not(.gnc-btn-base--disabled) {
  background: rgba(255, 255, 255, 0.05);
  color: var(--gnc-text-primary);
}

.gnc-btn-base--default {
  background: rgba(107, 114, 128, 0.1);
  color: var(--gnc-text-muted);
  border-color: rgba(107, 114, 128, 0.3);
}

.gnc-btn-base--default:hover:not(.gnc-btn-base--disabled) {
  background: rgba(107, 114, 128, 0.2);
  border-color: rgba(107, 114, 128, 0.6);
}

/* 状态 */
.gnc-btn-base--disabled {
  opacity: 0.5;
  cursor: not-allowed;
  pointer-events: none;
}

.gnc-btn-base--loading {
  pointer-events: none;
}

.gnc-btn-base--block {
  display: flex;
  width: 100%;
}

/* 内容 */
.gnc-btn-base__content {
  position: relative;
  z-index: 1;
}

/* 图标 */
.gnc-btn-base__icon,
.gnc-btn-base__icon-right {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1em;
}

/* 加载动画 */
.gnc-btn-base__spinner {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 1em;
  height: 1em;
}

.gnc-btn-base__spinner svg {
  width: 100%;
  height: 100%;
}
</style>
