<template>
  <div class="select-wrapper">
    <label v-if="label" class="select-label">{{ label }}</label>
    <div class="relative">
      <select
        ref="selectRef"
        v-model="selectedValue"
        :disabled="disabled"
        class="custom-select"
        @change="handleChange"
      >
        <option v-if="placeholder" value="" disabled selected>
          {{ placeholder }}
        </option>
        <option
          v-for="option in normalizedOptions"
          :key="option.value"
          :value="option.value"
          :disabled="option.disabled"
        >
          {{ option.label }}
        </option>
      </select>
      <div class="select-arrow">▼</div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  modelValue: {
    type: [String, Number],
    default: ''
  },
  options: {
    type: Array,
    default: () => []
  },
  placeholder: {
    type: String,
    default: ''
  },
  label: {
    type: String,
    default: ''
  },
  disabled: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['update:modelValue', 'change'])

const selectedValue = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value)
})

const normalizedOptions = computed(() => {
  return props.options.map(option => {
    if (typeof option === 'string' || typeof option === 'number') {
      return { value: option, label: option }
    }
    return option
  })
})

const handleChange = (event) => {
  emit('change', event.target.value)
}

// Expose focus method
const focus = () => {
  selectRef.value?.focus()
}

defineExpose({
  focus
})
</script>

<style scoped>
/* Select - 完全匹配 NotificationSettings 样式 */
.select-wrapper {
  position: relative;
  width: 100%;
}

.select-label {
  display: block;
  color: #e0e0e0;
  font-size: 14px;
  font-family: 'JetBrains Mono', monospace;
  margin-bottom: 8px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.custom-select {
  width: 100%;
  padding: 10px 36px 10px 12px;
  background: #0a0e27;
  border: 1px solid rgba(0, 240, 255, 0.2);
  border-radius: 6px;
  color: #fff;
  font-family: 'JetBrains Mono', monospace;
  font-size: 14px;
  cursor: pointer;
  appearance: none;
  transition: all 0.2s;
}

.custom-select:focus {
  outline: none;
  border-color: #00f0ff;
  box-shadow: 0 0 0 3px rgba(0, 240, 255, 0.1);
}

.custom-select:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.custom-select option {
  background: #0d1525;
  color: #fff;
}

.select-arrow {
  position: absolute;
  right: 12px;
  top: 50%;
  transform: translateY(-50%);
  pointer-events: none;
  color: #00f0ff;
  font-size: 12px;
}
</style>
