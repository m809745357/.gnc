<template>
  <div class="overview-card" :class="[variant, { interactive }]">
    <div v-if="$slots.icon" class="overview-icon">
      <slot name="icon" />
    </div>
    <div class="overview-content">
      <div v-if="label || $slots.label" class="overview-label">
        <slot name="label">{{ label }}</slot>
      </div>
      <div v-if="value || $slots.value" class="overview-value">
        <slot name="value">{{ value }}</slot>
      </div>
      <div v-if="$slots.extra" class="overview-extra">
        <slot name="extra" />
      </div>
    </div>
    <div v-if="$slots.suffix" class="overview-suffix">
      <slot name="suffix" />
    </div>
  </div>
</template>

<script setup>
defineProps({
  label: String,
  value: [String, Number],
  variant: {
    type: String,
    default: 'default',
    validator: (value) => ['default', 'active', 'total', 'shell', 'status', 'tokens', 'cost', 'sessions', 'records'].includes(value)
  },
  interactive: {
    type: Boolean,
    default: true
  }
})
</script>

<style scoped>
.overview-card {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 1rem;
  background: rgba(13, 21, 37, 0.8);
  border: 1px solid rgba(0, 240, 255, 0.1);
  backdrop-filter: blur(10px);
  border-radius: 0.5rem;
  transition: all 0.3s ease;
}

.overview-card.interactive:hover {
  border-color: rgba(0, 240, 255, 0.2);
  transform: translateY(-2px);
}

.overview-icon {
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.5rem;
  background: rgba(0, 240, 255, 0.1);
  border: 1px solid rgba(0, 240, 255, 0.3);
  border-radius: 50%;
  flex-shrink: 0;
}

/* 变体样式 */
.overview-card.active .overview-icon {
  color: #10b981;
  border-color: #10b981;
  background: rgba(16, 185, 129, 0.1);
}

.overview-card.total .overview-icon {
  color: #00f0ff;
  border-color: #00f0ff;
}

.overview-card.shell .overview-icon {
  color: #a855f7;
  border-color: #a855f7;
  background: rgba(168, 85, 247, 0.1);
}

.overview-card.status .overview-icon {
  color: #6b7280;
  border-color: #6b7280;
}

.overview-card.tokens .overview-icon {
  color: #00f0ff;
  border-color: #00f0ff;
}

.overview-card.cost .overview-icon {
  color: #ff9f1c;
  border-color: #ff9f1c;
  background: rgba(255, 159, 28, 0.1);
}

.overview-card.sessions .overview-icon {
  color: #ffd60a;
  border-color: #ffd60a;
  background: rgba(255, 214, 10, 0.1);
}

.overview-card.records .overview-icon {
  color: #6b7280;
  border-color: #6b7280;
}

.overview-content {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  flex: 1;
}

.overview-label {
  font-size: 0.75rem;
  color: #6b7280;
  text-transform: uppercase;
  letter-spacing: 0.1em;
}

.overview-value {
  font-family: 'Orbitron', sans-serif;
  font-size: 1.5rem;
  font-weight: 700;
  color: #ffffff;
}

.overview-extra {
  font-size: 0.75rem;
  color: #6b7280;
}

.overview-suffix {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.75rem;
}

.overview-card.trend-up .overview-suffix {
  color: #00f0ff;
}

.overview-card.trend-down .overview-suffix {
  color: #ff9f1c;
}

.overview-card.trend-neutral .overview-suffix {
  color: #6b7280;
}
</style>
