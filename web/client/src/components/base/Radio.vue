<template>
  <div class="gnc-radio-group">
    <label
      v-for="option in normalizedOptions"
      :key="option.value"
      class="gnc-radio-wrapper"
      :class="{ 'gnc-radio-wrapper--disabled': disabled || option.disabled }"
    >
      <input
        ref="inputRef"
        v-model="selectedValue"
        type="radio"
        :name="name"
        :value="option.value"
        :disabled="disabled || option.disabled"
        class="gnc-radio-input"
        @change="handleChange"
      />
      <!-- 扫描线背景 -->
      <div class="gnc-radio-scan"></div>
      <!-- 发光效果 -->
      <div class="gnc-radio-glow"></div>
      <span class="gnc-radio-label">{{ option.label }}</span>
    </label>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'

const props = defineProps({
  modelValue: {
    type: [String, Number, Boolean],
    default: ''
  },
  options: {
    type: Array,
    default: () => [],
    validator: (value) => {
      return value.every(opt =>
        typeof opt === 'string' ||
        (typeof opt === 'object' && 'value' in opt)
      )
    }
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
  return props.options.map(opt => {
    if (typeof opt === 'string') {
      return { value: opt, label: opt, disabled: false }
    }
    return {
      value: opt.value,
      label: opt.label ?? opt.value,
      disabled: opt.disabled ?? false
    }
  })
})

const handleChange = (event) => {
  emit('change', event.target.value)
}
</script>

<style scoped>
.gnc-radio-group {
  display: flex;
  flex-direction: column;
  gap: var(--gnc-spacing-3);
}

.gnc-radio-wrapper {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: var(--gnc-spacing-3);
  cursor: pointer;
  user-select: no-select;
  padding: var(--gnc-spacing-2);
  border-radius: var(--gnc-radius-base);
  transition: all var(--gnc-duration-base) var(--gnc-ease-default);
  overflow: hidden;
}

.gnc-radio-wrapper:hover:not(.gnc-radio-wrapper--disabled) {
  background-color: var(--gnc-bg-secondary);
}

.gnc-radio-wrapper--disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.gnc-radio-input {
  position: relative;
  appearance: none;
  -webkit-appearance: none;
  -moz-appearance: none;
  width: 1.25rem;
  height: 1.25rem;
  border: 2px solid var(--gnc-border-default);
  border-radius: var(--gnc-radius-full);
  background-color: var(--gnc-bg-primary);
  cursor: pointer;
  transition: all var(--gnc-duration-base) var(--gnc-ease-default);
  z-index: 1;
}

.gnc-radio-input:checked {
  border-color: var(--gnc-primary);
  box-shadow: 0 0 10px var(--gnc-primary-dim),
              inset 0 0 10px var(--gnc-primary-dim);
}

.gnc-radio-input:checked::after {
  content: '';
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 0.625rem;
  height: 0.625rem;
  border-radius: var(--gnc-radius-full);
  background: radial-gradient(circle, var(--gnc-primary) 0%, var(--gnc-primary-dim) 100%);
  box-shadow: 0 0 8px var(--gnc-primary);
  animation: radio-pulse 2s ease-in-out infinite;
}

.gnc-radio-input:focus {
  outline: none;
  border-color: var(--gnc-primary);
  box-shadow: 0 0 0 3px var(--gnc-primary-dim),
              0 0 15px var(--gnc-primary-dim);
}

.gnc-radio-input:disabled {
  cursor: not-allowed;
}

/* 扫描线效果 */
.gnc-radio-scan {
  position: absolute;
  inset: 0;
  opacity: 0;
  pointer-events: none;
  background: repeating-linear-gradient(
    0deg,
    transparent,
    transparent 2px,
    rgba(0, 240, 255, 0.03) 2px,
    rgba(0, 240, 255, 0.03) 4px
  );
  background-size: 100% 8px;
  animation: scan-move 8s linear infinite;
  transition: opacity var(--gnc-duration-base) var(--gnc-ease-default);
}

.gnc-radio-wrapper:hover .gnc-radio-scan {
  opacity: 1;
}

/* 发光效果 */
.gnc-radio-glow {
  position: absolute;
  inset: -2px;
  border-radius: var(--gnc-radius-full);
  opacity: 0;
  pointer-events: none;
  background: radial-gradient(circle, var(--gnc-primary-dim) 0%, transparent 70%);
  transition: opacity var(--gnc-duration-base) var(--gnc-ease-default);
}

.gnc-radio-wrapper:hover .gnc-radio-glow {
  opacity: 0.5;
}

.gnc-radio-label {
  font-family: var(--gnc-font-mono);
  font-size: var(--gnc-text-base);
  color: var(--gnc-text-primary);
  letter-spacing: var(--gnc-tracking-wide);
  text-transform: uppercase;
  position: relative;
  z-index: 1;
}

.gnc-radio-wrapper:hover .gnc-radio-label {
  color: var(--gnc-primary);
  text-shadow: 0 0 8px var(--gnc-primary-dim);
}

@keyframes radio-pulse {
  0%, 100% {
    opacity: 1;
    transform: translate(-50%, -50%) scale(1);
  }
  50% {
    opacity: 0.8;
    transform: translate(-50%, -50%) scale(1.1);
  }
}

@keyframes scan-move {
  0% {
    transform: translateY(-100%);
  }
  100% {
    transform: translateY(100%);
  }
}
</style>
