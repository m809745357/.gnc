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
