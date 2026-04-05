<template>
  <div class="priority-control">
    <span class="priority-label">PRIORITY: {{ value }}</span>
    <button
      @click="handleUpdate(value - 1)"
      :disabled="value <= 1"
      class="priority-btn"
      aria-label="Increase priority"
    >
      ▲
    </button>
    <button
      @click="handleUpdate(value + 1)"
      :disabled="value >= 3"
      class="priority-btn"
      aria-label="Decrease priority"
    >
      ▼
    </button>
  </div>
</template>

<script setup>
defineProps({
  value: {
    type: Number,
    required: true,
    validator: (value) => value >= 1 && value <= 3
  }
})

const emit = defineEmits(['update:value'])

const handleUpdate = (newValue) => {
  if (newValue >= 1 && newValue <= 3) {
    emit('update:value', newValue)
  }
}
</script>

<style scoped>
.priority-control {
  display: flex;
  align-items: center;
  gap: 12px;
}

.priority-label {
  color: #aaa;
  font-size: 12px;
  font-family: 'JetBrains Mono', monospace;
}

.priority-btn {
  width: 28px;
  height: 28px;
  background: #1a1a2e;
  border: 1px solid rgba(0, 240, 255, 0.2);
  color: #00f0ff;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
}

.priority-btn:hover:not(:disabled) {
  background: rgba(0, 240, 255, 0.1);
  border-color: #00f0ff;
}

.priority-btn:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}
</style>
