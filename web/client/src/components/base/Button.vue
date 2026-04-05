<template>
  <button
    :type="nativeType"
    :disabled="disabled || loading"
    :class="buttonClasses"
    @click="handleClick"
  >
    <span v-if="loading" class="inline-block mr-2 animate-spin">⌛</span>
    <span v-if="icon && !loading" class="inline-block mr-2">{{ icon }}</span>
    <span class="relative z-10">
      <slot />
    </span>
  </button>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  variant: {
    type: String,
    default: 'primary',
    validator: (value) => ['primary', 'secondary', 'success', 'warning', 'error', 'ghost', 'outline'].includes(value)
  },
  size: {
    type: String,
    default: 'md',
    validator: (value) => ['sm', 'md', 'lg'].includes(value)
  },
  nativeType: {
    type: String,
    default: 'button'
  },
  disabled: {
    type: Boolean,
    default: false
  },
  loading: {
    type: Boolean,
    default: false
  },
  icon: {
    type: String,
    default: ''
  },
  block: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['click'])

const buttonClasses = computed(() => {
  const classes = [
    // Base classes - 参考 TerminalView 的按钮
    'relative inline-flex items-center justify-center font-mono rounded border transition-all duration-300 overflow-hidden group',
    // Focus styles
    'focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-[#0a0e27]',
  ]

  // Size classes
  if (props.size === 'sm') {
    classes.push('px-3 py-1.5 text-xs')
  } else if (props.size === 'lg') {
    classes.push('px-6 py-3 text-base')
  } else {
    classes.push('px-5 py-2.5 text-sm')
  }

  // Block
  if (props.block) {
    classes.push('w-full')
  }

  // Variant classes - 支持 theme
  switch (props.variant) {
    case 'primary':
      classes.push(
        'bg-[#00f0ff]/10 text-[#00f0ff] border-[#00f0ff]/30',
        'hover:bg-[#00f0ff]/20 hover:border-[#00f0ff]/60 hover:shadow-[0_0_20px_rgba(0,240,255,0.3)]',
        'focus:ring-[#00f0ff]/50'
      )
      break
    case 'secondary':
      classes.push(
        'bg-gray-100/10 text-gray-300 border-gray-500/30',
        'hover:bg-gray-200/20 hover:border-gray-400/50 hover:shadow-[0_0_15px_rgba(156,163,175,0.2)]',
        'focus:ring-gray-400/50'
      )
      break
    case 'success':
      classes.push(
        'bg-green-500/10 text-green-400 border-green-500/30',
        'hover:bg-green-500/20 hover:border-green-500/60 hover:shadow-[0_0_20px_rgba(74,222,128,0.3)]',
        'focus:ring-green-400/50'
      )
      break
    case 'warning':
      classes.push(
        'bg-orange-500/10 text-orange-400 border-orange-500/30',
        'hover:bg-orange-500/20 hover:border-orange-500/60 hover:shadow-[0_0_20px_rgba(251,146,60,0.3)]',
        'focus:ring-orange-400/50'
      )
      break
    case 'error':
      classes.push(
        'bg-red-500/10 text-red-400 border-red-500/30',
        'hover:bg-red-500/20 hover:border-red-500/60 hover:shadow-[0_0_20px_rgba(248,113,113,0.3)]',
        'focus:ring-red-400/50'
      )
      break
    case 'ghost':
      classes.push(
        'bg-transparent text-gray-400 border-transparent',
        'hover:bg-gray-100/10 hover:text-gray-300',
        'focus:ring-gray-400/50'
      )
      break
    case 'outline':
      classes.push(
        'bg-transparent text-[#00f0ff] border-[#00f0ff]/30',
        'hover:bg-[#00f0ff]/10 hover:border-[#00f0ff]/60',
        'focus:ring-[#00f0ff]/50'
      )
      break
  }

  // Disabled state
  if (props.disabled || props.loading) {
    classes.push('opacity-50 cursor-not-allowed')
  }

  return classes
})

const handleClick = (event) => {
  if (!props.disabled && !props.loading) {
    emit('click', event)
  }
}
</script>

<!-- No scoped styles - using Tailwind utility classes only -->
