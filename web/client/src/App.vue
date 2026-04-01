<template>
  <div id="app" class="min-h-screen relative overflow-hidden">
    <!-- 背景网格纹理 -->
    <div class="fixed inset-0 pointer-events-none bg-[#0a0e27]">
      <div class="absolute inset-0 opacity-10" style="background-image: linear-gradient(rgba(0,240,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(0,240,255,0.1) 1px, transparent 1px); background-size: 50px 50px;"></div>
      <div class="absolute inset-0 bg-gradient-to-b from-[#0a0e27] via-transparent to-[#0a0e27]"></div>
    </div>

    <!-- 扫描线效果 -->
    <div class="fixed inset-0 pointer-events-none opacity-5" style="background: repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,0,0,0.1) 2px, rgba(0,0,0,0.1) 4px);"></div>

    <!-- 主内容区 -->
    <div class="relative z-10">
      <!-- 导航栏 -->
      <nav class="fixed top-0 left-0 right-0 z-50 border-b border-[#00f0ff]/30 bg-[#0a0e27]/90 backdrop-blur-md">
        <div class="max-w-7xl mx-auto px-6 py-4">
          <div class="flex items-center justify-between">
            <!-- Logo -->
            <div class="flex items-center gap-3">
              <div class="relative w-10 h-10 flex items-center justify-center">
                <div class="absolute inset-0 border border-[#00f0ff] rounded animate-pulse opacity-50"></div>
                <div class="absolute inset-1 border border-[#00f0ff]/50 rounded"></div>
                <span class="text-[#00f0ff] font-mono text-sm font-bold">GNC</span>
              </div>
              <span class="text-gray-300 text-sm font-mono tracking-widest">GIT NATIVE COMMANDER</span>
            </div>

            <!-- 导航链接 -->
            <div class="flex items-center gap-1">
              <RouterLink
                to="/"
                class="relative px-4 py-2 text-sm font-mono text-gray-400 hover:text-[#00f0ff] transition-all duration-300 group"
              >
                <span class="relative z-10">配置管理</span>
                <div class="absolute bottom-0 left-0 right-0 h-[1px] bg-[#00f0ff] transform scale-x-0 group-hover:scale-x-100 transition-transform duration-300"></div>
              </RouterLink>
              <RouterLink
                to="/workspaces"
                class="relative px-4 py-2 text-sm font-mono text-gray-400 hover:text-[#00f0ff] transition-all duration-300 group"
              >
                <span class="relative z-10">工作区</span>
                <div class="absolute bottom-0 left-0 right-0 h-[1px] bg-[#00f0ff] transform scale-x-0 group-hover:scale-x-100 transition-transform duration-300"></div>
              </RouterLink>
              <RouterLink
                to="/notifications"
                class="relative px-4 py-2 text-sm font-mono text-gray-400 hover:text-[#00f0ff] transition-all duration-300 group"
              >
                <span class="relative z-10">通知设置</span>
                <div class="absolute bottom-0 left-0 right-0 h-[1px] bg-[#00f0ff] transform scale-x-0 group-hover:scale-x-100 transition-transform duration-300"></div>
              </RouterLink>
            </div>
          </div>
        </div>
      </nav>

      <!-- 主内容 -->
      <main class="pt-20">
        <RouterView />
      </main>
    </div>

    <!-- 光标装饰元素 -->
    <div class="fixed bottom-6 right-6 pointer-events-none">
      <div class="flex items-center gap-2 text-[#00f0ff]/50 text-xs font-mono">
        <span class="w-2 h-2 bg-[#00f0ff] animate-pulse"></span>
        <span>SYSTEM ONLINE</span>
      </div>
    </div>

    <NotificationToast />
  </div>
</template>

<script setup>
import { RouterLink, RouterView } from 'vue-router';
import NotificationToast from './components/NotificationToast.vue';
</script>