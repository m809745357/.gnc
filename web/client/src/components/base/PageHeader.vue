<template>
  <header class="page-header" :class="`page-header--${variant}`">
    <div class="max-w-7xl mx-auto px-6">
      <div class="page-header__content">
        <!-- 左侧：标题区域 -->
        <div class="page-header__left">
          <div v-if="icon" class="page-header__icon-wrapper">
            <div class="page-header__icon-glow"></div>
            <div class="page-header__icon-box">
              <span class="page-header__icon">{{ icon }}</span>
            </div>
          </div>
          <div class="page-header__titles">
            <h1 class="page-header__title">{{ title }}</h1>
            <div v-if="subtitle" class="page-header__subtitle">
              <span class="page-header__dot"></span>
              <span class="page-header__subtitle-text">{{ subtitle }}</span>
            </div>
          </div>
        </div>

        <!-- 右侧：操作按钮 -->
        <div v-if="$slots.actions" class="page-header__actions">
          <slot name="actions"></slot>
        </div>
      </div>
    </div>
  </header>
</template>

<script setup>
defineProps({
  title: {
    type: String,
    required: true
  },
  subtitle: {
    type: String,
    default: ''
  },
  icon: {
    type: String,
    default: ''
  },
  variant: {
    type: String,
    default: 'default',
    validator: (value) => ['default', 'compact', 'centered'].includes(value)
  }
})
</script>

<style scoped>
.page-header {
  position: relative;
  z-index: 10;
  margin-bottom: var(--gnc-spacing-4);
  padding: var(--gnc-spacing-4) 0;
}

.page-header__content {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--gnc-spacing-6);
}

.page-header__left {
  display: flex;
  align-items: center;
  gap: var(--gnc-spacing-4);
  flex: 1;
}

.page-header__icon-wrapper {
  position: relative;
  width: 3rem;
  height: 3rem;
  flex-shrink: 0;
}

.page-header__icon-glow {
  position: absolute;
  inset: -0.5rem;
  background: var(--gnc-primary-dim);
  border-radius: var(--gnc-radius-lg);
  filter: blur(0.75rem);
  opacity: 0.4;
}

.page-header__icon-box {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--gnc-bg-elevated);
  border: 1px solid var(--gnc-primary-border);
  border-radius: var(--gnc-radius-base);
}

.page-header__icon {
  font-size: 1.5rem;
  line-height: 1;
}

.page-header__titles {
  display: flex;
  flex-direction: column;
  gap: var(--gnc-spacing-1);
}

.page-header__title {
  font-family: var(--gnc-font-display);
  font-size: var(--gnc-text-3xl);
  font-weight: var(--gnc-font-bold);
  color: var(--gnc-text-primary);
  margin: 0;
  text-transform: uppercase;
  letter-spacing: var(--gnc-tracking-wide);
}

.page-header__subtitle {
  display: flex;
  align-items: center;
  gap: var(--gnc-spacing-2);
}

.page-header__dot {
  width: 0.375rem;
  height: 0.375rem;
  background: var(--gnc-primary);
  border-radius: 50%;
  animation: var(--gnc-animation-pulse) var(--gnc-duration-slow) ease-in-out infinite;
}

.page-header__subtitle-text {
  font-size: var(--gnc-text-xs);
  color: var(--gnc-primary-dim);
  font-family: var(--gnc-font-mono);
  text-transform: uppercase;
  letter-spacing: var(--gnc-tracking-wider);
}

.page-header__actions {
  display: flex;
  align-items: center;
  gap: var(--gnc-spacing-3);
  flex-shrink: 0;
}

/* Variant: compact */
.page-header--compact {
  padding: var(--gnc-spacing-6) 0;
  margin-bottom: var(--gnc-spacing-6);
}

.page-header--compact .page-header__title {
  font-size: var(--gnc-text-2xl);
}

.page-header--compact .page-header__icon-wrapper {
  width: 2.5rem;
  height: 2.5rem;
}

.page-header--compact .page-header__icon {
  font-size: 1.25rem;
}

/* Variant: centered */
.page-header--centered .page-header__content {
  justify-content: center;
  text-align: center;
}

.page-header--centered .page-header__left {
  justify-content: center;
}

.page-header--centered .page-header__titles {
  align-items: center;
}

/* Responsive */
@media (max-width: 640px) {
  .page-header__content {
    flex-direction: column;
    align-items: flex-start;
  }

  .page-header__actions {
    width: 100%;
    justify-content: flex-start;
  }
}
</style>
