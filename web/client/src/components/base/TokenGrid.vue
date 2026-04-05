<template>
  <div class="gnc-token-grid" :class="gridClasses">
    <!-- Header -->
    <div v-if="title || $slots.header" class="gnc-token-grid-header">
      <slot name="header">
        <div class="gnc-token-grid-title">
          <span class="gnc-token-grid-title-text">{{ title }}</span>
          <div class="gnc-token-grid-title-deco"></div>
        </div>
      </slot>
    </div>

    <!-- Grid Content -->
    <div class="gnc-token-grid-content" :style="gridStyle">
      <div
        v-for="(item, index) in items"
        :key="item.id || index"
        class="gnc-token-grid-item"
        :class="getItemClasses(item)"
        :style="getItemStyle(index)"
        @click="handleItemClick(item, index)"
        @mousemove="handleMouseMove($event, index)"
        @mouseleave="handleMouseLeave(index)"
      >
        <!-- Item Icon/Label -->
        <div class="gnc-token-grid-item-header">
          <span v-if="item.icon" class="gnc-token-grid-item-icon">{{ item.icon }}</span>
          <span class="gnc-token-grid-item-label">{{ item.label }}</span>
          <span v-if="item.badge" class="gnc-token-grid-item-badge">{{ item.badge }}</span>
        </div>

        <!-- Item Value/Content -->
        <div class="gnc-token-grid-item-body">
          <slot name="item" :item="item" :index="index">
            <!-- Value Display -->
            <div class="gnc-token-grid-item-value">
              <span class="gnc-token-grid-item-value-text">{{ formatValue(item.value) }}</span>
              <span v-if="item.unit" class="gnc-token-grid-item-value-unit">{{ item.unit }}</span>
            </div>

            <!-- Progress Bar -->
            <div v-if="item.progress !== undefined" class="gnc-token-grid-item-progress">
              <div class="gnc-token-grid-item-progress-track">
                <div
                  class="gnc-token-grid-item-progress-bar"
                  :style="getProgressStyle(item)"
                >
                  <div class="gnc-token-grid-item-progress-glow"></div>
                </div>
              </div>
              <span class="gnc-token-grid-item-progress-text">{{ item.progress }}%</span>
            </div>

            <!-- Secondary Info -->
            <div v-if="item.secondary" class="gnc-token-grid-item-secondary">
              {{ item.secondary }}
            </div>
          </slot>
        </div>

        <!-- Status Indicator -->
        <div v-if="item.status" class="gnc-token-grid-item-status" :class="`gnc-token-grid-item-status--${item.status}`"></div>

        <!-- Hover Glow Effect -->
        <div class="gnc-token-grid-item-glow"></div>
      </div>
    </div>

    <!-- Footer -->
    <div v-if="$slots.footer || showTotal" class="gnc-token-grid-footer">
      <slot name="footer">
        <div v-if="showTotal" class="gnc-token-grid-total">
          <span class="gnc-token-grid-total-label">Total</span>
          <span class="gnc-token-grid-total-value">{{ formatTotal() }}</span>
        </div>
      </slot>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'

const props = defineProps({
  items: {
    type: Array,
    default: () => []
  },
  title: {
    type: String,
    default: ''
  },
  columns: {
    type: Number,
    default: 3
  },
  gap: {
    type: String,
    default: 'md',
    validator: (value) => ['sm', 'md', 'lg'].includes(value)
  },
  size: {
    type: String,
    default: 'md',
    validator: (value) => ['sm', 'md', 'lg'].includes(value)
  },
  variant: {
    type: String,
    default: 'default',
    validator: (value) => ['default', 'bordered', 'filled'].includes(value)
  },
  clickable: {
    type: Boolean,
    default: false
  },
  showTotal: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['item-click'])

const gridClasses = computed(() => ({
  [`gnc-token-grid--${props.size}`]: props.size,
  [`gnc-token-grid--${props.variant}`]: props.variant,
  'gnc-token-grid--clickable': props.clickable
}))

const gridStyle = computed(() => ({
  gridTemplateColumns: `repeat(${props.columns}, 1fr)`
}))

const getItemClasses = (item) => ({
  'gnc-token-grid-item--active': item.active,
  'gnc-token-grid-item--disabled': item.disabled,
  [`gnc-token-grid-item--${item.status}`]: item.status
})

const getProgressStyle = (item) => ({
  width: `${Math.min(100, Math.max(0, item.progress))}%`
})

const formatValue = (value) => {
  if (typeof value === 'number') {
    return value.toLocaleString()
  }
  return value
}

const formatTotal = () => {
  const total = props.items.reduce((sum, item) => {
    const val = typeof item.value === 'number' ? item.value : 0
    return sum + val
  }, 0)
  return formatValue(total)
}

const handleItemClick = (item, index) => {
  if (props.clickable && !item.disabled) {
    emit('item-click', { item, index })
  }
}

// 鼠标位置跟踪
const mousePositions = ref({})

const handleMouseMove = (event, index) => {
  const rect = event.currentTarget.getBoundingClientRect()
  const x = ((event.clientX - rect.left) / rect.width) * 100
  const y = ((event.clientY - rect.top) / rect.height) * 100
  mousePositions.value[index] = { x, y }
}

const handleMouseLeave = (index) => {
  delete mousePositions.value[index]
}

const getItemStyle = (index) => {
  const pos = mousePositions.value[index]
  if (pos) {
    return {
      '--mouse-x': `${pos.x}%`,
      '--mouse-y': `${pos.y}%`
    }
  }
  return {}
}
</script>

<style scoped>
/* Grid Container */
.gnc-token-grid {
  display: flex;
  flex-direction: column;
  gap: var(--gnc-spacing-4);
}

.gnc-token-grid-content {
  display: grid;
  gap: var(--gnc-spacing-4);
}

.gnc-token-grid--sm .gnc-token-grid-content {
  gap: var(--gnc-spacing-3);
}

.gnc-token-grid--lg .gnc-token-grid-content {
  gap: var(--gnc-spacing-6);
}

/* Header */
.gnc-token-grid-header {
  padding: var(--gnc-spacing-4) 0;
  border-bottom: 1px solid var(--gnc-border-default);
}

.gnc-token-grid-title {
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--gnc-spacing-4);
}

.gnc-token-grid-title-text {
  font-family: var(--gnc-font-display);
  font-size: var(--gnc-text-lg);
  font-weight: var(--gnc-font-bold);
  color: var(--gnc-primary);
  text-transform: uppercase;
  letter-spacing: var(--gnc-tracking-wider);
  text-shadow: 0 0 10px var(--gnc-primary-dim);
}

.gnc-token-grid-title-deco {
  flex: 1;
  height: 1px;
  background: linear-gradient(
    90deg,
    var(--gnc-primary-border) 0%,
    transparent 100%
  );
}

/* Grid Item */
.gnc-token-grid-item {
  position: relative;
  background: var(--gnc-bg-secondary);
  border: 1px solid var(--gnc-border-default);
  border-radius: var(--gnc-radius-lg);
  padding: var(--gnc-spacing-4);
  transition: all var(--gnc-duration-base) var(--gnc-ease-default);
  overflow: hidden;
}

.gnc-token-grid--sm .gnc-token-grid-item {
  padding: var(--gnc-spacing-3);
}

.gnc-token-grid--lg .gnc-token-grid-item {
  padding: var(--gnc-spacing-6);
}

.gnc-token-grid--bordered .gnc-token-grid-item {
  background: transparent;
  border-width: 2px;
}

.gnc-token-grid--filled .gnc-token-grid-item {
  background: var(--gnc-bg-tertiary);
  border-color: var(--gnc-border-subtle);
}

.gnc-token-grid-item:hover {
  border-color: var(--gnc-primary-border);
  box-shadow: var(--gnc-shadow-glow-sm);
}

.gnc-token-grid--clickable .gnc-token-grid-item {
  cursor: pointer;
}

.gnc-token-grid--clickable .gnc-token-grid-item:hover {
  transform: translateY(-2px);
  box-shadow: var(--gnc-shadow-glow-md);
}

.gnc-token-grid-item--active {
  border-color: var(--gnc-primary);
  box-shadow: var(--gnc-shadow-glow-sm);
}

.gnc-token-grid-item--disabled {
  opacity: 0.5;
  pointer-events: none;
}

/* Item Header */
.gnc-token-grid-item-header {
  display: flex;
  align-items: center;
  gap: var(--gnc-spacing-2);
  margin-bottom: var(--gnc-spacing-3);
}

.gnc-token-grid-item-icon {
  font-size: var(--gnc-text-lg);
  line-height: 1;
}

.gnc-token-grid-item-label {
  font-family: var(--gnc-font-mono);
  font-size: var(--gnc-text-xs);
  font-weight: var(--gnc-font-semibold);
  color: var(--gnc-text-secondary);
  text-transform: uppercase;
  letter-spacing: var(--gnc-tracking-wide);
  flex: 1;
}

.gnc-token-grid-item-badge {
  font-size: var(--gnc-text-xs);
  padding: 2px 6px;
  background: var(--gnc-primary-dim);
  color: var(--gnc-primary);
  border: 1px solid var(--gnc-primary-border);
  border-radius: var(--gnc-radius-sm);
}

/* Item Body */
.gnc-token-grid-item-body {
  display: flex;
  flex-direction: column;
  gap: var(--gnc-spacing-2);
}

.gnc-token-grid-item-value {
  display: flex;
  align-items: baseline;
  gap: var(--gnc-spacing-2);
}

.gnc-token-grid-item-value-text {
  font-family: var(--gnc-font-display);
  font-size: var(--gnc-text-2xl);
  font-weight: var(--gnc-font-bold);
  color: var(--gnc-primary);
  text-shadow: 0 0 10px var(--gnc-primary-dim);
}

.gnc-token-grid--sm .gnc-token-grid-item-value-text {
  font-size: var(--gnc-text-xl);
}

.gnc-token-grid--lg .gnc-token-grid-item-value-text {
  font-size: var(--gnc-text-3xl);
}

.gnc-token-grid-item-value-unit {
  font-family: var(--gnc-font-mono);
  font-size: var(--gnc-text-sm);
  color: var(--gnc-text-muted);
}

/* Progress Bar */
.gnc-token-grid-item-progress {
  display: flex;
  align-items: center;
  gap: var(--gnc-spacing-3);
}

.gnc-token-grid-item-progress-track {
  flex: 1;
  height: 4px;
  background: var(--gnc-bg-tertiary);
  border-radius: var(--gnc-radius-full);
  overflow: hidden;
  position: relative;
}

.gnc-token-grid-item-progress-bar {
  height: 100%;
  background: linear-gradient(
    90deg,
    var(--gnc-primary),
    var(--gnc-primary-border)
  );
  border-radius: inherit;
  position: relative;
}

.gnc-token-grid-item-progress-glow {
  position: absolute;
  inset: 0;
  background: inherit;
  filter: blur(4px);
  opacity: 0.5;
}

.gnc-token-grid-item-progress-text {
  font-family: var(--gnc-font-mono);
  font-size: var(--gnc-text-xs);
  color: var(--gnc-text-muted);
  min-width: 40px;
  text-align: right;
}

/* Secondary Info */
.gnc-token-grid-item-secondary {
  font-family: var(--gnc-font-mono);
  font-size: var(--gnc-text-xs);
  color: var(--gnc-text-dim);
}

/* Status Indicator */
.gnc-token-grid-item-status {
  position: absolute;
  top: var(--gnc-spacing-3);
  right: var(--gnc-spacing-3);
  width: 8px;
  height: 8px;
  border-radius: var(--gnc-radius-full);
  box-shadow: 0 0 8px currentColor;
}

.gnc-token-grid-item-status--online {
  background: var(--gnc-success);
  color: var(--gnc-success);
}

.gnc-token-grid-item-status--offline {
  background: var(--gnc-text-muted);
  color: var(--gnc-text-muted);
}

.gnc-token-grid-item-status--warning {
  background: var(--gnc-warning);
  color: var(--gnc-warning);
}

.gnc-token-grid-item-status--error {
  background: var(--gnc-error);
  color: var(--gnc-error);
}

/* Hover Glow */
.gnc-token-grid-item-glow {
  position: absolute;
  inset: 0;
  background: radial-gradient(
    circle at var(--mouse-x, 50%) var(--mouse-y, 50%),
    var(--gnc-primary-dim),
    transparent 50%
  );
  opacity: 0;
  transition: opacity var(--gnc-duration-base) var(--gnc-ease-default);
  pointer-events: none;
}

.gnc-token-grid-item:hover .gnc-token-grid-item-glow {
  opacity: 1;
}

/* Footer */
.gnc-token-grid-footer {
  padding: var(--gnc-spacing-4) 0;
  border-top: 1px solid var(--gnc-border-default);
}

.gnc-token-grid-total {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--gnc-spacing-4);
}

.gnc-token-grid-total-label {
  font-family: var(--gnc-font-mono);
  font-size: var(--gnc-text-sm);
  color: var(--gnc-text-secondary);
  text-transform: uppercase;
  letter-spacing: var(--gnc-tracking-wide);
}

.gnc-token-grid-total-value {
  font-family: var(--gnc-font-display);
  font-size: var(--gnc-text-xl);
  font-weight: var(--gnc-font-bold);
  color: var(--gnc-primary);
  text-shadow: 0 0 10px var(--gnc-primary-dim);
}
</style>
