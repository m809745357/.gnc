<template>
  <div class="gnc-divider" :class="dividerClasses">
    <!-- 装饰性光点 -->
    <span class="gnc-divider-dot gnc-divider-dot--start"></span>

    <!-- 分割线主体 -->
    <div class="gnc-divider-line">
      <!-- 扫描线效果 -->
      <div class="gnc-divider-scan"></div>
    </div>

    <!-- 可选文本标签 -->
    <span v-if="text" class="gnc-divider-label">
      <span class="gnc-divider-label-text">{{ text }}</span>
      <!-- 标签两侧的装饰线 -->
      <span class="gnc-divider-label-deco"></span>
    </div>

    <div class="gnc-divider-line">
      <div class="gnc-divider-scan"></div>
    </div>

    <span class="gnc-divider-dot gnc-divider-dot--end"></span>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  orientation: {
    type: String,
    default: 'horizontal',
    validator: (value) => ['horizontal', 'vertical'].includes(value)
  },
  text: {
    type: String,
    default: ''
  },
  dashed: {
    type: Boolean,
    default: false
  }
})

const dividerClasses = computed(() => ({
  [`gnc-divider--${props.orientation}`]: props.orientation,
  'gnc-divider--dashed': props.dashed,
  'gnc-divider--with-text': props.text
}))
</script>

<style scoped>
.gnc-divider {
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--gnc-spacing-4);
  width: 100%;
  padding: var(--gnc-spacing-4) 0;
}

.gnc-divider--vertical {
  flex-direction: column;
  width: auto;
  height: 100%;
  padding: 0 var(--gnc-spacing-4);
}

/* 装饰性光点 */
.gnc-divider-dot {
  width: 6px;
  height: 6px;
  border-radius: var(--gnc-radius-full);
  background: var(--gnc-primary);
  box-shadow: 0 0 8px var(--gnc-primary),
              0 0 12px var(--gnc-primary-dim);
  flex-shrink: 0;
  animation: dot-pulse 2s ease-in-out infinite;
}

.gnc-divider-dot--start {
  animation-delay: 0s;
}

.gnc-divider-dot--end {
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

/* 分割线主体 */
.gnc-divider-line {
  flex: 1;
  height: 1px;
  position: relative;
  background: linear-gradient(
    90deg,
    transparent 0%,
    var(--gnc-border-default) 10%,
    var(--gnc-border-strong) 50%,
    var(--gnc-border-default) 90%,
    transparent 100%
  );
}

.gnc-divider--vertical .gnc-divider-line {
  width: 1px;
  height: auto;
  background: linear-gradient(
    180deg,
    transparent 0%,
    var(--gnc-border-default) 10%,
    var(--gnc-border-strong) 50%,
    var(--gnc-border-default) 90%,
    transparent 100%
  );
}

/* 扫描线效果 */
.gnc-divider-scan {
  position: absolute;
  inset: 0;
  opacity: 0.15;
  pointer-events: none;
  animation: divider-scan 3s linear infinite;
}

.gnc-divider--horizontal .gnc-divider-scan {
  background: repeating-linear-gradient(
    90deg,
    transparent 0px,
    rgba(0, 240, 255, 0.3) 1px,
    transparent 2px,
    transparent 10px
  );
}

.gnc-divider--vertical .gnc-divider-scan {
  background: repeating-linear-gradient(
    0deg,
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

/* 虚线变体 */
.gnc-divider--dashed .gnc-divider-line {
  background-image: linear-gradient(
    90deg,
    var(--gnc-border-default) 50%,
    transparent 50%
  );
  background-size: 10px 1px;
}

.gnc-divider--vertical.gnc-divider--dashed .gnc-divider-line {
  background-image: linear-gradient(
    180deg,
    var(--gnc-border-default) 50%,
    transparent 50%
  );
  background-size: 1px 10px;
}

/* 文本标签 */
.gnc-divider-label {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 var(--gnc-spacing-4);
  flex-shrink: 0;
}

.gnc-divider-label-text {
  font-family: var(--gnc-font-mono);
  font-size: var(--gnc-text-xs);
  font-weight: var(--gnc-font-semibold);
  color: var(--gnc-primary);
  letter-spacing: var(--gnc-tracking-wider);
  text-transform: uppercase;
  background: var(--gnc-bg-secondary);
  padding: var(--gnc-spacing-1) var(--gnc-spacing-3);
  border: 1px solid var(--gnc-primary-border);
  border-radius: var(--gnc-radius-sm);
  box-shadow: 0 0 10px var(--gnc-primary-dim);
  position: relative;
  z-index: 1;
}

.gnc-divider-label-deco {
  position: absolute;
  inset: 0;
  border: 1px dashed var(--gnc-primary-border);
  border-radius: inherit;
  opacity: 0.3;
}
</style>
