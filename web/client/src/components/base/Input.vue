<template>
  <div class="gnc-input-wrapper" :class="wrapperClasses">
    <input
      :id="inputId"
      ref="inputRef"
      v-model="inputValue"
      :type="type"
      :placeholder="placeholder"
      :disabled="disabled"
      :readonly="readonly"
      :class="inputClasses"
      @focus="handleFocus"
      @blur="handleBlur"
    />
    <label v-if="label" :for="inputId" class="gnc-input-label">
      {{ label }}
    </label>
    <span v-if="showError" class="gnc-input-error">{{ error }}</span>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'

const props = defineProps({
  modelValue: {
    type: [String, Number],
    default: ''
  },
  type: {
    type: String,
    default: 'text',
    validator: (value) => ['text', 'password', 'email', 'number', 'tel'].includes(value)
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
  },
  readonly: {
    type: Boolean,
    default: false
  },
  error: {
    type: String,
    default: ''
  },
  size: {
    type: String,
    default: 'md',
    validator: (value) => ['sm', 'md', 'lg'].includes(value)
  },
  id: {
    type: String,
    default: () => `input-${Math.random().toString(36).substr(2, 9)}`
  }
})

const emit = defineEmits(['update:modelValue', 'focus', 'blur'])

const inputValue = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value)
})

const inputRef = ref(null)
const isFocused = ref(false)

const inputId = computed(() => props.id)

const wrapperClasses = computed(() => ({
  'gnc-input-wrapper--disabled': props.disabled,
  'gnc-input-wrapper--error': props.error,
  [`gnc-input-wrapper--${props.size}`]: props.size
}))

const inputClasses = computed(() => ({
  'gnc-input--focused': isFocused.value,
  'gnc-input--has-value': inputValue.value
}))

const showError = computed(() => Boolean(props.error))

const handleFocus = (event) => {
  isFocused.value = true
  emit('focus', event)
}

const handleBlur = (event) => {
  isFocused.value = false
  emit('blur', event)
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
.gnc-input-wrapper {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--gnc-spacing-2);
}

.gnc-input-wrapper--sm {
  --input-font-size: var(--gnc-text-sm);
  --input-padding: var(--gnc-spacing-2) var(--gnc-spacing-3);
}

.gnc-input-wrapper--md {
  --input-font-size: var(--gnc-text-base);
  --input-padding: var(--gnc-spacing-3) var(--gnc-spacing-4);
}

.gnc-input-wrapper--lg {
  --input-font-size: var(--gnc-text-lg);
  --input-padding: var(--gnc-spacing-4) var(--gnc-spacing-5);
}

input.gnc-input {
  width: 100%;
  padding: var(--input-padding);
  font-family: var(--gnc-font-mono);
  font-size: var(--input-font-size);
  color: var(--gnc-text-primary);
  background-color: var(--gnc-bg-primary);
  border: 1px solid var(--gnc-border-default);
  border-radius: var(--gnc-radius-base);
  transition: all var(--gnc-duration-base) var(--gnc-ease-default);
}

input.gnc-input::placeholder {
  color: var(--gnc-text-dim);
}

input.gnc-input:focus {
  outline: none;
  border-color: var(--gnc-primary);
  box-shadow: 0 0 0 3px var(--gnc-primary-dim);
}

input.gnc-input:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.gnc-input-wrapper--error input.gnc-input {
  border-color: var(--gnc-error);
}

.gnc-input-wrapper--error input.gnc-input:focus {
  box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.1);
}

.gnc-input-label {
  font-size: var(--gnc-text-sm);
  color: var(--gnc-text-secondary);
  font-weight: var(--gnc-font-medium);
}

.gnc-input-error {
  font-size: var(--gnc-text-sm);
  color: var(--gnc-error);
}
</style>
