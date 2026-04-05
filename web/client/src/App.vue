<template>
  <div id="app" class="min-h-screen relative overflow-hidden gnc-bg-primary">
    <!-- 背景网格纹理 -->
    <div class="gnc-grid-background"></div>

    <!-- 扫描线效果 -->
    <div class="fixed inset-0 pointer-events-none opacity-5" style="background: repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,240,255,0.1) 2px, rgba(0,240,255,0.1) 4px);"></div>

    <!-- 主内容区 -->
    <div class="relative z-10">
      <!-- 根据 Feature flag 选择导航 -->
      <NavigationBar v-if="useNewNavigation" />
      <!-- 如果需要回滚，可以从 App.vue.backup 恢复旧导航代码 -->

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
import { RouterView, useRoute } from 'vue-router';
import NotificationToast from './components/base/NotificationToast.vue';
import NavigationBar from './components/navigation/NavigationBar.vue';
import { useTheme } from './composables/useTheme';
import { useFeatureFlags } from './composables/useFeatureFlags';

// Initialize theme immediately
const { setTheme } = useTheme();
const savedTheme = localStorage.getItem('gnc-theme') || 'default';
setTheme(savedTheme);

// 检查是否启用新导航
const { isEnabled } = useFeatureFlags();
const useNewNavigation = isEnabled('useNewNavigation');

// 检测是否为监控大屏路由
const route = useRoute();
const isDashboardRoute = computed(() => route.path === '/dashboard');

// 开发模式：在控制台显示当前导航模式
if (import.meta.env.DEV) {
  console.log(`Navigation mode: ${useNewNavigation ? 'NEW (grouped)' : 'OLD (flat)'}`);
  console.log('Toggle with: localStorage.setItem("gnc-feature-flags", JSON.stringify({useNewNavigation: true/false}))');
}
</script>
