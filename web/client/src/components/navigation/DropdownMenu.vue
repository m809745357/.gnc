<template>
  <Transition name="dropdown">
    <div
      v-if="isOpen"
      ref="menuRef"
      class="dropdown-menu"
      role="menu"
      :aria-label="ariaLabel"
      @keydown.esc="close"
      @keydown.tab="handleTab"
      @keydown.arrow-down="handleArrowDown"
      @keydown.arrow-up="handleArrowUp"
      @keydown.home="handleHome"
      @keydown.end="handleEnd"
    >
      <slot />
    </div>
  </Transition>
</template>

<script setup>
import { ref, watch, nextTick } from 'vue'
import { onClickOutside } from '@vueuse/core'

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false
  },
  ariaLabel: {
    type: String,
    required: true
  }
})

const emit = defineEmits(['close'])

const menuRef = ref(null)
const menuItems = ref([])

// 点击外部关闭
onClickOutside(menuRef, () => {
  if (props.isOpen) {
    emit('close')
  }
})

// 焦点陷阱：Tab 键在菜单内循环
function handleTab(event) {
  const items = menuItems.value
  if (items.length === 0) return

  const currentIndex = items.indexOf(event.target)
  const lastIndex = items.length - 1

  // 如果在最后一个元素按 Tab，循环到第一个
  if (currentIndex === lastIndex && !event.shiftKey) {
    event.preventDefault()
    items[0].focus()
  }
  // 如果在第一个元素按 Shift+Tab，循环到最后一个
  if (currentIndex === 0 && event.shiftKey) {
    event.preventDefault()
    items[lastIndex].focus()
  }
}

// 方向键导航：向下
function handleArrowDown(event) {
  event.preventDefault()
  const items = menuItems.value
  if (items.length === 0) return

  const currentIndex = items.indexOf(document.activeElement)
  const nextIndex = (currentIndex + 1) % items.length
  items[nextIndex].focus()
}

// 方向键导航：向上
function handleArrowUp(event) {
  event.preventDefault()
  const items = menuItems.value
  if (items.length === 0) return

  const currentIndex = items.indexOf(document.activeElement)
  const prevIndex = currentIndex <= 0 ? items.length - 1 : currentIndex - 1
  items[prevIndex].focus()
}

// Home 键：跳到第一个
function handleHome(event) {
  event.preventDefault()
  if (menuItems.value.length > 0) {
    menuItems.value[0].focus()
  }
}

// End 键：跳到最后一个
function handleEnd(event) {
  event.preventDefault()
  if (menuItems.value.length > 0) {
    menuItems.value[menuItems.value.length - 1].focus()
  }
}

// 菜单打开时，收集所有可聚焦元素
watch(() => props.isOpen, async (isOpen) => {
  if (isOpen) {
    await nextTick()
    // 收集所有 menuitem 元素
    menuItems.value = Array.from(
      menuRef.value?.querySelectorAll('[role="menuitem"]') || []
    )
    // 自动聚焦第一个元素
    if (menuItems.value.length > 0) {
      menuItems.value[0].focus()
    }
  } else {
    menuItems.value = []
  }
})

function close() {
  emit('close')
}
</script>

<style scoped>
.dropdown-menu {
  position: absolute;
  top: 100%;
  left: 0;
  min-width: 180px;
  background: rgba(15, 23, 42, 0.98);
  border: 1px solid rgba(0, 240, 255, 0.3);
  border-radius: 0 0 8px 8px;
  overflow: hidden;
  z-index: 60; /* 高于导航栏的 z-index: 50 */
}

/* 下拉动画 */
.dropdown-enter-active,
.dropdown-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.dropdown-enter-from,
.dropdown-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}

.dropdown-enter-to,
.dropdown-leave-from {
  opacity: 1;
  transform: translateY(0);
}

/* 响应式：平板 */
@media (max-width: 1023px) {
  .dropdown-menu {
    min-width: 180px;
    left: 0;
  }
}

/* 响应式：移动端 */
@media (max-width: 767px) {
  .dropdown-menu {
    left: 0;
    right: 0;
    min-width: 100%;
  }
}
</style>
