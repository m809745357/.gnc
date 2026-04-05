<template>
  <Transition name="tooltip">
    <div
      v-if="show && !dismissed"
      class="tooltip-container"
    >
      <div class="tooltip-content">
        <p class="tooltip-text">
          💡 悬停在菜单上查看更多选项
        </p>
        <button
          @click="dismiss"
          class="tooltip-close"
          aria-label="关闭提示"
        >
          ✓
        </button>
      </div>
      <div class="tooltip-arrow"></div>
    </div>
  </Transition>
</template>

<script setup>
import { ref, onMounted } from 'vue'

const STORAGE_KEY = 'gnc-nav-tooltip-dismissed'

const show = ref(false)
const dismissed = ref(false)

onMounted(() => {
  // 检查是否已关闭
  const isDismissed = localStorage.getItem(STORAGE_KEY)
  if (isDismissed) {
    dismissed.value = true
    return
  }

  // 延迟显示，避免干扰首次加载
  setTimeout(() => {
    show.value = true
  }, 2000)
})

function dismiss() {
  show.value = false
  dismissed.value = true
  localStorage.setItem(STORAGE_KEY, 'true')
}
</script>

<style scoped>
.tooltip-container {
  position: absolute;
  top: 100%;
  left: 50%;
  transform: translateX(-50%);
  margin-top: 0.5rem;
  z-index: 100;
  pointer-events: none;
}

.tooltip-content {
  background: rgba(0, 240, 255, 0.1);
  border: 1px solid rgba(0, 240, 255, 0.3);
  border-radius: 8px;
  padding: 0.75rem 1rem;
  color: var(--gnc-primary);
  font-size: 0.75rem;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  backdrop-filter: blur(8px);
  pointer-events: auto;
}

.tooltip-text {
  font-family: var(--gnc-font-mono);
}

.tooltip-close {
  background: rgba(0, 240, 255, 0.2);
  border: 1px solid rgba(0, 240, 255, 0.3);
  border-radius: 4px;
  color: var(--gnc-primary);
  width: 1.5rem;
  height: 1.5rem;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.2s;
}

.tooltip-close:hover {
  background: rgba(0, 240, 255, 0.3);
}

.tooltip-arrow {
  position: absolute;
  top: -6px;
  left: 50%;
  transform: translateX(-50%);
  width: 12px;
  height: 12px;
  background: var(--gnc-bg-elevated);
  border-left: 1px solid rgba(0, 240, 255, 0.3);
  border-top: 1px solid rgba(0, 240, 255, 0.3);
  transform: translateX(-50%) rotate(45deg);
}

/* 工具提示动画 */
.tooltip-enter-active,
.tooltip-leave-active {
  transition: opacity 0.3s ease, transform 0.3s ease;
}

.tooltip-enter-from,
.tooltip-leave-to {
  opacity: 0;
  transform: translateX(-50%) translateY(-8px);
}

.tooltip-enter-to,
.tooltip-leave-from {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}
</style>
