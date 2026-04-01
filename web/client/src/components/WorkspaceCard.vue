<!-- web/client/src/components/WorkspaceCard.vue -->
<template>
  <div class="bg-gray-100 dark:bg-gray-800 rounded-lg p-4 border border-gray-200 dark:border-gray-700 hover:border-blue-500 dark:hover:border-blue-500 transition-colors">
    <div class="flex justify-between items-start mb-3">
      <div class="flex-1">
        <h3 class="text-lg font-semibold text-gray-900 dark:text-white">{{ workspace.name }}</h3>
        <p class="text-sm text-gray-600 dark:text-gray-400 mt-1 flex items-center gap-1">
          <span class="text-lg">📁</span>
          <span class="font-mono text-xs truncate max-w-64">{{ workspace.path }}</span>
        </p>
      </div>
    </div>

    <div class="flex items-center gap-2 mb-3 text-sm text-gray-500 dark:text-gray-400">
      <span class="flex items-center gap-1">
        <span>🛠</span>
        <span>{{ shellLabel }}</span>
      </span>
      <span v-if="workspace.description" class="text-gray-400">|</span>
      <span v-if="workspace.description" class="truncate max-w-48">{{ workspace.description }}</span>
    </div>

    <div v-if="workspace.updatedAt" class="text-xs text-gray-400 dark:text-gray-500 mb-3">
      更新于 {{ formatDate(workspace.updatedAt) }}
    </div>

    <div class="flex gap-2">
      <button
        @click="$emit('edit', workspace.id)"
        class="px-3 py-1.5 text-sm rounded bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-800 dark:text-white transition-colors"
      >
        编辑
      </button>
      <button
        @click="$emit('delete', workspace)"
        class="px-3 py-1.5 text-sm rounded bg-red-500 hover:bg-red-600 text-white transition-colors"
      >
        删除
      </button>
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