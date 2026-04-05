<template>
  <div class="empty-state">
    <div class="empty-icon">{{ icon }}</div>
    <h3 class="empty-title">{{ title }}</h3>
    <p v-if="description" class="empty-description">{{ description }}</p>
    <div v-if="$slots.action" class="empty-action">
      <slot name="action"></slot>
    </div>
  </div>
</template>

<script setup>
defineProps({
  icon: {
    type: String,
    default: '◈'
  },
  title: {
    type: String,
    required: true
  },
  description: {
    type: String,
    default: ''
  }
})
</script>

<style scoped>
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 5rem 2rem;
  text-align: center;
}

.empty-icon {
  position: relative;
  margin-bottom: 1.5rem;
}

.empty-icon::before {
  content: '';
  position: absolute;
  inset: -1rem;
  background: rgba(0, 240, 255, 0.1);
  border-radius: 50%;
  filter: blur(20px);
  z-index: -1;
}

.empty-icon::after {
  content: '';
  position: absolute;
  inset: -1.5rem;
  background: rgba(0, 240, 255, 0.05);
  border-radius: 50%;
  filter: blur(30px);
  z-index: -2;
}

.empty-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 6rem;
  height: 6rem;
  font-size: 3rem;
  background: rgba(13, 21, 37, 0.8);
  border: 2px dashed rgba(0, 240, 255, 0.3);
  border-radius: 50%;
  color: #00f0ff;
}

.empty-title {
  font-family: 'Orbitron', -apple-system, sans-serif;
  font-size: 1.25rem;
  font-weight: 700;
  color: #ffffff;
  margin-bottom: 0.5rem;
}

.empty-description {
  font-size: 0.875rem;
  color: #6b7280;
  font-family: 'JetBrains Mono', monospace;
  margin-bottom: 1.5rem;
  max-width: 400px;
}

.empty-action {
  margin-top: 1rem;
}
</style>
