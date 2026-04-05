<template>
  <label class="toggle-wrapper" :class="{ disabled: disabled }">
    <input
      type="checkbox"
      :checked="modelValue"
      :disabled="disabled"
      class="toggle-input"
      @change="handleChange"
    >
    <span class="toggle-slider">
      <span class="toggle-thumb"></span>
    </span>
    <span v-if="label || $slots.default" class="toggle-label">
      <slot>{{ modelValue ? activeLabel : inactiveLabel }}</slot>
    </span>
  </label>
</template>

<script setup>
const props = defineProps({
  modelValue: {
    type: Boolean,
    default: false
  },
  label: {
    type: String,
    default: ''
  },
  activeLabel: {
    type: String,
    default: 'ON'
  },
  inactiveLabel: {
    type: String,
    default: 'OFF'
  },
  disabled: {
    type: Boolean,
    default: false
  },
  size: {
    type: String,
    default: 'md',
    validator: (value) => ['sm', 'md', 'lg'].includes(value)
  }
})

const emit = defineEmits(['update:modelValue', 'change'])

const handleChange = (event) => {
  if (props.disabled) return
  const value = event.target.checked
  emit('update:modelValue', value)
  emit('change', value)
}
</script>

<style scoped>
.toggle-wrapper {
  display: inline-flex;
  align-items: center;
  gap: 0.75rem;
  cursor: pointer;
  user-select: none;
}

.toggle-wrapper.disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.toggle-input {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}

.toggle-slider {
  position: relative;
  width: 44px;
  height: 24px;
  background: rgba(0, 240, 255, 0.1);
  border: 1px solid rgba(0, 240, 255, 0.3);
  border-radius: 12px;
  transition: all 0.3s ease;
  flex-shrink: 0;
}

.toggle-thumb {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 18px;
  height: 18px;
  background: #6b7280;
  border-radius: 50%;
  transition: all 0.3s ease;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
}

.toggle-input:checked + .toggle-slider {
  background: rgba(0, 240, 255, 0.2);
  border-color: #00f0ff;
}

.toggle-input:checked + .toggle-slider .toggle-thumb {
  left: 22px;
  background: #00f0ff;
  box-shadow: 0 0 10px rgba(0, 240, 255, 0.5);
}

.toggle-wrapper:hover .toggle-slider {
  border-color: rgba(0, 240, 255, 0.5);
}

.toggle-wrapper.disabled:hover .toggle-slider {
  border-color: rgba(0, 240, 255, 0.3);
}

.toggle-label {
  font-size: 14px;
  font-family: 'JetBrains Mono', monospace;
  color: #6b7280;
  transition: color 0.3s ease;
}

.toggle-input:checked ~ .toggle-label {
  color: #00f0ff;
}

.toggle-wrapper.disabled .toggle-label {
  color: #6b7280;
}
</style>
