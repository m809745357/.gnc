# 导航菜单分组实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将12个平铺的导航菜单项重组为5个功能分组，通过下拉菜单展示子功能，解决导航栏过度拥挤问题。

**Architecture:** 创建4个新组件（NavigationBar、NavItem、DropdownMenu、DropdownItem）和1个composable（useNavigation），在App.vue中集成。下拉菜单使用hover触发（桌面）/click触发（移动），150ms防抖，z-index 60。

**Tech Stack:** Vue 3 Composition API, Vue Router 4, Tailwind CSS, @vueuse/core (onClickOutside)

---

## 文件结构

```
web/client/src/
├── components/
│   └── navigation/           # 新建目录
│       ├── NavigationBar.vue    # 主导航容器
│       ├── NavItem.vue          # 单个导航项（含下拉逻辑）
│       ├── DropdownMenu.vue     # 下拉菜单容器（含焦点陷阱）
│       └── DropdownItem.vue     # 下拉菜单项
├── composables/
│   └── useNavigation.js     # 导航配置和通用逻辑
├── App.vue                   # 修改：集成新导航
└── router.js                 # 不变：保持现有路由
```

---

## 阶段 1：基础组件和配置

### Task 1: 创建导航配置 composable

**Files:**
- Create: `web/client/src/composables/useNavigation.js`

- [ ] **Step 1: 创建 useNavigation.js 文件**

```javascript
// web/client/src/composables/useNavigation.js
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useMediaQuery } from '@vueuse/core'

/**
 * 导航配置
 * 包含5个主分组：监控、配置、数据、工具、设计
 */
export const navigationGroups = [
  {
    id: 'monitor',
    label: 'MONITOR',
    icon: '📊',
    path: '/dashboard',
    children: null // 独立页面，无下拉
  },
  {
    id: 'config',
    label: 'CONFIG',
    icon: '⚙️',
    path: null, // 有子菜单，无直接路径
    children: [
      { label: 'Config List', path: '/config' },
      { label: 'Workspaces', path: '/workspaces' },
      { label: 'Notifications', path: '/notifications' },
      { label: 'Prompts', path: '/prompts' },
      { label: 'Extensions', path: '/extensions' }
    ]
  },
  {
    id: 'data',
    label: 'DATA',
    icon: '📈',
    path: null,
    children: [
      { label: 'Token Stats', path: '/stats' },
      { label: 'Dialogue Stats', path: '/dialogue' },
      { label: 'Budget Manager', path: '/budgets' }
    ]
  },
  {
    id: 'tools',
    label: 'TOOLS',
    icon: '🛠️',
    path: '/terminal',
    children: null // 独立页面
  },
  {
    id: 'design',
    label: 'DESIGN',
    icon: '🎨',
    path: null,
    children: [
      { label: 'Components', path: '/design' },
      { label: 'Business', path: '/business-design' }
    ]
  }
]

/**
 * 检测移动端设备
 * 使用 @vueuse/core 的 useMediaQuery 自动响应媒体查询变化
 * @returns {Ref<boolean>}
 */
export function useIsMobile() {
  // 检测是否支持 hover（不支持则认为是移动设备）
  return useMediaQuery('(hover: none)')
}

/**
 * 获取当前激活的导航项
 * @returns {ComputedRef<{groupId: string, itemId: string}|null>}
 */
export function useActiveNav() {
  const route = useRoute()

  return computed(() => {
    const currentPath = route.path

    // 检查每个分组
    for (const group of navigationGroups) {
      // 独立页面
      if (group.path && currentPath === group.path) {
        return { groupId: group.id, itemId: null }
      }
      // 有子菜单的分组
      if (group.children) {
        const activeChild = group.children.find(child => child.path === currentPath)
        if (activeChild) {
          return { groupId: group.id, itemId: activeChild.path }
        }
      }
    }

    return null
  })
}

/**
 * 主要的导航 composable
 */
export function useNavigation() {
  const isMobile = useIsMobile()
  const activeNav = useActiveNav()

  return {
    navigationGroups,
    isMobile,
    activeNav
  }
}
```

- [ ] **Step 2: 验证文件创建成功**

Run: `ls -la "D:/GenericNodeConsole/web/client/src/composables/useNavigation.js"`
Expected: 文件存在

- [ ] **Step 3: 提交**

```bash
git add web/client/src/composables/useNavigation.js
git commit -m "feat: add navigation configuration composable"
```

---

### Task 2: 创建 DropdownItem 组件

**Files:**
- Create: `web/client/src/components/navigation/DropdownItem.vue`

- [ ] **Step 1: 创建 DropdownItem.vue**

```vue
<template>
  <component
    :is="tag"
    :to="to"
    class="dropdown-item"
    :class="{ 'is-active': isActive }"
    :aria-current="isActive ? 'page' : undefined"
    role="menuitem"
    tabindex="-1"
  >
    <slot />
  </component>
</template>

<script setup>
import { computed } from 'vue'
import { RouterLink } from 'vue-router'

const props = defineProps({
  to: {
    type: String,
    required: true
  },
  isActive: {
    type: Boolean,
    default: false
  }
})

// 根据是否有 to 属性决定是 RouterLink 还是 a 标签
const tag = computed(() => props.to ? RouterLink : 'a')
</script>

<style scoped>
.dropdown-item {
  padding: 0.75rem 1rem;
  border-bottom: 1px solid rgba(0, 240, 255, 0.1);
  cursor: pointer;
  transition: all 0.2s;
  font-size: 0.875rem;
  font-family: var(--gnc-font-mono);
  color: var(--gnc-text-muted);
  display: block;
  width: 100%;
  text-align: left;
  background: none;
  border: none;
  min-height: 44px; /* WCAG 触摸目标最小尺寸 */
}

.dropdown-item:last-child {
  border-bottom: none;
}

.dropdown-item:hover,
.dropdown-item:focus {
  background: rgba(0, 240, 255, 0.1);
  color: var(--gnc-primary);
  outline: none;
}

.dropdown-item.is-active {
  color: var(--gnc-primary);
  background: rgba(0, 240, 255, 0.05);
}
</style>
```

- [ ] **Step 2: 提交**

```bash
git add web/client/src/components/navigation/DropdownItem.vue
git commit -m "feat: add DropdownItem component"
```

---

### Task 3: 创建 DropdownMenu 组件

**Files:**
- Create: `web/client/src/components/navigation/DropdownMenu.vue`

- [ ] **Step 1: 创建 DropdownMenu.vue（含焦点陷阱和方向键导航）**

```vue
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
```

- [ ] **Step 2: 提交**

```bash
git add web/client/src/components/navigation/DropdownMenu.vue
git commit -m "feat: add DropdownMenu component with focus trap"
```

---

### Task 4: 创建 NavItem 组件

**Files:**
- Create: `web/client/src/components/navigation/NavItem.vue`

- [ ] **Step 1: 创建 NavItem.vue（含防抖逻辑）**

```vue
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
import { ref, computed, onUnmounted, RouterLink } from 'vue'
import { useRouter } from 'vue-router'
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
```

- [ ] **Step 2: 提交**

```bash
git add web/client/src/components/navigation/NavItem.vue
git commit -m "feat: add NavItem component with debounce and cleanup"
```

---

### Task 5: 创建 NavigationBar 组件（含 Dashboard 全屏功能）

**Files:**
- Create: `web/client/src/components/navigation/NavigationBar.vue`

- [ ] **Step 1: 创建 NavigationBar.vue**

```vue
<template>
  <nav
    v-show="!isDashboardRoute"
    class="navigation-bar"
  >
    <div class="nav-container">
      <!-- Logo -->
      <div class="nav-logo">
        <!-- Dashboard 可点击进入全屏 -->
        <a
          href="/dashboard"
          @click.prevent="goToDashboard"
          class="logo-link"
        >
          <div class="logo-icon">
            <div class="logo-pulse"></div>
            <div class="logo-inner"></div>
            <span class="logo-text">GNC</span>
          </div>
        </a>
        <span class="logo-subtitle">GENERIC NODE CONSOLE</span>
      </div>

      <!-- 导航菜单 -->
      <div class="nav-menu">
        <NavItem
          v-for="group in navigationGroups"
          :key="group.id"
          :group="group"
        />
      </div>
    </div>
  </nav>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useNavigation } from '@/composables/useNavigation'
import NavItem from './NavItem.vue'

const route = useRoute()
const router = useRouter()
const { navigationGroups } = useNavigation()

// 检测是否为监控大屏路由
const isDashboardRoute = computed(() => route.path === '/dashboard')

// 进入全屏并导航到 dashboard
const goToDashboard = async () => {
  try {
    // 请求全屏
    if (document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen()
    } else if (document.documentElement.webkitRequestFullscreen) {
      // Safari
      await document.documentElement.webkitRequestFullscreen()
    } else if (document.documentElement.msRequestFullscreen) {
      // IE11
      await document.documentElement.msRequestFullscreen()
    }
  } catch (error) {
    console.log('Fullscreen request failed or was denied:', error)
  }

  // 导航到 dashboard
  router.push('/dashboard')
}
</script>

<style scoped>
.navigation-bar {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 50;
  background: var(--gnc-bg-elevated);
  border-bottom: 1px solid rgba(0, 240, 255, 0.3);
  backdrop-filter: blur(12px);
}

.nav-container {
  max-width: 80rem; /* Tailwind max-w-7xl */
  margin: 0 auto;
  padding: 1rem 1.5rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

/* Logo 样式 */
.nav-logo {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.logo-link {
  text-decoration: none;
  display: block;
}

.logo-icon {
  position: relative;
  width: 2.5rem;
  height: 2.5rem;
  display: flex;
  align-items: center;
  justify-content: center;
}

.logo-pulse {
  position: absolute;
  inset: 0;
  border: 1px solid var(--gnc-primary);
  border-radius: 4px;
  animation: gnc-pulse 2s ease-in-out infinite;
  opacity: 0.5;
}

.logo-inner {
  position: absolute;
  inset: 0.25rem;
  border: 1px solid var(--gnc-primary);
  border-radius: 3px;
  opacity: 0.5;
}

.logo-text {
  position: relative;
  z-index: 1;
  color: var(--gnc-primary);
  font-family: var(--gnc-font-mono);
  font-size: 0.875rem;
  font-weight: bold;
}

.logo-subtitle {
  color: var(--gnc-text-muted);
  font-size: 0.875rem;
  font-family: var(--gnc-font-mono);
  letter-spacing: 0.1em;
}

/* 导航菜单 */
.nav-menu {
  display: flex;
  align-items: center;
  gap: 0.25rem;
}

/* 响应式 */
@media (max-width: 1023px) {
  .nav-container {
    padding: 1rem;
  }

  .logo-subtitle {
    display: none;
  }
}
</style>
```

- [ ] **Step 2: 提交**

```bash
git add web/client/src/components/navigation/NavigationBar.vue
git commit -m "feat: add NavigationBar component"
```

---

### Task 5b: 创建首次访问提示组件

**Files:**
- Create: `web/client/src/components/navigation/FirstVisitTooltip.vue`

- [ ] **Step 1: 创建 FirstVisitTooltip.vue**

```vue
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
```

- [ ] **Step 2: 提交**

```bash
git add web/client/src/components/navigation/FirstVisitTooltip.vue
git commit -m "feat: add first visit tooltip component"
```

---

### Task 5c: 创建 Feature Flag 系统

**Files:**
- Create: `web/client/src/composables/useFeatureFlags.js`
- Modify: `web/client/src/App.vue`

- [ ] **Step 1: 创建 useFeatureFlags.js**

```javascript
// web/client/src/composables/useFeatureFlags.js
import { ref, watch } from 'vue'

const STORAGE_KEY = 'gnc-feature-flags'

// 默认功能标志
const defaultFlags = {
  useNewNavigation: true // 新导航系统开关
}

// 从 localStorage 加载功能标志
function loadFlags() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored) {
      return { ...defaultFlags, ...JSON.parse(stored) }
    }
  } catch (error) {
    console.warn('Failed to load feature flags:', error)
  }
  return { ...defaultFlags }
}

// 保存功能标志到 localStorage
function saveFlags(flags) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(flags))
  } catch (error) {
    console.warn('Failed to save feature flags:', error)
  }
}

// 创建响应式的功能标志
const flags = ref(loadFlags())

// 监听变化并自动保存
watch(flags, (newFlags) => {
  saveFlags(newFlags)
}, { deep: true })

/**
 * 功能标志 composable
 */
export function useFeatureFlags() {
  /**
   * 获取功能标志状态
   */
  const isEnabled = (flagName) => {
    return flags.value[flagName] ?? false
  }

  /**
   * 设置功能标志
   */
  const setFlag = (flagName, value) => {
    flags.value[flagName] = value
  }

  /**
   * 切换功能标志
   */
  const toggleFlag = (flagName) => {
    flags.value[flagName] = !flags.value[flagName]
  }

  /**
   * 重置所有功能标志为默认值
   */
  const resetFlags = () => {
    flags.value = { ...defaultFlags }
  }

  return {
    flags,
    isEnabled,
    setFlag,
    toggleFlag,
    resetFlags
  }
}
```

- [ ] **Step 2: 提交**

```bash
git add web/client/src/composables/useFeatureFlags.js
git commit -m "feat: add feature flags system"
```

---

## 阶段 2：集成到 App.vue

### Task 6: 备份现有 App.vue

**Files:**
- Backup: `web/client/src/App.vue` → `web/client/src/App.vue.backup`

- [ ] **Step 1: 备份 App.vue**

```bash
cp "D:/GenericNodeConsole/web/client/src/App.vue" "D:/GenericNodeConsole/web/client/src/App.vue.backup"
```

- [ ] **Step 2: 验证备份成功**

Run: `ls -la "D:/GenericNodeConsole/web/client/src/App.vue.backup"`
Expected: 备份文件存在

- [ ] **Step 3: 提交备份**

```bash
git add web/client/src/App.vue.backup
git commit -m "chore: backup App.vue before navigation refactor"
```

---

### Task 7: 更新 App.vue 集成新导航

**Files:**
- Modify: `web/client/src/App.vue`

- [ ] **Step 1: 读取当前 App.vue**

```bash
cat "D:/GenericNodeConsole/web/client/src/App.vue"
```

- [ ] **Step 2: 替换导航部分（支持 Feature flag 回滚）**

保留 `<template>` 的背景、主内容、光标装饰和 NotificationToast 部分，根据 Feature flag 条件渲染导航栏：

```vue
<template>
  <div id="app" class="min-h-screen relative overflow-hidden gnc-bg-primary">
    <!-- 背景网格纹理 -->
    <div class="gnc-grid-background"></div>

    <!-- 扫描线效果 -->
    <div class="fixed inset-0 pointer-events-none opacity-5" style="background: repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,240,255,0.1) 2px, rgba(0,240,255,0.1) 4px);"></div>

    <!-- 主内容区 -->
    <div class="relative z-10">
      <!-- 根据 Feature flag 选择导航 -->
      <NavigationBar v-if="useNewNavigation" />
      <!-- 如果需要回滚，可以从 App.vue.backup 恢复旧导航代码 -->

      <!-- 主内容 -->
      <main :class="isDashboardRoute ? 'pt-0' : 'pt-20'">
        <RouterView />
      </main>
    </div>

    <!-- 光标装饰元素（监控大屏时隐藏） -->
    <div
      v-show="!isDashboardRoute"
      class="fixed bottom-6 right-6 pointer-events-none"
    >
      <div class="flex items-center gap-2 text-[#00f0ff]/50 text-xs font-mono">
        <span class="w-2 h-2 bg-[#00f0ff] animate-[gnc-pulse_2s_ease-in-out_infinite]"></span>
        <span>SYSTEM ONLINE</span>
      </div>
    </div>

    <NotificationToast />
  </div>
</template>

<script setup>
import { computed, onMounted } from 'vue';
import { RouterView, useRoute } from 'vue-router';
import NotificationToast from './components/base/NotificationToast.vue';
import NavigationBar from './components/navigation/NavigationBar.vue';
import { useTheme } from './composables/useTheme';
import { useFeatureFlags } from './composables/useFeatureFlags';

// Initialize theme immediately
const { setTheme } = useTheme();
const savedTheme = localStorage.getItem('gnc-theme') || 'default';
setTheme(savedTheme);

// 检查是否启用新导航
const { isEnabled } = useFeatureFlags();
const useNewNavigation = isEnabled('useNewNavigation');

// 检测是否为监控大屏路由
const route = useRoute();
const isDashboardRoute = computed(() => route.path === '/dashboard');

// 开发模式：在控制台显示当前导航模式
if (import.meta.env.DEV) {
  console.log(`Navigation mode: ${useNewNavigation ? 'NEW (grouped)' : 'OLD (flat)'}`);
  console.log('Toggle with: localStorage.setItem("gnc-feature-flags", JSON.stringify({useNewNavigation: true/false}))');
}
</script>
```

- [ ] **Step 3: 删除旧的导航样式**

在 `<style scoped>` 中删除 `.nav-link` 和 `.nav-link-indicator` 相关样式。

- [ ] **Step 4: 验证修改**

Run: `grep -n "NavigationBar" "D:/GenericNodeConsole/web/client/src/App.vue"`
Expected: 能找到 NavigationBar 导入和使用

- [ ] **Step 5: 提交**

```bash
git add web/client/src/App.vue
git commit -m "refactor: integrate new NavigationBar into App.vue"
```

---

### Task 8: 安装 @vueuse/core 依赖

**Files:**
- Modify: `web/client/package.json`

- [ ] **Step 1: 检查 @vueuse/core 是否已安装**

Run: `cd "D:/GenericNodeConsole/web/client" && npm list @vueuse/core`
Expected: 检查是否已安装

- [ ] **Step 2: 如果未安装，安装依赖**

```bash
cd "D:/GenericNodeConsole/web/client"
npm install @vueuse/core
```

Expected: 安装成功，无错误

- [ ] **Step 3: 提交 package-lock.json**

```bash
git add package.json package-lock.json
git commit -m "chore: install @vueuse/core dependency"
```

---

## 阶段 3：测试和验证

### Task 9: 功能测试

**Files:**
- Test: 手动浏览器测试

- [ ] **Step 1: 启动开发服务器**

```bash
cd "D:/GenericNodeConsole/web/client"
npm run dev
```

Expected: 服务器启动，无编译错误

- [ ] **Step 2: 测试桌面端悬停触发**

1. 打开浏览器到 `http://localhost:5173`
2. 将鼠标悬停在 "CONFIG" 上
3. 验证：下拉菜单在 150ms 后显示

- [ ] **Step 3: 测试移动端点击触发**

1. 打开开发者工具，切换到移动设备模式
2. 点击 "CONFIG"
3. 验证：下拉菜单显示
4. 再次点击 "CONFIG"
5. 验证：下拉菜单关闭

- [ ] **Step 4: 测试路由导航**

1. 点击下拉菜单中的 "Workspaces"
2. 验证：导航到 `/workspaces`
3. 验证：CONFIG 菜单保持高亮

- [ ] **Step 5: 测试键盘导航**

1. 按 Tab 键聚焦到第一个菜单项
2. 按 Enter 或 Space
3. 验证：下拉菜单打开
4. 按 Tab 在子菜单间导航
5. 按 Esc 关闭菜单

- [ ] **Step 6: 测试外部点击关闭**

1. 打开 "CONFIG" 下拉菜单
2. 点击页面其他区域
3. 验证：下拉菜单关闭

---

### Task 10: 响应式测试

**Files:**
- Test: 手动浏览器测试

- [ ] **Step 1: 测试桌面视图 (≥1024px)**

1. 设置浏览器宽度为 1200px
2. 验证：所有5个主菜单项完整显示
3. 验证：下拉菜单宽度 200px

- [ ] **Step 2: 测试平板视图 (768-1023px)**

1. 设置浏览器宽度为 900px
2. 验证：字体缩小到 0.75rem
3. 验证：间距缩减
4. 验证：Logo 副标题隐藏

- [ ] **Step 3: 测试移动视图 (<768px)**

1. 设置浏览器宽度为 600px
2. 验证：菜单项响应式布局
3. 注意：汉堡菜单在 v2 实现

---

### Task 11: 可访问性测试

**Files:**
- Test: 可访问性检查

- [ ] **Step 1: 验证 ARIA 属性**

使用浏览器开发者工具：
1. 打开 Elements 面板
2. 检查 NavItem 是否有 `aria-haspopup` 和 `aria-expanded`
3. 检查 DropdownMenu 是否有 `role="menu"`
4. 检查 DropdownItem 是否有 `role="menuitem"`

- [ ] **Step 2: 验证键盘导航**

1. 使用 Tab 键遍历所有菜单
2. 验证：焦点可见
3. 验证：焦点陷阱工作正常

- [ ] **Step 3: 验证触摸目标尺寸**

1. 使用开发者工具检查 DropdownItem
2. 验证：min-height 为 44px

- [ ] **Step 4: 屏幕阅读器测试（可选）**

1. 启用 NVDA 或 VoiceOver
2. 验证：菜单结构清晰可读

---

## 阶段 4：发布准备

### Task 12: 代码清理和优化

**Files:**
- Modify: 所有创建的文件

- [ ] **Step 1: 检查未使用的导入**

Run: `cd "D:/GenericNodeConsole/web/client" && npm run lint`
Expected: 无 linting 错误

- [ ] **Step 2: 检查控制台错误**

打开浏览器，验证无 JavaScript 错误

- [ ] **Step 3: 性能检查**

1. 打开开发者工具 Performance 面板
2. 录制打开/关闭下拉菜单
3. 验证：无明显性能问题

---

### Task 13: 文档更新

**Files:**
- Create/Update: README 或相关文档

- [ ] **Step 1: 更新组件文档**

在 `web/client/src/components/navigation/` 目录下创建 `README.md`：

```markdown
# Navigation Components

分组导航组件，将12个菜单项组织为5个功能分组。

## 组件

- **NavigationBar**: 主导航容器
- **NavItem**: 单个导航项（含下拉逻辑）
- **DropdownMenu**: 下拉菜单容器（含焦点陷阱）
- **DropdownItem**: 下拉菜单项

## 使用

```vue
<NavigationBar />
```

## 分组结构

| 分组 | 图标 | 子功能 |
|------|------|--------|
| 监控 | 📊 | Dashboard |
| 配置 | ⚙️ | Config, Workspaces, Notifications, Prompts, Extensions |
| 数据 | 📈 | Token Stats, Dialogue Stats, Budget Manager |
| 工具 | 🛠️ | Terminal |
| 设计 | 🎨 | Components, Business |
```

- [ ] **Step 2: 提交文档**

```bash
git add web/client/src/components/navigation/README.md
git commit -m "docs: add navigation components documentation"
```

---

### Task 14: 最终提交

**Files:**
- Git commit

- [ ] **Step 1: 查看所有更改**

```bash
cd "D:/GenericNodeConsole"
git status
```

- [ ] **Step 2: 确保所有更改已提交**

如果有未提交的更改，提交它们：

```bash
git add .
git commit -m "feat: complete navigation grouping implementation"
```

- [ ] **Step 3: 查看提交历史**

```bash
git log --oneline -10
```

验证所有任务步骤都已提交

---

## 回滚计划

如果需要回滚到旧导航：

```bash
# 1. 恢复 App.vue
cp web/client/src/App.vue.backup web/client/src/App.vue

# 2. 删除新组件
rm -rf web/client/src/components/navigation
rm web/client/src/composables/useNavigation.js

# 3. 恢复提交
git revert <commit-hash-range>

# 4. 或者使用 feature flag（需要先实现）
localStorage.setItem('gnc-use-new-nav', 'false')
```

---

## 完成检查表

- [ ] 所有12个路由都能正常访问
- [ ] 5个主分组正确显示
- [ ] 下拉菜单正确显示子功能
- [ ] 桌面端悬停触发（150ms 防抖）
- [ ] 移动端点击触发
- [ ] 键盘导航完整支持
- [ ] 路由激活状态正确高亮
- [ ] 响应式布局正常
- [ ] 无控制台错误
- [ ] 可访问性属性正确
- [ ] 性能无明显下降
- [ ] 文档已更新

---

## 引用技能

- **@superpowers:test-driven-development** - TDD 方法
- **@superpowers:verification-before-completion** - 完成前验证
- **@vueuse/core** - onClickOutside 工具
