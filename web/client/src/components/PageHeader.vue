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

      <!-- 装饰线 -->
      <div class="page-header__line"></div>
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
    validator: (value) => ['default', 'compact', 'minimal'].includes(value)
  }
});
</script>

<style scoped>
/* 基础样式 */
.page-header {
  position: relative;
  z-index: 10;
  margin-bottom: 2rem;
  padding-top: 1rem;
}

.page-header__content {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

@media (min-width: 640px) {
  .page-header__content {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
}

/* 左侧区域 */
.page-header__left {
  display: flex;
  align-items: center;
  gap: 1rem;
}

/* 图标包装器 */
.page-header__icon-wrapper {
  position: relative;
}

.page-header__icon-glow {
  position: absolute;
  inset: -0.5rem;
  background: rgba(0, 240, 255, 0.2);
  border-radius: 0.5rem;
  filter: blur(8px);
}

.page-header__icon-box {
  position: relative;
  width: 3rem;
  height: 3rem;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--gnc-bg-secondary);
  border: 1px solid rgba(0, 240, 255, 0.4);
  border-radius: 0.5rem;
}

.page-header__icon {
  font-size: 1.5rem;
  color: var(--gnc-primary);
}

/* 标题区域 */
.page-header__titles {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.page-header__title {
  font-family: var(--gnc-font-display);
  font-size: 1.875rem;
  font-weight: var(--gnc-font-bold);
  color: var(--gnc-text-primary);
  text-transform: uppercase;
  letter-spacing: var(--gnc-tracking-wider);
  line-height: var(--gnc-leading-tight);
}

.page-header__subtitle {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.page-header__dot {
  width: 0.375rem;
  height: 0.375rem;
  background: var(--gnc-primary);
  border-radius: 50%;
  animation: gnc-pulse 2s ease-in-out infinite;
}

.page-header__subtitle-text {
  font-size: 0.75rem;
  color: rgba(0, 240, 255, 0.6);
  font-family: var(--gnc-font-mono);
  letter-spacing: var(--gnc-tracking-wide);
}

/* 右侧操作区域 */
.page-header__actions {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex-wrap: wrap;
}

/* 装饰线 */
.page-header__line {
  height: 1px;
  margin-top: 1rem;
  background: linear-gradient(90deg, transparent, rgba(0, 240, 255, 0.5), transparent);
}

/* 变体样式 */
.page-header--compact {
  margin-bottom: 1rem;
  padding-top: 0;
}

.page-header--compact .page-header__title {
  font-size: 1.5rem;
}

.page-header--compact .page-header__icon-box {
  width: 2.5rem;
  height: 2.5rem;
}

.page-header--compact .page-header__icon {
  font-size: 1.25rem;
}

.page-header--minimal .page-header__line {
  display: none;
}

.page-header--minimal .page-header__subtitle {
  display: none;
}
</style>
