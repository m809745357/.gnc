import { ref, onMounted } from 'vue'

/**
 * Theme management composable
 * Provides theme switching and persistence functionality
 */
export function useTheme() {
  const currentTheme = ref('default')
  const customThemes = ref([])

  /**
   * Set the active theme
   * @param {string} themeName - Theme identifier ('default', 'light', 'purple', 'custom')
   */
  const setTheme = (themeName) => {
    // Set data-theme attribute on html element
    if (themeName === 'default') {
      document.documentElement.removeAttribute('data-theme')
    } else {
      document.documentElement.setAttribute('data-theme', themeName)
    }

    currentTheme.value = themeName

    // Save to localStorage for persistence
    try {
      localStorage.setItem('gnc-theme', themeName)
    } catch (error) {
      console.warn('Failed to save theme preference:', error)
    }
  }

  /**
   * Load saved theme from localStorage
   */
  const loadSavedTheme = () => {
    try {
      const saved = localStorage.getItem('gnc-theme')
      if (saved && ['default', 'light', 'purple'].includes(saved)) {
        setTheme(saved)
      }
    } catch (error) {
      console.warn('Failed to load theme preference:', error)
    }
  }

  /**
   * Save a custom theme configuration
   * @param {Object} themeConfig - Custom theme configuration
   */
  const saveCustomTheme = (themeConfig) => {
    try {
      const existing = customThemes.value.findIndex(t => t.id === themeConfig.id)
      if (existing >= 0) {
        customThemes.value[existing] = themeConfig
      } else {
        customThemes.value.push(themeConfig)
      }
      localStorage.setItem('gnc-custom-themes', JSON.stringify(customThemes.value))
    } catch (error) {
      console.error('Failed to save custom theme:', error)
      throw error
    }
  }

  /**
   * Load custom themes from localStorage
   */
  const loadCustomThemes = () => {
    try {
      const saved = localStorage.getItem('gnc-custom-themes')
      if (saved) {
        customThemes.value = JSON.parse(saved)
      }
    } catch (error) {
      console.warn('Failed to load custom themes:', error)
    }
  }

  // Initialize on mount
  onMounted(() => {
    loadSavedTheme()
    loadCustomThemes()
  })

  return {
    currentTheme,
    customThemes,
    setTheme,
    saveCustomTheme
  }
}
