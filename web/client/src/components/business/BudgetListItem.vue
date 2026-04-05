<template>
  <div :class="['budget-item', `budget-item--${budget.status || 'normal'}`]">
    <div class="budget-status">
      <div :class="['status-indicator', budget.status || 'normal']"></div>
    </div>

    <div class="budget-info">
      <div class="budget-header-row">
        <h3 class="budget-name">{{ budget.config_name }}</h3>
        <div class="budget-actions">
          <button class="action-btn edit" @click="$emit('edit', budget)" title="EDIT">
            ✎
          </button>
          <button class="action-btn delete" @click="$emit('delete', budget)" title="DELETE">
            ×
          </button>
        </div>
      </div>

      <div class="budget-period">
        PERIOD: <span>{{ periodLabel }}</span>
      </div>
    </div>

    <div class="budget-meters">
      <ProgressBar
        v-if="budget.token_limit"
        label="Tokens"
        :value="budget.usage?.total_tokens || 0"
        :max="budget.token_limit"
        :thresholds="[budget.alert_threshold || 80, 100]"
        :warning-threshold="budget.alert_threshold || 80"
      />

      <ProgressBar
        v-if="budget.cost_limit"
        label="Cost"
        :value="budget.usage?.total_cost || 0"
        :max="budget.cost_limit"
        unit="$"
        :thresholds="[budget.alert_threshold || 80, 100]"
        :warning-threshold="budget.alert_threshold || 80"
      />
    </div>

    <div v-if="budget.alerts && budget.alerts.length > 0" class="budget-alerts">
      <div
        v-for="(alert, index) in budget.alerts"
        :key="index"
        :class="['alert-item', alert.type]"
      >
        <span class="alert-icon">
          {{ alert.type === 'exceeded' ? '⚠' : '⚡' }}
        </span>
        <span class="alert-text">
          {{ alertText(alert) }}
        </span>
      </div>
    </div>

    <div class="budget-toggle">
      <Toggle
        :model-value="budget.is_enabled"
        @update:model-value="handleToggle"
        :active-label="'ENABLED'"
        :inactive-label="'DISABLED'"
      />
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import ProgressBar from '../base/ProgressBar.vue'
import Toggle from '../base/Toggle.vue'

const props = defineProps({
  budget: {
    type: Object,
    required: true
  }
})

const emit = defineEmits(['edit', 'delete', 'toggle'])

const periodLabel = computed(() => {
  const labels = {
    daily: 'DAILY',
    weekly: 'WEEKLY',
    monthly: 'MONTHLY'
  }
  return labels[props.budget.period] || props.budget.period
})

const alertText = (alert) => {
  const metricLabel = alert.metric === 'tokens' ? 'Token' : 'Cost'
  const percentage = Math.round(alert.ratio * 100)

  if (alert.type === 'exceeded') {
    return `${metricLabel} exceeded by ${percentage}%`
  }
  return `${metricLabel} usage reached ${percentage}%`
}

const handleToggle = (value) => {
  emit('toggle', { ...props.budget, is_enabled: value })
}
</script>

<style scoped>
.budget-item {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 1rem;
  padding: 1.5rem;
  background: rgba(13, 21, 37, 0.8);
  border: 1px solid rgba(0, 240, 255, 0.1);
  backdrop-filter: blur(10px);
  border-radius: 0.75rem;
  transition: all 0.3s ease;
  position: relative;
  overflow: hidden;
}

.budget-item::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  width: 3px;
  height: 100%;
  background: #00f0ff;
  opacity: 0.3;
  transition: opacity 0.3s ease;
}

.budget-item--warning::before { background: #ffd60a; }
.budget-item--exceeded::before { background: #ff9f1c; }
.budget-item--disabled::before { background: #6b7280; opacity: 0.2; }

.budget-item:hover {
  border-color: rgba(0, 240, 255, 0.3);
  transform: translateX(5px);
}

.budget-item:hover::before {
  opacity: 1;
}

.budget-status {
  display: flex;
  align-items: flex-start;
  padding-top: 0.5rem;
}

.status-indicator {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  position: relative;
}

.status-indicator::after {
  content: '';
  position: absolute;
  top: 50%;
  left: 50%;
  width: 20px;
  height: 20px;
  background: inherit;
  border-radius: 50%;
  transform: translate(-50%, -50%);
  opacity: 0.3;
  animation: ping 2s ease-out infinite;
}

@keyframes ping {
  0% { transform: translate(-50%, -50%) scale(0.5); opacity: 0.5; }
  100% { transform: translate(-50%, -50%) scale(1.5); opacity: 0; }
}

.status-indicator.normal { background: #00f0ff; }
.status-indicator.warning { background: #ffd60a; }
.status-indicator.exceeded {
  background: #ff9f1c;
  animation: ping 1s ease-out infinite;
}
.status-indicator.disabled { background: #6b7280; }
.status-indicator.disabled::after { animation: none; }

.budget-info {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.budget-header-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.budget-name {
  font-family: 'Orbitron', sans-serif;
  font-size: 1.125rem;
  font-weight: 700;
  color: #ffffff;
}

.budget-actions {
  display: flex;
  gap: 0.5rem;
}

.action-btn {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 240, 255, 0.05);
  border: 1px solid rgba(0, 240, 255, 0.2);
  color: #6b7280;
  cursor: pointer;
  transition: all 0.3s ease;
  font-size: 1rem;
  border-radius: 4px;
}

.action-btn:hover {
  background: rgba(0, 240, 255, 0.1);
  border-color: #00f0ff;
  color: #00f0ff;
}

.action-btn.delete:hover {
  background: rgba(255, 159, 28, 0.1);
  border-color: #ff9f1c;
  color: #ff9f1c;
}

.budget-period {
  font-size: 12px;
  color: #6b7280;
  font-family: 'JetBrains Mono', monospace;
}

.budget-period span {
  color: #00f0ff;
}

.budget-meters {
  grid-column: 2;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin-top: 0.5rem;
}

.budget-alerts {
  grid-column: 2;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin-top: 0.5rem;
}

.alert-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 0.75rem;
  border-radius: 4px;
  font-size: 12px;
  font-family: 'JetBrains Mono', monospace;
}

.alert-item.exceeded {
  background: rgba(255, 159, 28, 0.1);
  border: 1px solid rgba(255, 159, 28, 0.3);
  color: #ff9f1c;
}

.alert-item.warning {
  background: rgba(255, 214, 10, 0.1);
  border: 1px solid rgba(255, 214, 10, 0.3);
  color: #ffd60a;
}

.alert-icon {
  font-size: 1rem;
}

.budget-toggle {
  grid-column: 2;
  margin-top: 0.5rem;
}
</style>
