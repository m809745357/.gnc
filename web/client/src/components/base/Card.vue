<template>
  <div
    :class="cardClasses"
    @click="handleClick"
  >
    <!-- 光效背景 -->
    <div v-if="glow" class="card-glow"></div>

    <!-- 扫描线 -->
    <div v-if="scanline" class="card-scanline"></div>

    <!-- 左边框装饰 -->
    <div v-if="leftBorder" class="card-left-border"></div>

    <div :class="{ 'relative': glow || scanline || leftBorder }">
      <slot />
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  clickable: {
    type: Boolean,
    default: false
  },
  hoverable: {
    type: Boolean,
    default: false
  },
  status: {
    type: String,
    default: '',
    validator: (value) => ['', 'active', 'inactive', 'warning', 'error'].includes(value)
  },
  variant: {
    type: String,
    default: 'default',
    validator: (value) => ['default', 'outlined', 'elevated', 'rich'].includes(value)
  },
  glow: {
    type: Boolean,
    default: false
  },
  scanline: {
    type: Boolean,
    default: false
  },
  leftBorder: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['click'])

const cardClasses = computed(() => {
  const classes = [
    // Base classes - 参考 TerminalView overview-card
    'group relative overflow-hidden',
    'flex items-center gap-4 p-4 rounded-lg transition-all duration-300',
    'border backdrop-blur-md',
  ]

  // Variant classes
  switch (props.variant) {
    case 'default':
      classes.push(
        'bg-[rgba(13,21,37,0.8)] border-[rgba(0,240,255,0.1)]'
      )
      break
    case 'outlined':
      classes.push(
        'bg-transparent border-[rgba(0,240,255,0.2)]'
      )
      break
    case 'elevated':
      classes.push(
        'bg-[rgba(13,21,37,0.95)] border-[rgba(0,240,255,0.15)] shadow-lg'
      )
      break
    case 'rich':
      classes.push(
        'bg-[#0d1525]/80 border-[#00f0ff]/20 hover:border-[#00f0ff]/60'
      )
      break
  }

  // Interactive states
  if (props.clickable || props.hoverable) {
    classes.push(
      'cursor-pointer hover:border-[rgba(0,240,255,0.2)] hover:shadow-[0_0_20px_rgba(0,240,255,0.1)]'
    )
  }

  // Status
  if (props.status) {
    classes.push(`card-status--${props.status}`)
  }

  return classes
})

const handleClick = (event) => {
  if (props.clickable) {
    emit('click', event)
  }
}
</script>

<style scoped>
/* Status variants */
.card-status--active {
  border-color: rgba(16, 185, 129, 0.3);
}

.card-status--inactive {
  border-color: rgba(107, 114, 128, 0.3);
}

.card-status--warning {
  border-color: rgba(251, 146, 60, 0.3);
}

.card-status--error {
  border-color: rgba(239, 68, 68, 0.3);
}

/* 光效背景 */
.card-glow {
  position: absolute;
  inset: 0;
  background: linear-gradient(135deg, rgba(0, 240, 255, 0.05) 0%, transparent 50%);
  opacity: 0;
  transition: opacity 0.3s ease;
  pointer-events: none;
  z-index: 0;
}

.group:hover .card-glow {
  opacity: 1;
}

/* 扫描线效果 */
.card-scanline {
  position: absolute;
  inset: 0;
  opacity: 0.05;
  pointer-events: none;
  background: repeating-linear-gradient(
    0deg,
    transparent,
    transparent 1px,
    rgba(0, 240, 255, 0.1) 1px,
    rgba(0, 240, 255, 0.1) 2px
  );
  background-size: 100% 4px;
  z-index: 0;
}

/* 左边框装饰 */
.card-left-border {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 1px;
  background: linear-gradient(to bottom, transparent, rgba(0, 240, 255, 0.4), transparent);
  z-index: 1;
}
</style>
