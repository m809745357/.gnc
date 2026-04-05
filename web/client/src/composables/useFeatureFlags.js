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
