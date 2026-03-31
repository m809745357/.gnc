<!-- web/client/src/components/WorkspaceSelector.vue -->
<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition ease-out duration-200"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition ease-in duration-150"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div v-if="visible" class="fixed inset-0 z-50 flex items-center justify-center">
        <div class="absolute inset-0 bg-black/60" @click="handleCancel"></div>

        <Transition
          enter-active-class="transition ease-out duration-200"
          enter-from-class="opacity-0 scale-95"
          enter-to-class="opacity-100 scale-100"
          leave-active-class="transition ease-in duration-150"
          leave-from-class="opacity-100 scale-100"
          leave-to-class="opacity-0 scale-95"
        >
          <div v-if="visible" class="relative bg-white dark:bg-gray-800 rounded-lg p-6 max-w-2xl w-full mx-4 shadow-2xl">
            <h3 class="text-xl font-semibold mb-4 text-gray-900 dark:text-white">选择工作区</h3>

            <!-- 空列表状态 -->
            <div v-if="workspaces.length === 0" class="py-8 text-center">
              <div class="text-5xl mb-3">📋</div>
              <p class="text-gray-600 dark:text-gray-300 mb-2">暂无工作区</p>
              <p class="text-sm text-gray-500 dark:text-gray-400 mb-6">
                请先创建工作区，然后返回此处使用"在终端中打开"功能
              </p>
              <button
                @click="goToWorkspaceManagement"
                class="px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg transition-colors"
              >
                去管理工作区
              </button>
            </div>

            <!-- 工作区列表 -->
            <div v-else class="space-y-3 max-h-96 overflow-y-auto">
              <button
                v-for="workspace in workspaces"
                :key="workspace.id"
                @click="handleSelect(workspace)"
                class="w-full text-left p-4 rounded-lg bg-gray-100 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 hover:border-blue-500 dark:hover:border-blue-500 transition-colors"
              >
                <div class="flex items-start justify-between">
                  <div class="flex-1">
                    <div class="flex items-center gap-2 mb-1">
                      <span class="text-lg">📁</span>
                      <span class="font-semibold text-gray-900 dark:text-white">{{ workspace.name }}</span>
                    </div>
                    <p class="text-sm text-gray-600 dark:text-gray-400 font-mono">{{ workspace.path }}</p>
                    <div class="flex items-center gap-3 mt-2 text-sm text-gray-500 dark:text-gray-400">
                      <span class="flex items-center gap-1">
                        <span>🛠</span>
                        <span>{{ shellLabel(workspace.shell) }}</span>
                      </span>
                      <span v-if="workspace.description">|</span>
                      <span v-if="workspace.description" class="truncate max-w-48">{{ workspace.description }}</span>
                    </div>
                  </div>
                  <span class="text-gray-400">→</span>
                </div>
              </button>
            </div>

            <!-- 底部按钮 -->
            <div v-if="workspaces.length > 0" class="flex justify-end gap-3 mt-6 pt-4 border-t border-gray-200 dark:border-gray-700">
              <button
                @click="handleCancel"
                class="px-4 py-2 rounded-lg bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-800 dark:text-white transition-colors"
              >
                取消
              </button>
            </div>
          </div>
        </Transition>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { getWorkspaces } from '@/api/workspace';

const props = defineProps({
  visible: { type: Boolean, default: false },
  configName: { type: String, required: true }
});

const emit = defineEmits(['select', 'cancel']);

const router = useRouter();
const workspaces = ref([]);

const shellLabels = {
  'powershell': 'PowerShell',
  'powershell-legacy': 'PowerShell 5.1',
  'git-bash': 'Git Bash',
  'cmd': 'CMD'
};

function shellLabel(shell) {
  return shellLabels[shell] || shell;
}

async function loadWorkspaces() {
  try {
    workspaces.value = await getWorkspaces();
  } catch (e) {
    console.error('Failed to load workspaces:', e);
    workspaces.value = [];
  }
}

function handleSelect(workspace) {
  emit('select', workspace);
}

function handleCancel() {
  emit('cancel');
}

function goToWorkspaceManagement() {
  router.push({ name: 'workspace-list' });
}

watch(() => props.visible, async (val) => {
  if (val) {
    await loadWorkspaces();
  }
});
</script>