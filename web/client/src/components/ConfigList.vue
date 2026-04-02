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
                <span class="text-[#00f0ff] text-2xl">⚙</span>
              </div>
            </div>
            <div>
              <h1 class="text-3xl font-bold text-white font-mono tracking-tight">
                CONFIG_MANAGER
              </h1>
              <div class="flex items-center gap-2 mt-1">
                <span class="w-1.5 h-1.5 bg-[#00f0ff] animate-pulse"></span>
                <span class="text-xs text-[#00f0ff]/60 font-mono">GNC CONFIGURATION SYSTEM</span>
              </div>
            </div>
          </div>

          <!-- 操作按钮 -->
          <div class="flex items-center gap-3">
            <button
              @click="goToWorkspaceManagement"
              class="relative px-5 py-2.5 text-sm font-mono rounded bg-purple-500/10 text-purple-400 border border-purple-500/30 hover:bg-purple-500/20 hover:border-purple-500/60 hover:shadow-[0_0_20px_rgba(168,85,247,0.2)] transition-all duration-300"
            >
              <span class="relative z-10">WORKSPACES</span>
            </button>
            <button
              @click="showCreateModal = true"
              class="relative px-5 py-2.5 text-sm font-mono rounded bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/30 hover:bg-[#00f0ff]/20 hover:border-[#00f0ff]/60 hover:shadow-[0_0_20px_rgba(0,240,255,0.3)] transition-all duration-300 overflow-hidden group"
            >
              <span class="relative z-10">+ NEW CONFIG</span>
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
        <p class="mt-6 text-[#00f0ff]/60 font-mono text-sm">LOADING CONFIGURATIONS...</p>
      </div>

      <!-- 错误状态 -->
      <div v-else-if="error" class="text-center py-12">
        <div class="text-6xl mb-4">⚠</div>
        <p class="text-red-400 font-mono">{{ error }}</p>
      </div>

      <!-- 空状态 -->
      <div v-else-if="configs.length === 0" class="flex flex-col items-center justify-center py-20">
        <div class="relative mb-6">
          <div class="absolute -inset-4 bg-[#00f0ff]/10 rounded-full blur-xl"></div>
          <div class="relative w-24 h-24 flex items-center justify-center bg-[#0d1525] border-2 border-dashed border-[#00f0ff]/30 rounded-full">
            <span class="text-4xl">📋</span>
          </div>
        </div>
        <h3 class="text-xl text-white font-mono mb-2">NO CONFIGURATIONS FOUND</h3>
        <p class="text-gray-500 font-mono text-sm mb-6">Click the button above to create your first config</p>
      </div>

      <!-- 配置列表 -->
      <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <TransitionGroup name="list">
          <ConfigCard
            v-for="config in configs"
            :key="config.name"
            :config="config"
            @set-default="handleSetDefault"
            @edit="handleEdit"
            @delete="handleDelete"
            @open-terminal="handleOpenTerminal"
            @not-registered="handleNotRegistered"
            style="animation-delay: calc(var(--index) * 50ms);"
            :style="{ '--index': configs.indexOf(config) }"
          />
        </TransitionGroup>
      </div>
    </main>

    <!-- CreateConfigModal -->
    <CreateConfigModal
      :visible="showCreateModal"
      @close="showCreateModal = false"
      @created="handleCreated"
    />

    <!-- EditConfigModal -->
    <EditConfigModal
      :visible="showEditModal"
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
      :title="`DELETE CONFIG: ${configToDelete}`"
      :message="configToDelete === defaultConfig?.name
        ? '⚠️ This is the default configuration. After deletion, it will reset to glm. Are you sure?'
        : 'Are you sure you want to delete this configuration?'"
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
    toast.success('Default configuration updated');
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
    toast.success('Configuration deleted');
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
    toast.error(`Cannot open terminal: ${e.message}`);
  }

  showWorkspaceSelector.value = false;
}

function handleProtocolRegister() {
  showProtocolRegisterModal.value = false;
  toast.info('Please run as administrator in terminal: gnc register');
}

onMounted(() => {
  loadConfigs();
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