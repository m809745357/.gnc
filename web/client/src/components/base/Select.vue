<template>
  <div class="gnc-select-wrapper" :class="wrapperClasses">
    <select
      ref="selectRef"
      v-model="selectedValue"
      :disabled="disabled"
      :class="selectClasses"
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
    <span class="gnc-select-arrow">▼</span>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'

const props = defineProps({
  modelValue: {
    type: [String, Number, Array],
    default: ''
  },
  options: {
    type: Array,
    default: () => [],
    validator: (value) => {
      // Options can be strings or objects with { value, label, disabled }
      return value.every(opt =>
        typeof opt === 'string' ||
        (typeof opt === 'object' && 'value' in opt)
      )
    }
  },
  placeholder: {
    type: String,
    default: ''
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

const selectRef = ref(null)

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

const wrapperClasses = computed(() => ({
  'gnc-select-wrapper--disabled': props.disabled,
  [`gnc-select-wrapper--${props.size}`]: props.size
}))

const selectClasses = computed(() => ({
  'gnc-select--has-value': selectedValue.value
}))

const handleChange = (event) => {
  emit('change', event.target.value)
}

const focus = () => {
  selectRef.value?.focus()
}

defineExpose({
  focus
})
</script>

<style scoped>
.gnc-select-wrapper {
  position: relative;
  display: inline-block;
  width: 100%;
}

.gnc-select-wrapper--sm select {
  padding: var(--gnc-spacing-2) var(--gnc-spacing-8) var(--gnc-spacing-2) var(--gnc-spacing-3);
  font-size: var(--gnc-text-sm);
}

.gnc-select-wrapper--md select {
  padding: var(--gnc-spacing-3) var(--gnc-spacing-10) var(--gnc-spacing-3) var(--gnc-spacing-4);
  font-size: var(--gnc-text-base);
}

.gnc-select-wrapper--lg select {
  padding: var(--gnc-spacing-4) var(--gnc-spacing-12) var(--gnc-spacing-4) var(--gnc-spacing-5);
  font-size: var(--gnc-text-lg);
}

.gnc-select-wrapper select {
  width: 100%;
  appearance: none;
  -webkit-appearance: none;
  -moz-appearance: none;
  font-family: var(--gnc-font-mono);
  color: var(--gnc-text-primary);
  background-color: var(--gnc-bg-primary);
  border: 1px solid var(--gnc-border-default);
  border-radius: var(--gnc-radius-base);
  cursor: pointer;
  transition: all var(--gnc-duration-base) var(--gnc-ease-default);
}

.gnc-select-wrapper select:focus {
  outline: none;
  border-color: var(--gnc-primary);
  box-shadow: 0 0 0 3px var(--gnc-primary-dim);
}

.gnc-select-wrapper select:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.gnc-select-arrow {
  position: absolute;
  right: var(--gnc-spacing-4);
  top: 50%;
  transform: translateY(-50%);
  pointer-events: none;
  font-size: 0.7em;
  color: var(--gnc-text-secondary);
}

.gnc-select-wrapper--disabled .gnc-select-arrow {
  opacity: 0.5;
}
</style>
