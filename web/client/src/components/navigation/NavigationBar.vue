<template>
  <nav
    v-show="!isDashboardRoute"
    class="navigation-bar"
  >
    <div class="nav-container">
      <!-- Logo -->
      <div class="nav-logo">
        <!-- Dashboard 可点击进入全屏 -->
        <a
          href="/dashboard"
          @click.prevent="goToDashboard"
          class="logo-link"
        >
          <div class="logo-icon">
            <div class="logo-pulse"></div>
            <div class="logo-inner"></div>
            <span class="logo-text">GNC</span>
          </div>
        </a>
        <span class="logo-subtitle">GENERIC NODE CONSOLE</span>
      </div>

      <!-- 导航菜单 -->
      <div class="nav-menu">
        <NavItem
          v-for="group in navigationGroups"
          :key="group.id"
          :group="group"
        />
      </div>
    </div>
  </nav>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useNavigation } from '@/composables/useNavigation'
import NavItem from './NavItem.vue'

const route = useRoute()
const router = useRouter()
const { navigationGroups } = useNavigation()

// 检测是否为监控大屏路由
const isDashboardRoute = computed(() => route.path === '/dashboard')

// 进入全屏并导航到 dashboard
const goToDashboard = async () => {
  try {
    // 请求全屏
    if (document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen()
    } else if (document.documentElement.webkitRequestFullscreen) {
      // Safari
      await document.documentElement.webkitRequestFullscreen()
    } else if (document.documentElement.msRequestFullscreen) {
      // IE11
      await document.documentElement.msRequestFullscreen()
    }
  } catch (error) {
    console.log('Fullscreen request failed or was denied:', error)
  }

  // 导航到 dashboard
  router.push('/dashboard')
}
</script>

<style scoped>
.navigation-bar {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 50;
  background: var(--gnc-bg-elevated);
  border-bottom: 1px solid rgba(0, 240, 255, 0.3);
  backdrop-filter: blur(12px);
}

.nav-container {
  max-width: 80rem; /* Tailwind max-w-7xl */
  margin: 0 auto;
  padding: 1rem 1.5rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

/* Logo 样式 */
.nav-logo {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.logo-link {
  text-decoration: none;
  display: block;
}

.logo-icon {
  position: relative;
  width: 2.5rem;
  height: 2.5rem;
  display: flex;
  align-items: center;
  justify-content: center;
}

.logo-pulse {
  position: absolute;
  inset: 0;
  border: 1px solid var(--gnc-primary);
  border-radius: 4px;
  animation: gnc-pulse 2s ease-in-out infinite;
  opacity: 0.5;
}

.logo-inner {
  position: absolute;
  inset: 0.25rem;
  border: 1px solid var(--gnc-primary);
  border-radius: 3px;
  opacity: 0.5;
}

.logo-text {
  position: relative;
  z-index: 1;
  color: var(--gnc-primary);
  font-family: var(--gnc-font-mono);
  font-size: 0.875rem;
  font-weight: bold;
}

.logo-subtitle {
  color: var(--gnc-text-muted);
  font-size: 0.875rem;
  font-family: var(--gnc-font-mono);
  letter-spacing: 0.1em;
}

/* 导航菜单 */
.nav-menu {
  display: flex;
  align-items: center;
  gap: 0.25rem;
}

/* 响应式 */
@media (max-width: 1023px) {
  .nav-container {
    padding: 1rem;
  }

  .logo-subtitle {
    display: none;
  }
}
</style>
