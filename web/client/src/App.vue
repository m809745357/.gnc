<template>
  <div id="app" class="min-h-screen relative overflow-hidden gnc-bg-primary">
    <!-- 背景网格纹理 -->
    <div class="gnc-grid-background"></div>

    <!-- 扫描线效果 -->
    <div class="fixed inset-0 pointer-events-none opacity-5" style="background: repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,240,255,0.1) 2px, rgba(0,240,255,0.1) 4px);"></div>

    <!-- 主内容区 -->
    <div class="relative z-10">
      <!-- 导航栏（监控大屏时隐藏） -->
      <nav
        v-show="!isDashboardRoute"
        class="fixed top-0 left-0 right-0 z-50 gnc-bg-elevated border-b border-[#00f0ff]/30 backdrop-blur-md"
      >
        <div class="max-w-7xl mx-auto px-6 py-4">
          <div class="flex items-center justify-between">
            <!-- Logo -->
            <div class="flex items-center gap-3">
              <div class="relative w-10 h-10 flex items-center justify-center">
                <div class="absolute inset-0 border border-[#00f0ff] rounded animate-[gnc-pulse_2s_ease-in-out_infinite] opacity-50"></div>
                <div class="absolute inset-1 border border-[#00f0ff]/50 rounded"></div>
                <span class="text-[#00f0ff] font-mono text-sm font-bold">GNC</span>
              </div>
              <span class="text-gray-300 text-sm font-mono tracking-widest">GENERIC NODE CONSOLE</span>
            </div>

            <!-- 导航链接 -->
            <div class="flex items-center gap-1">
              <a
                href="/dashboard"
                @click.prevent="goToDashboard"
                class="nav-link"
              >
                <span class="relative z-10">DASHBOARD</span>
                <div class="nav-link-indicator"></div>
              </a>
              <RouterLink
                to="/config"
                class="nav-link"
              >
                <span class="relative z-10">CONFIG</span>
                <div class="nav-link-indicator"></div>
              </RouterLink>
              <RouterLink
                to="/workspaces"
                class="nav-link"
              >
                <span class="relative z-10">WORKSPACES</span>
                <div class="nav-link-indicator"></div>
              </RouterLink>
              <RouterLink
                to="/stats"
                class="nav-link"
              >
                <span class="relative z-10">TOKEN</span>
                <div class="nav-link-indicator"></div>
              </RouterLink>
              <RouterLink
                to="/dialogue"
                class="nav-link"
              >
                <span class="relative z-10">DIALOGUE</span>
                <div class="nav-link-indicator"></div>
              </RouterLink>
              <RouterLink
                to="/budgets"
                class="nav-link"
              >
                <span class="relative z-10">BUDGETS</span>
                <div class="nav-link-indicator"></div>
              </RouterLink>
              <RouterLink
                to="/terminal"
                class="nav-link"
              >
                <span class="relative z-10">TERMINAL</span>
                <div class="nav-link-indicator"></div>
              </RouterLink>
              <RouterLink
                to="/notifications"
                class="nav-link"
              >
                <span class="relative z-10">NOTIFICATIONS</span>
                <div class="nav-link-indicator"></div>
              </RouterLink>
              <RouterLink
                to="/prompts"
                class="nav-link"
              >
                <span class="relative z-10">PROMPTS</span>
                <div class="nav-link-indicator"></div>
              </RouterLink>
            </div>
          </div>
        </div>
      </nav>

      <!-- 主内容 -->
      <main :class="isDashboardRoute ? 'pt-0' : 'pt-20'">
        <RouterView />
      </main>
    </div>

    <!-- 光标装饰元素（监控大屏时隐藏） -->
    <div
      v-show="!isDashboardRoute"
      class="fixed bottom-6 right-6 pointer-events-none"
    >
      <div class="flex items-center gap-2 text-[#00f0ff]/50 text-xs font-mono">
        <span class="w-2 h-2 bg-[#00f0ff] animate-[gnc-pulse_2s_ease-in-out_infinite]"></span>
        <span>SYSTEM ONLINE</span>
      </div>
    </div>

    <NotificationToast />
  </div>
</template>

<script setup>
import { computed, onMounted } from 'vue';
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router';
import NotificationToast from './components/base/NotificationToast.vue';
import { useTheme } from './composables/useTheme';

// Initialize theme immediately
const { setTheme } = useTheme();
const savedTheme = localStorage.getItem('gnc-theme') || 'default';
setTheme(savedTheme);

// 检测是否为监控大屏路由
const route = useRoute();
const router = useRouter();
const isDashboardRoute = computed(() => route.path === '/dashboard');

// 进入全屏并导航到 dashboard
const goToDashboard = async () => {
  try {
    // 请求全屏
    if (document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen();
    } else if (document.documentElement.webkitRequestFullscreen) {
      // Safari
      await document.documentElement.webkitRequestFullscreen();
    } else if (document.documentElement.msRequestFullscreen) {
      // IE11
      await document.documentElement.msRequestFullscreen();
    }
  } catch (error) {
    console.log('Fullscreen request failed or was denied:', error);
  }

  // 导航到 dashboard
  router.push('/dashboard');
};
</script>

<style scoped>
/* 导航链接样式 */
.nav-link {
  position: relative;
  padding: 0.5rem 1rem;
  font-size: 0.875rem;
  font-family: var(--gnc-font-mono);
  color: var(--gnc-text-muted);
  text-transform: uppercase;
  letter-spacing: var(--gnc-tracking-wide);
  transition: color var(--gnc-duration-base) var(--gnc-ease-default);
}

.nav-link:hover,
.nav-link.router-link-active {
  color: var(--gnc-primary);
}

.nav-link-indicator {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 1px;
  background-color: var(--gnc-primary);
  transform: scaleX(0);
  transition: transform var(--gnc-duration-base) var(--gnc-ease-default);
}

.nav-link:hover .nav-link-indicator,
.nav-link.router-link-active .nav-link-indicator {
  transform: scaleX(1);
}
</style>
