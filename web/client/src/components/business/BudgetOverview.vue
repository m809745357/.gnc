<template>
  <div class="budget-overview">
    <StatCard
      icon="⚠"
      label="EXCEEDED"
      :value="exceededCount"
      variant="error"
    />
    <StatCard
      icon="⚡"
      label="WARNINGS"
      :value="warningCount"
      variant="warning"
    />
    <StatCard
      icon="✓"
      label="NORMAL"
      :value="normalCount"
      variant="success"
    />
    <StatCard
      icon="∑"
      label="TOTAL BUDGETS"
      :value="totalCount"
      variant="default"
    />
  </div>
</template>

<script setup>
import { computed } from 'vue'
import StatCard from '../base/StatCard.vue'

const props = defineProps({
  budgets: {
    type: Array,
    default: () => []
  }
})

const totalCount = computed(() => props.budgets.length)

const exceededCount = computed(() =>
  props.budgets.filter(b => b.status === 'exceeded').length
)

const warningCount = computed(() =>
  props.budgets.filter(b => b.status === 'warning').length
)

const normalCount = computed(() =>
  props.budgets.filter(b => b.status === 'normal').length
)
</script>

<style scoped>
.budget-overview {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1rem;
  margin-bottom: 2rem;
}

@media (min-width: 640px) {
  .budget-overview {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (min-width: 1024px) {
  .budget-overview {
    grid-template-columns: repeat(4, 1fr);
  }
}
</style>
