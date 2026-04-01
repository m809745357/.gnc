<template>
  <div class="relative">
    <!-- 页面头部 -->
    <header class="relative z-10 mb-8">
      <div class="max-w-7xl mx-auto px-6">
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
          <!-- 标题区域 -->
          <div class="flex items-center gap-4">
            <div class="relative">
              <div class="absolute -inset-2 bg-[#00f0ff]/20 rounded-lg blur-md"></div>
              <div class="relative w-12 h-12 flex items-center justify-center bg-[#0d1525] border border-[#00f0ff]/40 rounded-lg">
                <span class="text-[#00f0ff] text-2xl">📁</span>
              </div>
            </div>
            <div>
              <h1 class="text-3xl font-bold text-white font-mono tracking-tight">
                WORKSPACE_MANAGER
              </h1>
              <div class="flex items-center gap-2 mt-1">
                <span class="w-1.5 h-1.5 bg-[#00f0ff] animate-pulse"></span>
                <span class="text-xs text-[#00f0ff]/60 font-mono">GNC WORKSPACE SYSTEM</span>
              </div>
            </div>
          </div>

          <!-- 操作按钮 -->
          <div class="flex items-center gap-3">
            <button
              @click="goToConfigs"
              class="relative px-5 py-2.5 text-sm font-mono rounded bg-gray-500/10 text-gray-400 border border-gray-500/30 hover:bg-gray-500/20 hover:border-gray-500/60 transition-all duration-300"
            >
              <span class="relative z-10">BACK TO CONFIGS</span>
            </button>
            <button
              @click="goToCreate"
              class="relative px-5 py-2.5 text-sm font-mono rounded bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/30 hover:bg-[#00f0ff]/20 hover:border-[#00f0ff]/60 hover:shadow-[0_0_20px_rgba(0,240,255,0.3)] transition-all duration-300 overflow-hidden group"
            >
              <span class="relative z-10">+ NEW WORKSPACE</span>
            </button>
          </div>
        </div>
      </div>
    </header>

    <!-- 主内容区 -->
    <main class="relative z-10 max-w-7xl mx-auto px-6">
      <!-- 加载状态 -->
      <div v-if="loading" class="flex flex-col items-center justify-center py-20">
        <div class="relative">
          <div class="w-16 h-16 border-4 border-[#00f0ff]/20 rounded-full animate-spin"></div>
          <div class="absolute top-0 left-0 w-16 h-16 border-4 border-[#00f0ff] rounded-full animate-spin border-t-transparent"></div>
        </div>
        <p class="mt-6 text-[#00f0ff]/60 font-mono text-sm">LOADING WORKSPACES...</p>
      </div>

      <!-- 错误状态 -->
      <div v-else-if="error" class="text-center py-12">
        <div class="text-6xl mb-4">⚠</div>
        <p class="text-red-400 font-mono">{{ error }}</p>
      </div>

      <!-- 空状态 -->
      <div v-else-if="workspaces.length === 0" class="flex flex-col items-center justify-center py-20">
        <div class="relative mb-6">
          <div class="absolute -inset-4 bg-[#00f0ff]/10 rounded-full blur-xl"></div>
          <div class="relative w-24 h-24 flex items-center justify-center bg-[#0d1525] border-2 border-dashed border-[#00f0ff]/30 rounded-full">
            <span class="text-4xl">📋</span>
          </div>
        </div>
        <h3 class="text-xl text-white font-mono mb-2">NO WORKSPACES FOUND</h3>
        <p class="text-gray-500 font-mono text-sm mb-6">Click the button above to create your first workspace</p>
      </div>

      <!-- 工作区列表 -->
      <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <TransitionGroup name="list">
          <WorkspaceCard
            v-for="workspace in workspaces"
            :key="workspace.id"
            :workspace="workspace"
            @edit="goToEdit"
            @delete="handleDelete"
            style="animation-delay: calc(var(--index) * 50ms);"
            :style="{ '--index': workspaces.indexOf(workspace) }"
          />
        </TransitionGroup>
      </div>
    </main>

    <ConfirmModal
      :visible="showDeleteModal"
      :title="`DELETE WORKSPACE: ${workspaceToDelete?.name}`"
      message="Are you sure you want to delete this workspace?"
      @confirm="confirmDelete"
      @cancel="showDeleteModal = false"
    />
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { getWorkspaces, deleteWorkspace } from '@/api/workspace';
import { useToast } from '@/composables/useToast';
import WorkspaceCard from './WorkspaceCard.vue';
import ConfirmModal from './ConfirmModal.vue';

const router = useRouter();
const toast = useToast();

const workspaces = ref([]);
const loading = ref(true);
const error = ref('');
const showDeleteModal = ref(false);
const workspaceToDelete = ref(null);

async function loadWorkspaces() {
  try {
    loading.value = true;
    error.value = '';
    workspaces.value = await getWorkspaces();
  } catch (e) {
    error.value = e.message;
    toast.error(e.message);
  } finally {
    loading.value = false;
  }
}

function goToConfigs() {
  router.push({ name: 'config-list' });
}

function goToCreate() {
  router.push({ name: 'workspace-new' });
}

function goToEdit(id) {
  router.push({ name: 'workspace-detail', params: { id } });
}

function handleDelete(workspace) {
  workspaceToDelete.value = workspace;
  showDeleteModal.value = true;
}

async function confirmDelete() {
  try {
    await deleteWorkspace(workspaceToDelete.value.id);
    toast.success('Workspace deleted');
    showDeleteModal.value = false;
    await loadWorkspaces();
  } catch (e) {
    toast.error(e.message);
  }
}

onMounted(() => {
  loadWorkspaces();
});
</script>

<style scoped>
.list-enter-active {
  transition: all 0.4s ease-out;
}
.list-leave-active {
  transition: all 0.2s ease-in;
}
.list-enter-from {
  opacity: 0;
  transform: translateY(20px);
}
.list-leave-to {
  opacity: 0;
  transform: scale(0.9);
}
</style>