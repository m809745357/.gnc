<template>
  <div
    class="gnc-card-base"
    :class="cardClasses"
    @click="handleClick"
  >
    <!-- 左边框装饰 -->
    <div class="gnc-card-base__border"></div>

    <!-- 光效背景 -->
    <div class="gnc-card-base__glow"></div>

    <!-- 扫描线 -->
    <div class="gnc-card-base__scan"></div>

    <!-- 内容 -->
    <div class="gnc-card-base__content">
      <slot></slot>
    </div>

    <!-- 状态指示器 -->
    <div v-if="status" :class="['gnc-card-base__status', `gnc-card-base__status--${status}`]"></div>
  </div>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  clickable: {
    type: Boolean,
    default: false
  },
  hoverable: {
    type: Boolean,
    default: true
  },
  status: {
    type: String,
    default: '',
    validator: (value) => ['', 'active', 'warning', 'error', 'disabled'].includes(value)
  },
  size: {
    type: String,
    default: 'md',
    validator: (value) => ['sm', 'md', 'lg'].includes(value)
  }
});

const emit = defineEmits(['click']);

const cardClasses = computed(() => ({
  'gnc-card-base--clickable': props.clickable,
  'gnc-card-base--hoverable': props.hoverable,
  'gnc-card-base--has-status': props.status,
  [`gnc-card-base--${props.size}`]: props.size
}));

function handleClick(e) {
  if (props.clickable) {
    emit('click', e);
  }
}
</script>

<style scoped>
.gnc-card-base {
  position: relative;
  background: rgba(13, 21, 37, 0.8);
  border: 1px solid rgba(0, 240, 255, 0.2);
  border-radius: 0.75rem;
  overflow: hidden;
  transition: all var(--gnc-duration-base) var(--gnc-ease-default);
}

/* 尺寸变体 */
.gnc-card-base--sm {
  padding: 1rem;
}

.gnc-card-base--md {
  padding: 1.5rem;
}

.gnc-card-base--lg {
  padding: 2rem;
}

/* 可点击样式 */
.gnc-card-base--clickable {
  cursor: pointer;
}

.gnc-card-base--clickable:hover,
.gnc-card-base--hoverable:hover {
  border-color: rgba(0, 240, 255, 0.5);
  transform: translateY(-2px);
}

/* 左边框装饰 */
.gnc-card-base__border {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 1px;
  background: linear-gradient(to bottom, transparent, rgba(0, 240, 255, 0.4), transparent);
}

/* 光效背景 */
.gnc-card-base__glow {
  position: absolute;
  inset: 0;
  background: radial-gradient(ellipse at center, rgba(0, 240, 255, 0.05) 0%, transparent 70%);
  opacity: 0;
  transition: opacity var(--gnc-duration-base) var(--gnc-ease-default);
  pointer-events: none;
}

.gnc-card-base--clickable:hover .gnc-card-base__glow,
.gnc-card-base--hoverable:hover .gnc-card-base__glow {
  opacity: 1;
}

/* 扫描线 */
.gnc-card-base__scan {
  position: absolute;
  inset: 0;
  opacity: 0.05;
  pointer-events: none;
  background: repeating-linear-gradient(
    0deg,
    transparent,
    transparent 1px,
    rgba(0, 240, 255, 0.1) 1px,
    rgba(0, 240, 255, 0.1) 2px
  );
  background-size: 100% 4px;
}

/* 内容 */
.gnc-card-base__content {
  position: relative;
  z-index: 1;
}

/* 状态指示器 */
.gnc-card-base__status {
  position: absolute;
  top: 1rem;
  right: 1rem;
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 50%;
}

.gnc-card-base__status--active {
  background: var(--gnc-primary);
  box-shadow: 0 0 10px var(--gnc-primary);
  animation: gnc-pulse 2s ease-in-out infinite;
}

.gnc-card-base__status--warning {
  background: var(--gnc-warning);
  box-shadow: 0 0 10px var(--gnc-warning);
}

.gnc-card-base__status--error {
  background: var(--gnc-error);
  box-shadow: 0 0 10px var(--gnc-error);
}

.gnc-card-base__status--disabled {
  background: var(--gnc-text-muted);
}

/* 有状态时调整内边距 */
.gnc-card-base--has-status.gnc-card-base--sm .gnc-card-base__content {
  padding-top: 0.5rem;
}

.gnc-card-base--has-status.gnc-card-base--md .gnc-card-base__content {
  padding-top: 0.5rem;
}

.gnc-card-base--has-status.gnc-card-base--lg .gnc-card-base__content {
  padding-top: 0.5rem;
}
</style>
