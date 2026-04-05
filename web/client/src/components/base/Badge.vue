<template>
  <span class="status-badge" :class="badgeClasses">
    <span v-if="dot" class="status-dot"></span>
    <span v-if="$slots.default" class="status-text">
      <slot />
    </span>
  </span>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  variant: {
    type: String,
    default: 'primary',
    validator: (value) => ['primary', 'success', 'warning', 'error', 'default', 'info'].includes(value)
  },
  dot: {
    type: Boolean,
    default: false
  },
  size: {
    type: String,
    default: 'md',
    validator: (value) => ['sm', 'md', 'lg'].includes(value)
  }
})

const badgeClasses = computed(() => {
  const classes = [
    // Base classes - 参考 NotificationSettings status-badge
    'inline-flex items-center gap-2 rounded-lg font-mono border transition-all duration-200'
  ]

  // Size classes
  if (props.size === 'sm') {
    classes.push('px-2 py-1 text-xs')
  } else if (props.size === 'lg') {
    classes.push('px-4 py-2 text-sm')
  } else {
    classes.push('px-3 py-1.5 text-xs')
  }

  // Variant classes
  switch (props.variant) {
    case 'primary':
      classes.push(
        'bg-[#00f0ff]/10 text-[#00f0ff] border-[#00f0ff]/30'
      )
      break
    case 'success':
      classes.push(
        'bg-green-500/10 text-green-400 border-green-500/30'
      )
      break
    case 'warning':
      classes.push(
        'bg-orange-500/10 text-orange-400 border-orange-500/30'
      )
      break
    case 'error':
      classes.push(
        'bg-red-500/10 text-red-400 border-red-500/30'
      )
      break
    case 'info':
      classes.push(
        'bg-purple-500/10 text-purple-400 border-purple-500/30'
      )
      break
    case 'default':
      classes.push(
        'bg-[#1a1a2e] text-gray-400 border-[#333]'
      )
      break
  }

  return classes
})
</script>

<style scoped>
/* Status Dot */
.status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: currentColor;
  animation: pulse 2s ease-in-out infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
}

/* Variant-specific dot colors */
.status-badge:has(.variant-success) .status-dot {
  background: #10b981;
}

.status-badge:has(.variant-warning) .status-dot {
  background: #f97316;
}

.status-badge:has(.variant-error) .status-dot {
  background: #ef4444;
}

.status-badge:has(.variant-primary) .status-dot {
  background: #00f0ff;
}
</style>
