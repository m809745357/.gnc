<template>
  <div id="app" class="min-h-screen bg-gray-50 dark:bg-gray-900">
    <NotificationToast />
    <nav class="flex gap-4 p-4 bg-gnc-card border-b border-gray-700">
      <RouterLink to="/" class="text-gray-300 hover:text-white">配置管理</RouterLink>
      <RouterLink to="/workspaces" class="text-gray-300 hover:text-white">工作区</RouterLink>
      <RouterLink to="/notifications" class="text-gray-300 hover:text-white">通知设置</RouterLink>
    </nav>
    <main class="p-4">
      <RouterView />
    </main>
  </div>
</template>

<script setup>
import { RouterLink, RouterView } from 'vue-router';
import NotificationToast from './components/NotificationToast.vue';
</script>