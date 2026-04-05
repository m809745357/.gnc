<template>
  <div class="delete-warning">
    <p class="warning-text">⚠ This action cannot be undone.</p>
    <p class="warning-desc">All budget settings and usage history will be permanently removed.</p>
  </div>
</template>

<script setup>
// 这是一个简单的删除警告组件
</script>

<style scoped>
.delete-warning {
  text-align: center;
}

.warning-text {
  font-family: 'Orbitron', -apple-system, sans-serif;
  font-size: 0.875rem;
  font-weight: 700;
  color: #ff9f1c;
  margin: 0 0 0.5rem 0;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.warning-desc {
  font-size: 0.8125rem;
  color: #9ca3af;
  margin: 0;
  font-family: 'JetBrains Mono', monospace;
}
</style>
