<template>
  <div class="group relative bg-[#0d1525]/80 backdrop-blur-sm rounded-lg border border-[#00f0ff]/20 hover:border-[#00f0ff]/60 transition-all duration-300 overflow-hidden">
    <!-- 光效背景 -->
    <div class="absolute inset-0 bg-gradient-to-br from-[#00f0ff]/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
    <!-- 扫描线 -->
    <div class="absolute inset-0 opacity-5 pointer-events-none" style="background: repeating-linear-gradient(0deg, transparent, transparent 1px, rgba(0,240,255,0.1) 1px, rgba(0,240,255,0.1) 2px); background-size: 100% 4px;"></div>

    <!-- 左边框装饰 -->
    <div class="absolute left-0 top-0 bottom-0 w-[1px] bg-gradient-to-b from-transparent via-[#00f0ff]/40 to-transparent"></div>

    <div class="relative p-6">
      <!-- 工作区信息 -->
      <div class="flex justify-between items-start mb-4">
        <div class="flex-1">
          <h3 class="text-xl font-semibold font-mono text-white tracking-wide mb-3">{{ workspace.name }}</h3>
          <div class="space-y-2">
            <div class="flex items-center gap-2 text-sm">
              <span class="text-[#00f0ff]/60 font-mono">&gt;</span>
              <span class="text-lg">📁</span>
              <span class="font-mono text-xs text-gray-400 truncate max-w-64">{{ workspace.path }}</span>
            </div>
            <div v-if="workspace.shell" class="flex items-center gap-2 text-sm">
              <span class="text-[#00f0ff]/60 font-mono">&gt;</span>
              <span class="text-lg">🛠</span>
              <span class="font-mono text-xs text-gray-400">{{ shellLabel }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 描述 -->
      <div v-if="workspace.description" class="mb-4 text-sm text-gray-500">
        {{ workspace.description }}
      </div>

      <!-- 更新时间 -->
      <div v-if="workspace.updatedAt" class="mb-4 flex items-center gap-2 text-xs text-gray-500 font-mono">
        <span class="text-[#00f0ff]/60">&gt;</span>
        <span>UPDATED: {{ formatDate(workspace.updatedAt) }}</span>
      </div>

      <!-- 分隔线 -->
      <div class="my-4 h-px bg-gradient-to-r from-[#00f0ff]/30 via-transparent to-transparent"></div>

      <!-- 按钮组 -->
      <div class="flex gap-2">
        <button
          @click="$emit('edit', workspace.id)"
          class="relative px-4 py-2 text-sm font-mono rounded bg-white/5 text-gray-300 border border-gray-600/30 hover:bg-white/10 hover:border-gray-400/50 transition-all duration-300"
        >
          EDIT
        </button>
        <button
          @click="$emit('delete', workspace)"
          class="relative px-4 py-2 text-sm font-mono rounded bg-red-500/10 text-red-400 border border-red-500/30 hover:bg-red-500/20 hover:border-red-500/60 hover:shadow-[0_0_20px_rgba(239,68,68,0.2)] transition-all duration-300"
        >
          DELETE
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  workspace: {
    type: Object,
    required: true,
    validator: (v) => v.id && v.name && v.path && v.shell
  }
});

defineEmits(['edit', 'delete']);

const shellLabels = {
  'powershell': 'PowerShell',
  'powershell-legacy': 'PowerShell 5.1',
  'git-bash': 'Git Bash',
  'cmd': 'CMD'
};

const shellLabel = computed(() => shellLabels[props.workspace.shell] || props.workspace.shell);

function formatDate(dateString) {
  const date = new Date(dateString);
  return date.toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}
</script>