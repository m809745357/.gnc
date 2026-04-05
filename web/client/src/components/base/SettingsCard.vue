<template>
  <section class="settings-card">
    <div class="settings-header">
      <span v-if="$slots.icon || icon" class="section-icon">
        <slot name="icon">{{ icon }}</slot>
      </span>
      <h2>{{ title }}</h2>
    </div>

    <div class="settings-body">
      <slot />
    </div>
  </section>
</template>

<script setup>
defineProps({
  title: {
    type: String,
    required: true
  },
  icon: String
})
</script>

<style scoped>
.settings-card {
  position: relative;
  background: rgba(13, 21, 37, 0.8);
  backdrop-filter: blur(8px);
  border-radius: 12px;
  border: 1px solid rgba(0, 240, 255, 0.2);
  overflow: hidden;
}

.settings-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 1px;
  background: linear-gradient(90deg, rgba(0, 240, 255, 0.3), transparent, rgba(0, 240, 255, 0.3));
}

.settings-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 20px 24px;
  border-bottom: 1px solid rgba(0, 240, 255, 0.1);
}

.section-icon {
  font-size: 20px;
}

.settings-header h2 {
  color: #fff;
  font-size: 16px;
  font-weight: 600;
  font-family: 'JetBrains Mono', monospace;
  letter-spacing: 0.5px;
  text-transform: uppercase;
}

.settings-body {
  padding: 20px 24px;
}
</style>
