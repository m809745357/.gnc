<template>
  <div>
    <!-- Label - Exact Match -->
    <label v-if="label" :for="inputId" class="block text-sm font-mono mb-3 text-[#00f0ff]/80 flex items-center gap-2">
      <span class="text-[#00f0ff]">&gt;</span>
      {{ label }}
      <span v-if="required" class="text-red-500">*</span>
    </label>

    <!-- Input Container -->
    <div class="relative">
      <input
        :id="inputId"
        ref="inputRef"
        v-model="inputValue"
        :type="type"
        :placeholder="placeholder"
        :disabled="disabled"
        :readonly="readonly"
        class="w-full px-4 py-3 bg-[#0a0e27] border border-[#00f0ff]/20 rounded-lg focus:border-[#00f0ff] focus:outline-none text-white font-mono text-sm placeholder-gray-600 transition-colors"
        :class="{ 'border-red-500/50': error }"
        @focus="handleFocus"
        @blur="handleBlur"
      />
      <!-- Bottom Decoration Line -->
      <div class="absolute bottom-0 left-0 right-0 h-[1px] bg-gradient-to-r from-[#00f0ff]/30 via-transparent to-transparent"></div>
    </div>

    <!-- Hint Text -->
    <p v-if="hint && !error" class="text-xs text-gray-500 mt-2 font-mono flex items-center gap-2">
      <span class="text-[#00f0ff]/60">&gt;</span>
      {{ hint }}
    </p>

    <!-- Error Message -->
    <p v-if="error" class="text-red-400 text-sm mt-2 font-mono flex items-center gap-2">
      <span>⚠</span>
      {{ error }}
    </p>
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
  hint: {
    type: String,
    default: ''
  },
  required: {
    type: Boolean,
    default: false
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

const inputId = computed(() => props.id)

const handleFocus = (event) => {
  emit('focus', event)
}

const handleBlur = (event) => {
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

<!-- No scoped styles - using Tailwind utility classes only -->
