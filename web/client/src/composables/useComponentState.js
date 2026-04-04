import { ref, watch } from 'vue'

/**
 * Component State composable for Playground
 * Manages component props and generates Vue template code
 */
export function useComponentState(componentName, initialProps = {}) {
  const props = ref({ ...initialProps })
  const code = ref('')

  /**
   * Format a prop value for Vue template
   * @param {string} key - Prop name
   * @param {any} value - Prop value
   * @returns {string} Formatted prop string
   */
  const formatProp = (key, value) => {
    if (value === undefined || value === null || value === '') {
      return ''
    }

    if (typeof value === 'boolean') {
      return value ? key : ''
    }

    if (typeof value === 'string') {
      return `${key}="${value}"`
    }

    if (typeof value === 'number') {
      return `:${key}="${value}"`
    }

    if (Array.isArray(value) || typeof value === 'object') {
      return `:${key}='${JSON.stringify(value)}'`
    }

    return `${key}="${value}"`
  }

  /**
   * Generate Vue template code from current props
   */
  const generateCode = () => {
    const propsEntries = Object.entries(props.value)

    const propsString = propsEntries
      .map(([key, value]) => formatProp(key, value))
      .filter(Boolean)
      .join(' ')

    if (propsString) {
      code.value = `<${componentName} ${propsString} />`
    } else {
      code.value = `<${componentName} />`
    }
  }

  /**
   * Update a single prop and regenerate code
   * @param {string} key - Prop name
   * @param {any} value - New value
   */
  const updateProp = (key, value) => {
    props.value[key] = value
    generateCode()
  }

  /**
   * Update multiple props at once
   * @param {Object} newProps - Object with props to update
   */
  const updateProps = (newProps) => {
    props.value = { ...props.value, ...newProps }
    generateCode()
  }

  /**
   * Reset props to initial values
   */
  const resetProps = () => {
    props.value = { ...initialProps }
    generateCode()
  }

  // Watch for prop changes and regenerate code
  watch(props, () => {
    generateCode()
  }, { deep: true })

  // Generate initial code
  generateCode()

  return {
    props,
    code,
    updateProp,
    updateProps,
    resetProps
  }
}
