<template>
  <div class="gnc-avatar" :class="avatarClasses" @click="handleClick">
    <!-- 背景扫描线 -->
    <div class="gnc-avatar-scan"></div>

    <!-- 头像图像或后备 -->
    <img
      v-if="src && !imageError"
      :src="src"
      :alt="alt"
      class="gnc-avatar-image"
      @error="handleImageError"
    />
    <span v-else class="gnc-avatar-fallback">
      {{ fallbackText }}
    </span>

    <!-- 状态指示器 -->
    <span
      v-if="status"
      class="gnc-avatar-status"
      :class="`gnc-avatar-status--${status}`"
    ></span>

    <!-- 装饰环 -->
    <span class="gnc-avatar-ring"></span>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'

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

const avatarClasses = computed(() => ({
  [`gnc-avatar--${props.size}`]: props.size,
  'gnc-avatar--clickable': props.clickable
}))

const fallbackText = computed(() => {
  // Get first letter of alt text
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
.gnc-avatar {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--gnc-radius-full);
  overflow: hidden;
  background: linear-gradient(135deg, var(--gnc-bg-secondary) 0%, var(--gnc-bg-tertiary) 100%);
  border: 2px solid var(--gnc-border-default);
  box-shadow: 0 0 15px rgba(0, 240, 255, 0.1),
              inset 0 0 20px rgba(0, 0, 0, 0.3);
  transition: all var(--gnc-duration-base) var(--gnc-ease-default);
}

/* 尺寸变体 */
.gnc-avatar--xs {
  width: 1.5rem;
  height: 1.5rem;
  font-size: var(--gnc-text-xs);
  border-width: 1px;
}

.gnc-avatar--sm {
  width: 2rem;
  height: 2rem;
  font-size: var(--gnc-text-sm);
  border-width: 2px;
}

.gnc-avatar--md {
  width: 2.5rem;
  height: 2.5rem;
  font-size: var(--gnc-text-base);
  border-width: 2px;
}

.gnc-avatar--lg {
  width: 3rem;
  height: 3rem;
  font-size: var(--gnc-text-lg);
  border-width: 2px;
}

.gnc-avatar--xl {
  width: 4rem;
  height: 4rem;
  font-size: var(--gnc-text-xl);
  border-width: 3px;
}

/* 可点击状态 */
.gnc-avatar--clickable {
  cursor: pointer;
}

.gnc-avatar--clickable:hover {
  border-color: var(--gnc-primary);
  box-shadow: 0 0 20px var(--gnc-primary-dim),
              0 0 40px rgba(0, 240, 255, 0.2);
  transform: scale(1.05);
}

/* 扫描线动画 */
.gnc-avatar-scan {
  position: absolute;
  inset: 0;
  opacity: 0.1;
  pointer-events: none;
  background: repeating-linear-gradient(
    0deg,
    transparent,
    transparent 1px,
    rgba(0, 240, 255, 0.1) 1px,
    rgba(0, 240, 255, 0.1) 2px
  );
  background-size: 100% 4px;
  animation: avatar-scan 3s linear infinite;
  border-radius: inherit;
}

@keyframes avatar-scan {
  0% {
    transform: translateY(-100%);
  }
  100% {
    transform: translateY(100%);
  }
}

.gnc-avatar-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
  position: relative;
  z-index: 1;
}

.gnc-avatar-fallback {
  font-family: var(--gnc-font-display);
  font-weight: var(--gnc-font-bold);
  font-size: inherit;
  color: var(--gnc-primary);
  text-shadow: 0 0 10px var(--gnc-primary-dim);
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* 状态指示器 */
.gnc-avatar-status {
  position: absolute;
  bottom: 0;
  right: 0;
  width: 0.75rem;
  height: 0.75rem;
  border-radius: var(--gnc-radius-full);
  border: 2px solid var(--gnc-bg-primary);
  z-index: 2;
  box-shadow: 0 0 8px currentColor;
}

.gnc-avatar-status--online {
  background: var(--gnc-success);
  animation: status-pulse 2s ease-in-out infinite;
}

.gnc-avatar-status--offline {
  background: var(--gnc-text-muted);
}

.gnc-avatar-status--away {
  background: var(--gnc-warning);
}

.gnc-avatar-status--busy {
  background: var(--gnc-error);
  animation: status-pulse 1s ease-in-out infinite;
}

@keyframes status-pulse {
  0%, 100% {
    opacity: 1;
  }
  50% {
    opacity: 0.5;
  }
}

/* 装饰环 - 科技感旋转环 */
.gnc-avatar-ring {
  position: absolute;
  inset: -3px;
  border: 1px dashed var(--gnc-border-subtle);
  border-radius: inherit;
  pointer-events: none;
  opacity: 0.3;
}

.gnc-avatar--lg .gnc-avatar-ring,
.gnc-avatar--xl .gnc-avatar-ring {
  inset: -4px;
}
</style>
