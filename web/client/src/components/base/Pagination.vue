<template>
  <div v-if="totalPages > 1" class="pagination">
    <button
      :class="['page-btn', { disabled: currentPage === 1 }]"
      :disabled="currentPage === 1"
      @click="handlePrev"
      :title="prevLabel"
    >
      ‹
    </button>
    <span
      v-for="page in visiblePages"
      :key="page"
      :class="['page-number', { active: page === currentPage }]"
      @click="handlePageClick(page)"
    >
      {{ page }}
    </span>
    <button
      :class="['page-btn', { disabled: currentPage === totalPages }]"
      :disabled="currentPage === totalPages"
      @click="handleNext"
      :title="nextLabel"
    >
      ›
    </button>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  currentPage: {
    type: Number,
    required: true
  },
  totalPages: {
    type: Number,
    required: true
  },
  maxVisible: {
    type: Number,
    default: 5
  },
  prevLabel: {
    type: String,
    default: 'Previous'
  },
  nextLabel: {
    type: String,
    default: 'Next'
  }
})

const emit = defineEmits(['update:currentPage', 'page-change'])

const visiblePages = computed(() => {
  const pages = []
  let start = Math.max(1, props.currentPage - Math.floor(props.maxVisible / 2))
  let end = Math.min(props.totalPages, start + props.maxVisible - 1)

  if (end - start < props.maxVisible - 1) {
    start = Math.max(1, end - props.maxVisible + 1)
  }

  for (let i = start; i <= end; i++) {
    pages.push(i)
  }
  return pages
})

const handlePrev = () => {
  if (props.currentPage > 1) {
    emit('update:currentPage', props.currentPage - 1)
    emit('page-change', props.currentPage - 1)
  }
}

const handleNext = () => {
  if (props.currentPage < props.totalPages) {
    emit('update:currentPage', props.currentPage + 1)
    emit('page-change', props.currentPage + 1)
  }
}

const handlePageClick = (page) => {
  emit('update:currentPage', page)
  emit('page-change', page)
}
</script>

<style scoped>
.pagination {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 0.5rem;
}

.page-btn {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 240, 255, 0.05);
  border: 1px solid rgba(0, 240, 255, 0.2);
  color: #e8eaed;
  cursor: pointer;
  transition: all 0.3s ease;
  font-size: 1.25rem;
  border-radius: 4px;
}

.page-btn:hover:not(.disabled) {
  background: rgba(0, 240, 255, 0.2);
  border-color: #00f0ff;
}

.page-btn.disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.page-number {
  min-width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 0.5rem;
  font-size: 0.875rem;
  cursor: pointer;
  transition: all 0.3s ease;
  border-radius: 4px;
  color: #e8eaed;
}

.page-number:hover {
  background: rgba(0, 240, 255, 0.1);
}

.page-number.active {
  background: #00f0ff;
  color: #0a0e27;
  font-weight: 700;
}
</style>
