<template>
  <Card
    variant="rich"
    :glow="true"
    :scanline="true"
    :left-border="true"
    class="workspace-card-wrapper"
  >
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
      <Divider class="my-4" />

      <!-- 按钮组 -->
      <div class="flex gap-2">
        <Button
          @click="$emit('edit', workspace.id)"
          variant="ghost"
          size="sm"
        >
          EDIT
        </Button>
        <Button
          @click="$emit('delete', workspace)"
          variant="error"
          size="sm"
        >
          DELETE
        </Button>
      </div>
  </Card>
</template>

<script setup>
import { computed } from 'vue'
import Card from '../base/Card.vue'
import Button from '../base/Button.vue'
import Divider from '../base/Divider.vue'

const props = defineProps({
  workspace: {
    type: Object,
    required: true,
    validator: (v) => v.id && v.name && v.path && v.shell
  }
})

defineEmits(['edit', 'delete'])

const shellLabels = {
  'powershell': 'PowerShell',
  'powershell-legacy': 'PowerShell 5.1',
  'git-bash': 'Git Bash',
  'cmd': 'CMD'
}

const shellLabel = computed(() => shellLabels[props.workspace.shell] || props.workspace.shell)

function formatDate(dateString) {
  const date = new Date(dateString)
  return date.toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  })
}
</script>

<style scoped>
.workspace-card-wrapper {
  flex-direction: column;
  align-items: flex-start;
  padding: 1.5rem;
}

.workspace-card-content {
  position: relative;
  z-index: 1;
  width: 100%;
}
</style>
