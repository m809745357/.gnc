<template>
  <div class="divider-wrapper">
    <!-- 装饰性光点 -->
    <span class="divider-dot divider-dot--start"></span>

    <!-- 分割线主体 -->
    <div class="divider-line">
      <!-- 扫描线效果 -->
      <div class="divider-scan"></div>
    </div>

    <!-- 可选文本标签 -->
    <span v-if="text" class="divider-label">
      <span class="divider-label-text">{{ text }}</span>
    </span>

    <div v-if="!text" class="divider-line">
      <div class="divider-scan"></div>
    </div>

    <span class="divider-dot divider-dot--end"></span>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  text: {
    type: String,
    default: ''
  },
  dashed: {
    type: Boolean,
    default: false
  },
  orientation: {
    type: String,
    default: 'horizontal',
    validator: (value) => ['horizontal', 'vertical'].includes(value)
  }
})

const dividerClasses = computed(() => ({
  'divider--dashed': props.dashed,
  'divider--vertical': props.orientation === 'vertical'
}))
</script>

<style scoped>
/* Divider Wrapper */
.divider-wrapper {
  display: flex;
  align-items: center;
  gap: 1rem;
  width: 100%;
  padding: 1rem 0;
}

.divider-wrapper:has(.divider-label) {
  gap: 0.5rem;
}

/* Divider Dot */
.divider-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #00f0ff;
  box-shadow: 0 0 8px #00f0ff,
              0 0 12px rgba(0, 240, 255, 0.3);
  flex-shrink: 0;
  animation: dot-pulse 2s ease-in-out infinite;
}

.divider-dot--start {
  animation-delay: 0s;
}

.divider-dot--end {
  animation-delay: 1s;
}

@keyframes dot-pulse {
  0%, 100% {
    opacity: 0.6;
    transform: scale(1);
  }
  50% {
    opacity: 1;
    transform: scale(1.3);
  }
}

/* Divider Line */
.divider-line {
  flex: 1;
  height: 1px;
  position: relative;
  background: linear-gradient(
    90deg,
    transparent 0%,
    rgba(0, 240, 255, 0.2) 10%,
    rgba(0, 240, 255, 0.4) 50%,
    rgba(0, 240, 255, 0.2) 90%,
    transparent 100%
  );
}

/* Divider Scan Line */
.divider-scan {
  position: absolute;
  inset: 0;
  opacity: 0.15;
  pointer-events: none;
  animation: divider-scan 3s linear infinite;
  background: repeating-linear-gradient(
    90deg,
    transparent 0px,
    rgba(0, 240, 255, 0.3) 1px,
    transparent 2px,
    transparent 10px
  );
}

@keyframes divider-scan {
  0% {
    transform: translateX(-100%);
  }
  100% {
    transform: translateX(100%);
  }
}

/* Dashed variant */
.divider--dashed .divider-line {
  background-image: linear-gradient(
    90deg,
    rgba(0, 240, 255, 0.2) 50%,
    transparent 50%
  );
  background-size: 10px 1px;
}

/* Divider Label */
.divider-label {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 1rem;
  flex-shrink: 0;
}

.divider-label-text {
  font-family: 'JetBrains Mono', monospace;
  font-size: 12px;
  font-weight: 600;
  color: #00f0ff;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  background: #0d1525;
  padding: 0.25rem 0.75rem;
  border: 1px solid rgba(0, 240, 255, 0.3);
  border-radius: 4px;
  box-shadow: 0 0 10px rgba(0, 240, 255, 0.1);
  position: relative;
  z-index: 1;
}

/* Vertical Divider */
.divider--vertical {
  flex-direction: column;
  width: auto;
  height: 100%;
  padding: 0 1rem;
}

.divider--vertical .divider-line {
  width: 1px;
  height: auto;
  background: linear-gradient(
    180deg,
    transparent 0%,
    rgba(0, 240, 255, 0.2) 10%,
    rgba(0, 240, 255, 0.4) 50%,
    rgba(0, 240, 255, 0.2) 90%,
    transparent 100%
  );
}

.divider--vertical .divider-scan {
  background: repeating-linear-gradient(
    0deg,
    transparent 0px,
    rgba(0, 240, 255, 0.3) 1px,
    transparent 2px,
    transparent 10px
  );
}
</style>
