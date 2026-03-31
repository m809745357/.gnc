<!-- web/client/src/components/WorkspaceList.vue -->
<template>
  <div class="min-h-screen bg-gray-50 dark:bg-gray-900">
    <header class="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-6 py-4">
      <div class="flex justify-between items-center max-w-6xl mx-auto">
        <h1 class="text-2xl font-bold text-gray-900 dark:text-white">工作区管理</h1>
        <div class="flex gap-3">
          <button
            @click="goToConfigs"
            class="px-4 py-2 bg-gray-500 hover:bg-gray-600 text-white rounded-lg transition-colors"
          >
            返回配置
          </button>
          <button
            @click="goToCreate"
            class="px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg transition-colors"
          >
            + 创建工作区
          </button>
        </div>
      </div>
    </header>

    <main class="p-6 max-w-6xl mx-auto">
      <div v-if="loading" class="text-center py-12 text-gray-500">
        加载中...
      </div>

      <div v-else-if="error" class="text-center py-12 text-red-500">
        {{ error }}
      </div>

      <div v-else-if="workspaces.length === 0" class="text-center py-12 text-gray-500">
        <div class="text-6xl mb-4">📋</div>
        <p class="text-xl mb-2">暂无工作区</p>
        <p class="text-sm mb-6">点击上方按钮创建第一个工作区</p>
      </div>

      <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <WorkspaceCard
          v-for="workspace in workspaces"
          :key="workspace.id"
          :workspace="workspace"
          @edit="goToEdit"
          @delete="handleDelete"
        />
      </div>
    </main>

    <ConfirmModal
      :visible="showDeleteModal"
      :title="`删除工作区: ${workspaceToDelete?.name}`"
      message="确定要删除此工作区吗？"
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
    toast.success('工作区已删除');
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