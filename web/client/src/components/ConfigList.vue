<template>
  <div class="min-h-screen bg-gray-50 dark:bg-gray-900">
    <header class="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-6 py-4">
      <div class="flex justify-between items-center max-w-7xl mx-auto">
        <h1 class="text-2xl font-bold text-gray-900 dark:text-white">GNC 配置管理</h1>
        <div class="flex gap-3">
          <button
            @click="goToWorkspaceManagement"
            class="px-4 py-2 bg-purple-500 hover:bg-purple-600 text-white rounded-lg transition-colors"
          >
            管理工作区
          </button>
          <button
            @click="showCreateModal = true"
            class="px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg transition-colors"
          >
            新建配置
          </button>
        </div>
      </div>
    </header>

    <main class="p-6 max-w-7xl mx-auto">
      <div v-if="loading" class="text-center py-12 text-gray-500">
        加载中...
      </div>

      <div v-else-if="error" class="text-center py-12 text-red-500">
        {{ error }}
      </div>

      <div v-else-if="configs.length === 0" class="text-center py-12 text-gray-500">
        暂无配置，点击上方按钮创建
      </div>

      <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <ConfigCard
          v-for="config in configs"
          :key="config.name"
          :config="config"
          @set-default="handleSetDefault"
          @edit="handleEdit"
          @delete="handleDelete"
          @open-terminal="handleOpenTerminal"
          @not-registered="handleNotRegistered"
        />
      </div>
    </main>

    <!-- CreateConfigModal -->
    <CreateConfigModal
      v-if="showCreateModal"
      @close="showCreateModal = false"
      @created="handleCreated"
    />

    <!-- EditConfigModal -->
    <EditConfigModal
      v-if="showEditModal"
      :config-name="editingConfigName"
      @close="showEditModal = false"
      @updated="handleUpdated"
    />

    <!-- WorkspaceSelector -->
    <WorkspaceSelector
      :visible="showWorkspaceSelector"
      :config-name="selectedConfigName"
      @select="handleWorkspaceSelected"
      @cancel="showWorkspaceSelector = false"
    />

    <!-- ProtocolRegisterModal -->
    <ProtocolRegisterModal
      :visible="showProtocolRegisterModal"
      @register="handleProtocolRegister"
      @cancel="showProtocolRegisterModal = false"
    />

    <!-- ConfirmModal -->
    <ConfirmModal
      :visible="showDeleteModal"
      :title="`删除配置: ${configToDelete}`"
      :message="configToDelete === defaultConfig?.name
        ? '⚠️ 当前默认配置，删除后将重置为 glm。确定要删除吗？'
        : '确定要删除此配置吗？'"
      @confirm="confirmDelete"
      @cancel="showDeleteModal = false"
    />
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { getConfigs, setDefaultConfig, deleteConfig, getDefaultConfig } from '@/api/config';
import { useToast } from '@/composables/useToast';
import { generateProtocolUrl } from '@/api/protocol';
import ConfigCard from './ConfigCard.vue';
import CreateConfigModal from './CreateConfigModal.vue';
import EditConfigModal from './EditConfigModal.vue';
import WorkspaceSelector from './WorkspaceSelector.vue';
import ProtocolRegisterModal from './ProtocolRegisterModal.vue';
import ConfirmModal from './ConfirmModal.vue';

const router = useRouter();
const toast = useToast();

const configs = ref([]);
const loading = ref(true);
const error = ref('');
const defaultConfig = ref(null);
const showDeleteModal = ref(false);
const configToDelete = ref('');
const showCreateModal = ref(false);
const showEditModal = ref(false);
const editingConfigName = ref('');

// 工作区相关状态
const showWorkspaceSelector = ref(false);
const showProtocolRegisterModal = ref(false);
const selectedConfigName = ref('');

async function loadConfigs() {
  try {
    loading.value = true;
    error.value = '';
    configs.value = await getConfigs();

    // 获取默认配置
    const def = await getDefaultConfig();
    defaultConfig.value = def;
  } catch (e) {
    error.value = e.message;
    toast.error(e.message);
  } finally {
    loading.value = false;
  }
}

async function handleSetDefault(name) {
  try {
    await setDefaultConfig(name);
    toast.success('默认配置已更新');
    await loadConfigs();
  } catch (e) {
    toast.error(e.message);
  }
}

function handleEdit(name) {
  editingConfigName.value = name;
  showEditModal.value = true;
}

function handleDelete(name) {
  configToDelete.value = name;
  showDeleteModal.value = true;
}

async function confirmDelete() {
  try {
    await deleteConfig(configToDelete.value);
    toast.success('配置已删除');
    showDeleteModal.value = false;
    await loadConfigs();
  } catch (e) {
    toast.error(e.message);
  }
}

function handleCreated() {
  showCreateModal.value = false;
  loadConfigs();
}

function handleUpdated() {
  showEditModal.value = false;
  loadConfigs();
}

// 管理工作区
function goToWorkspaceManagement() {
  router.push({ name: 'workspace-list' });
}

// 打开终端
function handleOpenTerminal(configName) {
  selectedConfigName.value = configName;
  showWorkspaceSelector.value = true;
}

function handleNotRegistered() {
  showProtocolRegisterModal.value = true;
}

async function handleWorkspaceSelected(workspace) {
  try {
    const url = generateProtocolUrl(
      selectedConfigName.value,
      workspace.path,
      workspace.shell
    );

    // 跳转到协议 URL
    window.location.href = url;
  } catch (e) {
    toast.error(`无法打开终端: ${e.message}`);
  }

  showWorkspaceSelector.value = false;
}

function handleProtocolRegister() {
  showProtocolRegisterModal.value = false;
  toast.info('请在终端中以管理员身份运行: gnc register');
}

onMounted(() => {
  loadConfigs();
});
</script>