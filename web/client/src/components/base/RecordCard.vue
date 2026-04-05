<template>
  <div class="record-card" :class="{ clickable }" @click="handleClick">
    <div class="record-header">
      <div class="record-title">
        <span v-if="configName" class="config-badge">{{ configName }}</span>
        <span v-if="modelName" class="model-name">{{ modelName }}</span>
        <slot name="title" />
      </div>
      <div v-if="time || $slots.time" class="record-time">
        <slot name="time">{{ time }}</slot>
      </div>
    </div>
    <div v-if="$slots.default || metrics" class="record-metrics">
      <slot>
        <template v-for="(metric, index) in metrics" :key="index">
          <div class="metric" :class="metric.variant">
            <span v-if="metric.label" class="metric-label">{{ metric.label }}</span>
            <span class="metric-value">{{ metric.value }}</span>
          </div>
          <div v-if="index < metrics.length - 1" class="metric-divider">{{ metric.divider || '→' }}</div>
        </template>
      </slot>
    </div>
    <div v-if="$slots.extra" class="record-extra">
      <slot name="extra" />
    </div>
  </div>
</template>

<script setup>
defineProps({
  configName: String,
  modelName: String,
  time: String,
  metrics: {
    type: Array,
    default: () => []
  },
  clickable: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['click'])

const handleClick = () => {
  if (emit) {
    emit('click')
  }
}
</script>

<style scoped>
.record-card {
  padding: 1rem;
  background: rgba(13, 21, 37, 0.8);
  border: 1px solid rgba(0, 240, 255, 0.1);
  backdrop-filter: blur(10px);
  border-radius: 0.5rem;
  transition: all 0.3s ease;
}

.record-card.clickable:hover {
  border-color: rgba(0, 240, 255, 0.2);
  cursor: pointer;
}

.record-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.75rem;
}

.record-title {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.config-badge {
  padding: 0.25rem 0.5rem;
  background: rgba(0, 240, 255, 0.1);
  border: 1px solid rgba(0, 240, 255, 0.3);
  border-radius: 4px;
  font-size: 0.75rem;
  color: #00f0ff;
  font-family: 'JetBrains Mono', monospace;
}

.model-name {
  font-size: 0.875rem;
  color: #9ca3af;
  font-family: 'JetBrains Mono', monospace;
}

.record-time {
  font-size: 0.75rem;
  color: #6b7280;
  font-family: 'JetBrains Mono', monospace;
}

.record-metrics {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.metric {
  display: flex;
  align-items: center;
  gap: 0.25rem;
}

.metric.highlight {
  color: #00f0ff;
}

.metric.cost {
  color: #ff9f1c;
}

.metric-label {
  font-size: 0.625rem;
  color: #6b7280;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.metric-value {
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.875rem;
  color: #ffffff;
  font-variant-numeric: tabular-nums;
}

.metric-divider {
  color: #6b7280;
  font-size: 0.75rem;
}

.record-extra {
  margin-top: 0.75rem;
}

@media (max-width: 640px) {
  .record-metrics {
    gap: 0.25rem;
  }

  .metric-divider {
    display: none;
  }
}
</style>
