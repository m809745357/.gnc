<template>
  <div :class="['stat-card', `stat-card--${variant}`]">
    <div class="stat-icon">{{ icon }}</div>
    <div class="stat-content">
      <div class="stat-label">{{ label }}</div>
      <div class="stat-value">{{ value }}</div>
    </div>
  </div>
</template>

<script setup>
const props = defineProps({
  icon: {
    type: String,
    default: '◈'
  },
  label: {
    type: String,
    required: true
  },
  value: {
    type: [String, Number],
    required: true
  },
  variant: {
    type: String,
    default: 'default',
    validator: (value) => ['default', 'primary', 'success', 'warning', 'error', 'info'].includes(value)
  }
})
</script>

<style scoped>
.stat-card {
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

.stat-card:hover {
  border-color: rgba(0, 240, 255, 0.2);
  transform: translateY(-2px);
}

.stat-icon {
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

.stat-card--primary .stat-icon {
  color: #00f0ff;
  border-color: #00f0ff;
  background: rgba(0, 240, 255, 0.1);
}

.stat-card--success .stat-icon {
  color: #10b981;
  border-color: #10b981;
  background: rgba(16, 185, 129, 0.1);
}

.stat-card--warning .stat-icon {
  color: #ffd60a;
  border-color: #ffd60a;
  background: rgba(255, 214, 10, 0.1);
}

.stat-card--error .stat-icon {
  color: #ff9f1c;
  border-color: #ff9f1c;
  background: rgba(255, 159, 28, 0.1);
}

.stat-card--info .stat-icon {
  color: #a855f7;
  border-color: #a855f7;
  background: rgba(168, 85, 247, 0.1);
}

.stat-card--default .stat-icon {
  color: #6b7280;
  border-color: #6b7280;
  background: rgba(107, 114, 128, 0.1);
}

.stat-content {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  flex: 1;
}

.stat-label {
  font-size: 12px;
  color: #6b7280;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  font-family: 'JetBrains Mono', monospace;
}

.stat-value {
  font-family: 'Orbitron', -apple-system, sans-serif;
  font-size: 1.5rem;
  font-weight: 700;
  color: #ffffff;
}
</style>
