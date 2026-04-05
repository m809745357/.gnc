<template>
  <label class="checkbox-label inline-flex items-center gap-3 cursor-pointer">
    <input
      ref="inputRef"
      v-model="checked"
      type="checkbox"
      :disabled="disabled"
      class="custom-checkbox"
      @change="handleChange"
    />
    <span v-if="label" class="label-text">{{ label }}</span>
  </label>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  modelValue: {
    type: [Boolean, Array],
    default: false
  },
  label: {
    type: String,
    default: ''
  },
  disabled: {
    type: Boolean,
    default: false
  },
  value: {
    type: [String, Number, Boolean],
    default: null
  }
})

const emit = defineEmits(['update:modelValue', 'change'])

const checked = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value)
})

const handleChange = (event) => {
  emit('change', event.target.checked)
}

// Expose focus method
const focus = () => {
  inputRef.value?.focus()
}

defineExpose({
  focus
})
</script>

<style scoped>
/* Checkbox - 完全匹配 NotificationSettings 样式 */
.custom-checkbox {
  position: relative;
  width: 20px;
  height: 20px;
  appearance: none;
  border: 2px solid rgba(0, 240, 255, 0.4);
  border-radius: 4px;
  background: transparent;
  cursor: pointer;
  transition: all 0.2s;
  flex-shrink: 0;
}

.custom-checkbox:checked {
  background: #00f0ff;
  border-color: #00f0ff;
}

.custom-checkbox:checked::after {
  content: '✓';
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  color: #0a0e27;
  font-size: 12px;
  font-weight: bold;
}

.custom-checkbox:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.label-text {
  color: #e0e0e0;
  font-size: 14px;
  font-family: 'JetBrains Mono', monospace;
  user-select: none;
}

.checkbox-label:has(.custom-checkbox:disabled) {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
