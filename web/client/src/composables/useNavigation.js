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
