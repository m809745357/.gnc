<template>
  <div class="settings-item">
    <label class="settings-item-label">
      <Checkbox
        :model-value="modelValue"
        @update:modelValue="handleUpdate"
      />
      <span class="label-text">{{ label }}</span>
    </label>
    <div v-if="$slots.suffix" class="settings-item-suffix">
      <slot name="suffix" />
    </div>
  </div>
</template>

<script setup>
import Checkbox from './Checkbox.vue'

defineProps({
  modelValue: {
    type: Boolean,
    default: false
  },
  label: {
    type: String,
    required: true
  }
})

const emit = defineEmits(['update:modelValue'])

const handleUpdate = (value) => {
  emit('update:modelValue', value)
}
</script>

<style scoped>
.settings-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}

.settings-item:last-child {
  margin-bottom: 0;
}

.settings-item-label {
  display: flex;
  align-items: center;
  gap: 12px;
  cursor: pointer;
  user-select: none;
}

.label-text {
  color: #e0e0e0;
  font-size: 14px;
  font-family: 'JetBrains Mono', monospace;
}

.settings-item-suffix {
  display: flex;
  align-items: center;
  gap: 12px;
}
</style>
