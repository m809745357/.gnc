<template>
  <label class="gnc-checkbox-wrapper" :class="wrapperClasses">
    <input
      ref="inputRef"
      v-model="checked"
      type="checkbox"
      :disabled="disabled"
      :class="inputClasses"
      @change="handleChange"
    />
    <span v-if="label" class="gnc-checkbox-label">{{ label }}</span>
  </label>
</template>

<script setup>
import { ref, computed } from 'vue'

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
  variant: {
    type: String,
    default: 'default',
    validator: (value) => ['default', 'switch'].includes(value)
  },
  value: {
    type: [String, Number, Boolean],
    default: null
  }
})

const emit = defineEmits(['update:modelValue', 'change'])

const inputRef = ref(null)

const checked = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value)
})

const wrapperClasses = computed(() => ({
  'gnc-checkbox-wrapper--disabled': props.disabled,
  [`gnc-checkbox-wrapper--${props.variant}`]: props.variant
}))

const inputClasses = computed(() => ({
  'gnc-checkbox--checked': checked.value
}))

const handleChange = (event) => {
  emit('change', event.target.checked)
}

const focus = () => {
  inputRef.value?.focus()
}

defineExpose({
  focus
})
</script>

<style scoped>
.gnc-checkbox-wrapper {
  display: inline-flex;
  align-items: center;
  gap: var(--gnc-spacing-2);
  cursor: pointer;
  user-select: none;
}

.gnc-checkbox-wrapper--disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* Default checkbox style */
.gnc-checkbox-wrapper--default input[type="checkbox"] {
  appearance: none;
  -webkit-appearance: none;
  -moz-appearance: none;
  width: 1.125rem;
  height: 1.125rem;
  border: 2px solid var(--gnc-border-default);
  border-radius: var(--gnc-radius-sm);
  background-color: var(--gnc-bg-primary);
  cursor: pointer;
  transition: all var(--gnc-duration-base) var(--gnc-ease-default);
  position: relative;
}

.gnc-checkbox-wrapper--default input[type="checkbox"]:checked {
  background-color: var(--gnc-primary);
  border-color: var(--gnc-primary);
}

.gnc-checkbox-wrapper--default input[type="checkbox"]:checked::after {
  content: '✓';
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  color: var(--gnc-bg-primary);
  font-size: 0.875rem;
  font-weight: bold;
}

.gnc-checkbox-wrapper--default input[type="checkbox"]:focus {
  outline: none;
  box-shadow: 0 0 0 3px var(--gnc-primary-dim);
}

.gnc-checkbox-wrapper--default input[type="checkbox"]:disabled {
  cursor: not-allowed;
}

/* Switch variant */
.gnc-checkbox-wrapper--switch input[type="checkbox"] {
  appearance: none;
  -webkit-appearance: none;
  -moz-appearance: none;
  width: 2.75rem;
  height: 1.5rem;
  border: 2px solid var(--gnc-border-default);
  border-radius: var(--gnc-radius-full);
  background-color: var(--gnc-bg-secondary);
  cursor: pointer;
  transition: all var(--gnc-duration-base) var(--gnc-ease-default);
  position: relative;
}

.gnc-checkbox-wrapper--switch input[type="checkbox"]::after {
  content: '';
  position: absolute;
  top: 2px;
  left: 2px;
  width: 1.25rem;
  height: 1.25rem;
  border-radius: var(--gnc-radius-full);
  background-color: var(--gnc-text-muted);
  transition: all var(--gnc-duration-base) var(--gnc-ease-default);
}

.gnc-checkbox-wrapper--switch input[type="checkbox"]:checked {
  background-color: var(--gnc-primary);
  border-color: var(--gnc-primary);
}

.gnc-checkbox-wrapper--switch input[type="checkbox"]:checked::after {
  transform: translateX(1.25rem);
  background-color: var(--gnc-bg-primary);
}

.gnc-checkbox-wrapper--switch input[type="checkbox"]:focus {
  outline: none;
  box-shadow: 0 0 0 3px var(--gnc-primary-dim);
}

.gnc-checkbox-label {
  font-size: var(--gnc-text-base);
  color: var(--gnc-text-primary);
}
</style>
