<template>
  <div
    class="nav-item-container"
    @mouseenter="handleMouseEnter"
    @mouseleave="handleMouseLeave"
  >
    <!-- 主菜单标签 -->
    <component
      :is="mainTag"
      :to="group.path"
      class="nav-item"
      :class="{ 'is-active': isActive }"
      :aria-haspopup="hasChildren"
      :aria-expanded="isOpen && hasChildren"
      @click="handleClick"
    >
      <span class="nav-icon" v-if="group.icon">{{ group.icon }}</span>
      <span class="nav-label">{{ group.label }}</span>
      <span v-if="hasChildren" class="nav-arrow">▼</span>
    </component>

    <!-- 下拉菜单 -->
    <DropdownMenu
      v-if="hasChildren"
      :is-open="isOpen"
      :aria-label="`${group.label} Menu`"
      @close="close"
    >
      <DropdownItem
        v-for="child in group.children"
        :key="child.path"
        :to="child.path"
        :is-active="isChildActive(child.path)"
      >
        {{ child.label }}
      </DropdownItem>
    </DropdownMenu>
  </div>
</template>

<script setup>
import { ref, computed, onUnmounted } from 'vue'
import { useRouter, RouterLink } from 'vue-router'
import DropdownMenu from './DropdownMenu.vue'
import DropdownItem from './DropdownItem.vue'
import { useNavigation } from '@/composables/useNavigation'

const props = defineProps({
  group: {
    type: Object,
    required: true
  }
})

const router = useRouter()
const { isMobile, activeNav } = useNavigation()

const isOpen = ref(false)
let debounceTimer = null
let closeTimer = null

// 是否有子菜单
const hasChildren = computed(() => props.group.children && props.group.children.length > 0)

// 是否是独立页面
const isStandalone = computed(() => props.group.path && !hasChildren.value)

// 主标签类型
const mainTag = computed(() => isStandalone.value ? RouterLink : 'button')

// 当前是否激活
const isActive = computed(() => {
  if (!activeNav.value) return false
  return activeNav.value.groupId === props.group.id
})

// 子菜单项是否激活
const isChildActive = (path) => {
  return activeNav.value?.itemId === path
}

// 桌面端：鼠标悬停触发（150ms 防抖）
function handleMouseEnter() {
  if (isMobile.value || !hasChildren.value) return

  // 清除关闭定时器
  if (closeTimer) {
    clearTimeout(closeTimer)
    closeTimer = null
  }

  // 清除之前的防抖定时器
  if (debounceTimer) {
    clearTimeout(debounceTimer)
  }

  // 150ms 防抖
  debounceTimer = setTimeout(() => {
    isOpen.value = true
  }, 150)
}

function handleMouseLeave() {
  if (isMobile.value || !hasChildren.value) return

  // 清除防抖定时器
  if (debounceTimer) {
    clearTimeout(debounceTimer)
    debounceTimer = null
  }

  // 延迟关闭，避免意外关闭
  // DropdownMenu 有 onClickOutside 处理，这里只需简单延迟
  closeTimer = setTimeout(() => {
    isOpen.value = false
  }, 100)
}

// 移动端/点击触发
function handleClick() {
  if (isMobile.value && hasChildren.value) {
    isOpen.value = !isOpen.value
  } else if (isStandalone.value) {
    // 独立页面，导航到路由
    router.push(props.group.path)
  }
}

function close() {
  isOpen.value = false
}

// 清理定时器，防止内存泄漏
onUnmounted(() => {
  if (debounceTimer) {
    clearTimeout(debounceTimer)
  }
  if (closeTimer) {
    clearTimeout(closeTimer)
  }
})
</script>

<style scoped>
.nav-item-container {
  position: relative;
  display: inline-block;
}

.nav-item {
  position: relative;
  padding: 0.5rem 1rem;
  font-size: clamp(0.75rem, 2vw, 0.875rem);
  font-family: var(--gnc-font-mono);
  color: var(--gnc-text-muted);
  text-transform: uppercase;
  letter-spacing: var(--gnc-tracking-wide);
  transition: color var(--gnc-duration-base) var(--gnc-ease-default);
  cursor: pointer;
  background: none;
  border: none;
  display: flex;
  align-items: center;
  gap: 0.25rem;
  text-decoration: none;
}

.nav-item:hover,
.nav-item:focus {
  color: var(--gnc-primary);
  outline: none;
}

.nav-item.is-active {
  color: var(--gnc-primary);
}

.nav-icon {
  font-size: 1em;
}

.nav-arrow {
  font-size: 0.6em;
  opacity: 0.5;
  transition: transform var(--gnc-duration-base) var(--gnc-ease-default);
}

.nav-item[aria-expanded="true"] .nav-arrow {
  transform: rotate(180deg);
}

/* 响应式：平板紧凑模式 */
@media (max-width: 1023px) {
  .nav-item {
    font-size: 0.75rem;
    padding: 0.4rem 0.75rem;
  }
}
</style>
