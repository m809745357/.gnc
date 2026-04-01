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
        <div class="absolute inset-0 bg-black/80 backdrop-blur-sm" @click="handleCancel"></div>

        <Transition
          enter-active-class="transition ease-out duration-200"
          enter-from-class="opacity-0 scale-95"
          enter-to-class="opacity-100 scale-100"
          leave-active-class="transition ease-in duration-150"
          leave-from-class="opacity-100 scale-100"
          leave-to-class="opacity-0 scale-95"
        >
          <div v-if="visible" class="relative bg-[#0d1525]/95 backdrop-blur-xl rounded-lg border border-[#00f0ff]/30 max-w-2xl w-full mx-4 shadow-2xl overflow-hidden">
            <!-- 顶部装饰线 -->
            <div class="h-[2px] bg-gradient-to-r from-transparent via-[#00f0ff] to-transparent"></div>

            <!-- 头部 -->
            <div class="px-8 py-6 border-b border-[#00f0ff]/10">
              <div class="flex items-center gap-3">
                <div class="w-10 h-10 flex items-center justify-center bg-[#00f0ff]/10 border border-[#00f0ff]/30 rounded-lg">
                  <span class="text-[#00f0ff] text-xl">📁</span>
                </div>
                <h3 class="text-xl font-semibold text-white font-mono tracking-wide">SELECT_WORKSPACE</h3>
              </div>
            </div>

            <!-- 内容 -->
            <div class="p-8">
              <!-- 空列表状态 -->
              <div v-if="workspaces.length === 0" class="py-12 text-center">
                <div class="relative mb-6">
                  <div class="absolute -inset-3 bg-[#00f0ff]/10 rounded-full blur-xl"></div>
                  <div class="relative w-24 h-24 flex items-center justify-center mx-auto bg-[#0d1525] border-2 border-dashed border-[#00f0ff]/30 rounded-full">
                    <span class="text-4xl">📋</span>
                  </div>
                </div>
                <p class="text-gray-400 font-mono mb-2">NO_WORKSPACES_FOUND</p>
                <p class="text-sm text-gray-500 mb-6 font-mono leading-relaxed">
                  Please create a workspace first, then return here to use the "Open in Terminal" feature.
                </p>
                <button
                  @click="goToWorkspaceManagement"
                  class="relative px-6 py-2.5 text-sm font-mono rounded bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/30 hover:bg-[#00f0ff]/20 hover:border-[#00f0ff]/60 hover:shadow-[0_0_20px_rgba(0,240,255,0.3)] transition-all duration-300 overflow-hidden"
                >
                  <span class="relative z-10">GO_TO_WORKSPACE_MANAGEMENT</span>
                </button>
              </div>

              <!-- 工作区列表 -->
              <div v-else class="space-y-3 max-h-96 overflow-y-auto pr-2">
                <button
                  v-for="workspace in workspaces"
                  :key="workspace.id"
                  @click="handleSelect(workspace)"
                  class="group relative w-full text-left p-5 rounded-lg bg-[#0a0e27]/50 border border-[#00f0ff]/10 hover:border-[#00f0ff]/40 transition-all duration-300 overflow-hidden"
                >
                  <!-- 光效背景 -->
                  <div class="absolute inset-0 bg-gradient-to-r from-[#00f0ff]/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>

                  <div class="relative flex items-start justify-between">
                    <div class="flex-1">
                      <div class="flex items-center gap-3 mb-2">
                        <span class="text-xl">📁</span>
                        <span class="font-semibold text-white font-mono">{{ workspace.name }}</span>
                      </div>
                      <div class="flex items-center gap-2 mb-2">
                        <span class="text-[#00f0ff]/60 font-mono text-sm">&gt;</span>
                        <p class="text-sm text-gray-400 font-mono truncate">{{ workspace.path }}</p>
                      </div>
                      <div class="flex items-center gap-3 text-sm text-gray-500">
                        <span class="flex items-center gap-2">
                          <span>🛠</span>
                          <span class="font-mono">{{ shellLabel(workspace.shell) }}</span>
                        </span>
                        <span v-if="workspace.description" class="text-gray-400">|</span>
                        <span v-if="workspace.description" class="truncate font-mono">{{ workspace.description }}</span>
                      </div>
                    </div>
                    <span class="text-[#00f0ff]/40 group-hover:text-[#00f0ff] transition-colors">→</span>
                  </div>
                </button>
              </div>
            </div>

            <!-- 底部按钮 -->
            <div v-if="workspaces.length > 0" class="px-8 py-6 border-t border-[#00f0ff]/10 flex justify-end">
              <button
                @click="handleCancel"
                class="relative px-6 py-2.5 text-sm font-mono rounded bg-white/5 text-gray-300 border border-gray-600/30 hover:bg-white/10 hover:border-gray-400/50 transition-all duration-300"
              >
                <span class="relative z-10">CANCEL</span>
              </button>
            </div>

            <!-- 底部装饰线 -->
            <div class="h-[2px] bg-gradient-to-r from-transparent via-[#00f0ff]/50 to-transparent"></div>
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