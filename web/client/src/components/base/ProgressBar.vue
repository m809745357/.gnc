<template>
  <div class="progress-wrapper">
    <div class="progress-label">
      <span>{{ label }}</span>
      <span class="progress-values">{{ displayValue }}</span>
    </div>
    <div class="progress-bar">
      <div
        :class="['progress-fill', statusClass]"
        :style="{ width: percentage + '%' }"
      >
        <div class="progress-glow"></div>
      </div>
      <div class="progress-markers">
        <span
          v-for="mark in thresholds"
          :key="mark"
          :class="['progress-marker', { active: percentage >= mark }]"
          :style="{ left: mark + '%' }"
        ></span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  label: {
    type: String,
    default: ''
  },
  value: {
    type: Number,
    default: 0
  },
  max: {
    type: Number,
    required: true
  },
  thresholds: {
    type: Array,
    default: () => [80, 100]
  },
  unit: {
    type: String,
    default: ''
  },
  showPercentage: {
    type: Boolean,
    default: true
  },
  warningThreshold: {
    type: Number,
    default: 80
  }
})

const percentage = computed(() => {
  if (!props.max || props.max <= 0) return 0
  return Math.min((props.value / props.max) * 100, 100)
})

const statusClass = computed(() => {
  if (percentage.value >= 100) return 'exceeded'
  if (percentage.value >= props.warningThreshold) return 'warning'
  return 'normal'
})

const displayValue = computed(() => {
  const formattedValue = formatNumber(props.value)
  const formattedMax = formatNumber(props.max)

  if (props.showPercentage) {
    return `${formattedValue} / ${formattedMax} (${Math.round(percentage.value)}%)`
  }
  return `${formattedValue} / ${formattedMax}${props.unit ? ' ' + props.unit : ''}`
})

const formatNumber = (num) => {
  if (num == null || num === 0) return '0'
  if (typeof num === 'number') {
    return num.toLocaleString('en-US', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2
    })
  }
  return num.toString()
}
</script>

<style scoped>
.progress-wrapper {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.progress-label {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: #6b7280;
  font-family: 'JetBrains Mono', monospace;
}

.progress-values {
  font-variant-numeric: tabular-nums;
  color: #ffffff;
}

.progress-bar {
  position: relative;
  height: 24px;
  background: rgba(0, 240, 255, 0.05);
  border: 1px solid rgba(0, 240, 255, 0.1);
  border-radius: 4px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  transition: width 0.5s ease;
  position: relative;
}

.progress-fill.normal {
  background: linear-gradient(90deg, rgba(0, 240, 255, 0.5), #00f0ff);
}

.progress-fill.warning {
  background: linear-gradient(90deg, rgba(255, 214, 10, 0.5), #ffd60a);
}

.progress-fill.exceeded {
  background: linear-gradient(90deg, rgba(255, 159, 28, 0.5), #ff9f1c);
  animation: exceeded-pulse 1s ease-in-out infinite;
}

@keyframes exceeded-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.7; }
}

.progress-glow {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: inherit;
  filter: blur(10px);
  opacity: 0.5;
}

.progress-markers {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  pointer-events: none;
}

.progress-marker {
  position: absolute;
  top: 0;
  width: 1px;
  height: 100%;
  background: rgba(0, 240, 255, 0.2);
  transform: translateX(-50%);
}

.progress-marker.active {
  background: rgba(255, 159, 28, 0.5);
}
</style>
