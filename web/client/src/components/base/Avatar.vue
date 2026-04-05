<template>
  <div class="avatar-container" :class="avatarClasses" @click="handleClick">
    <!-- 头像图像或后备 -->
    <img
      v-if="src && !imageError"
      :src="src"
      :alt="alt"
      class="avatar-image"
      @error="handleImageError"
    />
    <span v-else class="avatar-fallback">
      {{ fallbackText }}
    </span>

    <!-- 状态指示器 -->
    <span
      v-if="status"
      class="avatar-status"
      :class="`avatar-status--${status}`"
    ></span>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'

const props = defineProps({
  src: {
    type: String,
    default: ''
  },
  alt: {
    type: String,
    default: 'Avatar'
  },
  size: {
    type: String,
    default: 'md',
    validator: (value) => ['xs', 'sm', 'md', 'lg', 'xl'].includes(value)
  },
  status: {
    type: String,
    default: '',
    validator: (value) => ['', 'online', 'offline', 'away', 'busy'].includes(value)
  },
  clickable: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['click'])

const imageError = ref(false)

const avatarClasses = computed(() => {
  const classes = [
    // Base classes
    'relative inline-flex items-center justify-center rounded-full overflow-hidden transition-all duration-200',
    // Background
    'bg-gradient-to-br from-[#0d1525] to-[#080c1f]',
    // Border
    'border-2 border-[rgba(0,240,255,0.2)]',
    // Shadow
    'shadow-[0_0_15px_rgba(0,240,255,0.1)]',
  ]

  // Size classes
  const sizeMap = {
    xs: 'w-6 h-6 text-xs',
    sm: 'w-8 h-8 text-sm',
    md: 'w-10 h-10 text-base',
    lg: 'w-12 h-12 text-lg',
    xl: 'w-16 h-16 text-xl'
  }
  classes.push(sizeMap[props.size])

  // Clickable
  if (props.clickable) {
    classes.push('cursor-pointer hover:border-[#00f0ff] hover:shadow-[0_0_20px_rgba(0,240,255,0.3)]')
  }

  return classes
})

const fallbackText = computed(() => {
  return props.alt.charAt(0).toUpperCase()
})

const handleImageError = () => {
  imageError.value = true
}

const handleClick = (event) => {
  if (props.clickable) {
    emit('click', event)
  }
}
</script>

<style scoped>
/* Avatar Image */
.avatar-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

/* Avatar Fallback */
.avatar-fallback {
  font-family: 'Orbitron', -apple-system, sans-serif;
  font-weight: bold;
  color: #00f0ff;
  text-shadow: 0 0 10px rgba(0, 240, 255, 0.5);
}

/* Status Indicator */
.avatar-status {
  position: absolute;
  bottom: 0;
  right: 0;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  border: 2px solid #0a0e27;
  box-shadow: 0 0 8px currentColor;
}

.avatar-status--online {
  background: #10b981;
  animation: pulse 2s ease-in-out infinite;
}

.avatar-status--offline {
  background: #6b7280;
}

.avatar-status--away {
  background: #f97316;
}

.avatar-status--busy {
  background: #ef4444;
  animation: pulse 1s ease-in-out infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
}
</style>
