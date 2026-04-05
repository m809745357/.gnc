<template>
  <div class="time-range-selector">
    <label v-if="label" class="selector-label">{{ label }}</label>
    <div class="time-selector">
      <button
        v-for="range in ranges"
        :key="range.value"
        :class="['time-btn', { active: modelValue === range.value }]"
        @click="handleSelect(range.value)"
      >
        {{ range.label }}
      </button>
    </div>
  </div>
</template>

<script setup>
defineProps({
  modelValue: {
    type: String,
    required: true
  },
  ranges: {
    type: Array,
    default: () => [
      { label: 'Today', value: 'today' },
      { label: 'This Week', value: 'week' },
      { label: 'This Month', value: 'month' }
    ]
  },
  label: String
})

const emit = defineEmits(['update:modelValue', 'change'])

const handleSelect = (value) => {
  emit('update:modelValue', value)
  emit('change', value)
}
</script>

<style scoped>
.time-range-selector {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.selector-label {
  font-size: 0.75rem;
  color: #6b7280;
  text-transform: uppercase;
  letter-spacing: 0.1em;
}

.time-selector {
  display: flex;
  gap: 0.5rem;
}

.time-btn {
  padding: 0.5rem 1rem;
  background: rgba(0, 240, 255, 0.05);
  border: 1px solid rgba(0, 240, 255, 0.2);
  color: #e8eaed;
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.875rem;
  cursor: pointer;
  transition: all 0.3s ease;
  border-radius: 4px;
}

.time-btn:hover {
  background: rgba(0, 240, 255, 0.1);
  border-color: rgba(0, 240, 255, 0.4);
}

.time-btn.active {
  background: rgba(0, 240, 255, 0.2);
  border-color: #00f0ff;
  box-shadow: 0 0 20px rgba(0, 240, 255, 0.3);
}
</style>
