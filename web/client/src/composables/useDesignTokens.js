import { computed } from 'vue'

/**
 * Design Tokens composable
 * Provides access to design system tokens (colors, typography, spacing, etc.)
 */
export function useDesignTokens() {
  /**
   * Get the computed value of a CSS variable
   * @param {string} tokenName - CSS variable name (e.g., '--gnc-primary')
   * @returns {string} The computed value
   */
  const getTokenValue = (tokenName) => {
    const value = getComputedStyle(document.documentElement)
      .getPropertyValue(tokenName)
      .trim()
    return value
  }

  /**
   * Token definitions organized by category
   * These serve as documentation and can be used for display
   */
  const tokenDefinitions = {
    colors: {
      primary: {
        name: 'Primary',
        variable: '--gnc-primary',
        description: 'Main accent color for buttons, links, and emphasis'
      },
      'primary-dim': {
        name: 'Primary Dim',
        variable: '--gnc-primary-dim',
        description: 'Primary color at 10% opacity for backgrounds'
      },
      'primary-border': {
        name: 'Primary Border',
        variable: '--gnc-primary-border',
        description: 'Primary color at 30% opacity for borders'
      },
      success: {
        name: 'Success',
        variable: '--gnc-success',
        description: 'Success state color'
      },
      warning: {
        name: 'Warning',
        variable: '--gnc-warning',
        description: 'Warning state color'
      },
      error: {
        name: 'Error',
        variable: '--gnc-error',
        description: 'Error state color'
      },
      info: {
        name: 'Info',
        variable: '--gnc-info',
        description: 'Info state color'
      }
    },
    backgrounds: {
      'bg-primary': {
        name: 'Background Primary',
        variable: '--gnc-bg-primary',
        description: 'Main page background'
      },
      'bg-secondary': {
        name: 'Background Secondary',
        variable: '--gnc-bg-secondary',
        description: 'Card and container backgrounds'
      },
      'bg-tertiary': {
        name: 'Background Tertiary',
        variable: '--gnc-bg-tertiary',
        description: 'Nested container backgrounds'
      },
      'bg-elevated': {
        name: 'Background Elevated',
        variable: '--gnc-bg-elevated',
        description: 'Modal and dropdown backgrounds with blur'
      }
    },
    text: {
      'text-primary': {
        name: 'Text Primary',
        variable: '--gnc-text-primary',
        description: 'Main text color for headings and content'
      },
      'text-secondary': {
        name: 'Text Secondary',
        variable: '--gnc-text-secondary',
        description: 'Secondary text for descriptions'
      },
      'text-muted': {
        name: 'Text Muted',
        variable: '--gnc-text-muted',
        description: 'Muted text for placeholders and disabled states'
      }
    },
    borders: {
      'border-default': {
        name: 'Border Default',
        variable: '--gnc-border-default',
        description: 'Default border color for inputs and cards'
      },
      'border-strong': {
        name: 'Border Strong',
        variable: '--gnc-border-strong',
        description: 'Stronger border for hover and focus states'
      }
    }
  }

  /**
   * Get all tokens with their current computed values
   * @returns {Object} Tokens organized by category with computed values
   */
  const tokens = computed(() => {
    const result = {}

    for (const [category, tokens] of Object.entries(tokenDefinitions)) {
      result[category] = {}
      for (const [key, definition] of Object.entries(tokens)) {
        result[category][key] = {
          ...definition,
          value: getTokenValue(definition.variable)
        }
      }
    }

    return result
  })

  /**
   * Get tokens as a flat array for table display
   * @returns {Array} Flat array of all tokens
   */
  const tokensArray = computed(() => {
    const flat = []
    for (const [category, tokens] of Object.entries(tokens.value)) {
      for (const [key, token] of Object.entries(tokens)) {
        flat.push({
          category,
          key,
          ...token
        })
      }
    }
    return flat
  })

  /**
   * Get tokens grouped by category for grid display
   * @returns {Object} Tokens grouped by category
   */
  const tokensByCategory = computed(() => {
    return tokens.value
  })

  return {
    tokens,
    tokensArray,
    tokensByCategory,
    getTokenValue
  }
}
