<template>
  <div class="radio-group space-y-2">
    <label
      v-for="option in normalizedOptions"
      :key="option.value"
      class="radio-label inline-flex items-center gap-3 cursor-pointer"
      :class="{ 'opacity-50 cursor-not-allowed': disabled || option.disabled }"
    >
      <input
        ref="inputRef"
        v-model="selectedValue"
        type="radio"
        :name="name"
        :value="option.value"
        :disabled="disabled || option.disabled"
        class="custom-radio"
        @change="handleChange"
      />
      <span class="label-text">{{ option.label }}</span>
    </label>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  modelValue: {
    type: [String, Number, Boolean],
    default: ''
  },
  options: {
    type: Array,
    default: () => []
  },
  name: {
    type: String,
    default: () => `radio-${Math.random().toString(36).substr(2, 9)}`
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
  inputRef.value?.focus()
}

defineExpose({
  focus
})
</script>

<style scoped>
/* Radio - 参考 Checkbox 样式 */
.custom-radio {
  position: relative;
  width: 20px;
  height: 20px;
  appearance: none;
  border: 2px solid rgba(0, 240, 255, 0.4);
  border-radius: 50%;
  background: transparent;
  cursor: pointer;
  transition: all 0.2s;
  flex-shrink: 0;
}

.custom-radio:checked {
  background: #00f0ff;
  border-color: #00f0ff;
  box-shadow: 0 0 0 4px rgba(0, 240, 255, 0.1);
}

.custom-radio:checked::after {
  content: '';
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 8px;
  height: 8px;
  background: #0a0e27;
  border-radius: 50%;
}

.custom-radio:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.label-text {
  color: #e0e0e0;
  font-size: 14px;
  font-family: 'JetBrains Mono', monospace;
  user-select: none;
}

.radio-label:has(.custom-radio:disabled) {
  pointer-events: none;
}
</style>
