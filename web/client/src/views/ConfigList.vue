<template>
  <div class="relative">
    <!-- 页面头部 -->
    <PageHeader
      title="CONFIG_MANAGER"
      subtitle="GNC CONFIGURATION SYSTEM"
      icon="⚙"
    >
      <template #actions>
        <Button @click="goToWorkspaceManagement" variant="secondary">
          WORKSPACES
        </Button>
        <Button @click="showCreateModal = true" variant="primary">
          + NEW CONFIG
        </Button>
      </template>
    </PageHeader>

    <!-- 主内容区 -->
    <main class="relative z-10 max-w-7xl mx-auto px-6">
      <!-- 加载状态 -->
      <div v-if="loading" class="flex flex-col items-center justify-center py-20">
        <Spinner variant="circle" size="lg" />
        <p class="mt-6 text-[#00f0ff]/60 font-mono text-sm">LOADING CONFIGURATIONS...</p>
      </div>

      <!-- 错误状态 -->
      <div v-else-if="error" class="text-center py-12">
        <div class="text-6xl mb-4">⚠</div>
        <p class="text-red-400 font-mono">{{ error }}</p>
      </div>

      <!-- 空状态 -->
      <EmptyState
        v-else-if="configs.length === 0"
        icon="📋"
        title="NO CONFIGURATIONS FOUND"
        description="Click the button above to create your first config"
      >
        <template #action>
          <Button @click="showCreateModal = true" variant="primary">
            Create Config
          </Button>
        </template>
      </EmptyState>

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

    <!-- 创建配置模态框 -->
    <CreateConfigModal
      :visible="showCreateModal"
      @close="showCreateModal = false"
      @created="handleCreated"
    />

    <!-- 编辑配置模态框 -->
    <EditConfigModal
      :visible="showEditModal"
      :config-name="editingConfigName"
      @close="showEditModal = false"
      @updated="handleUpdated"
    />

    <!-- 工作区选择器 -->
    <WorkspaceSelector
      :visible="showWorkspaceSelector"
      :config-name="selectedConfigName"
      @select="handleWorkspaceSelected"
      @cancel="showWorkspaceSelector = false"
    />

    <!-- 协议注册模态框 -->
    <Modal
      v-model="showProtocolRegisterModal"
      title="REGISTER PROTOCOL"
      :size="'sm'"
    >
      <div class="text-center">
        <p class="text-gray-400 mb-4">Please run as administrator in terminal:</p>
        <code class="block bg-[#0a0e27] border border-[#00f0ff]/20 rounded p-3 text-[#00f0ff] font-mono">
          gnc register
        </code>
      </div>
      <template #footer>
        <Button @click="showProtocolRegisterModal = false" variant="primary">
          GOT IT
        </Button>
      </template>
    </Modal>

    <!-- 删除确认对话框 -->
    <ConfirmDialog
      v-model:show="showDeleteModal"
      type="danger"
      title="DELETE CONFIG"
      :message="configToDelete === defaultConfig?.name
        ? '⚠️ This is the default configuration. After deletion, it will reset to glm. Are you sure?'
        : `Are you sure you want to delete ${configToDelete}?`"
      :details="getConfigDetails(configToDelete)"
      :require-confirm="true"
      :confirm-value="configToDelete"
      confirm-placeholder="Type the config name to confirm"
      confirm-text="DELETE"
      @confirm="confirmDelete"
      @cancel="cancelDelete"
    />

    <!-- Toast 组件 -->
    <Toast ref="toastRef" />
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { getConfigs, setDefaultConfig, deleteConfig, getDefaultConfig } from '@/api/config'
import { generateProtocolUrl } from '@/api/protocol'
import Button from '@/components/base/Button.vue'
import PageHeader from '@/components/base/PageHeader.vue'
import Modal from '@/components/base/Modal.vue'
import Spinner from '@/components/base/Spinner.vue'
import EmptyState from '@/components/base/EmptyState.vue'
import ConfirmDialog from '@/components/base/ConfirmDialog.vue'
import Toast from '@/components/base/Toast.vue'
import ConfigCard from '@/components/business/ConfigCard.vue'
import CreateConfigModal from '@/components/business/CreateConfigModal.vue'
import EditConfigModal from '@/components/business/EditConfigModal.vue'
import WorkspaceSelector from '@/components/business/WorkspaceSelector.vue'

const router = useRouter()

const configs = ref([])
const loading = ref(true)
const error = ref('')
const defaultConfig = ref(null)
const showDeleteModal = ref(false)
const configToDelete = ref('')
const showCreateModal = ref(false)
const showEditModal = ref(false)
const editingConfigName = ref('')
const showWorkspaceSelector = ref(false)
const showProtocolRegisterModal = ref(false)
const selectedConfigName = ref('')
const toastRef = ref(null)

async function loadConfigs() {
  try {
    loading.value = true
    error.value = ''
    configs.value = await getConfigs()

    // 获取默认配置
    const def = await getDefaultConfig()
    defaultConfig.value = def
  } catch (e) {
    error.value = e.message
    showToast('error', 'Error', e.message)
  } finally {
    loading.value = false
  }
}

async function handleSetDefault(name) {
  try {
    await setDefaultConfig(name)
    showToast('success', 'Success', 'Default configuration updated')
    await loadConfigs()
  } catch (e) {
    showToast('error', 'Error', e.message)
  }
}

function handleEdit(name) {
  editingConfigName.value = name
  showEditModal.value = true
}

function handleDelete(name) {
  configToDelete.value = name
  showDeleteModal.value = true
}

async function confirmDelete() {
  try {
    await deleteConfig(configToDelete.value)
    showToast('success', 'Deleted', `Configuration ${configToDelete.value} deleted`)
    showDeleteModal.value = false
    await loadConfigs()
  } catch (e) {
    showToast('error', 'Error', e.message)
  }
}

function cancelDelete() {
  showDeleteModal.value = false
  configToDelete.value = ''
}

function handleCreated() {
  showCreateModal.value = false
  loadConfigs()
}

function handleUpdated() {
  showEditModal.value = false
  loadConfigs()
}

function goToWorkspaceManagement() {
  router.push({ name: 'workspace-list' })
}

function handleOpenTerminal(configName) {
  selectedConfigName.value = configName
  showWorkspaceSelector.value = true
}

function handleNotRegistered() {
  showProtocolRegisterModal.value = true
}

async function handleWorkspaceSelected(workspace) {
  try {
    const url = generateProtocolUrl(
      selectedConfigName.value,
      workspace.path,
      workspace.shell
    )

    // 跳转到协议 URL
    window.location.href = url
  } catch (e) {
    showToast('error', 'Error', `Cannot open terminal: ${e.message}`)
  }

  showWorkspaceSelector.value = false
}

function handleProtocolRegister() {
  showProtocolRegisterModal.value = false
  showToast('info', 'Info', 'Please run as administrator in terminal: gnc register')
}

function getConfigDetails(configName) {
  const config = configs.value.find(c => c.name === configName)
  if (!config) return []

  return [
    { label: 'Name', value: config.name },
    { label: 'Model', value: config.model },
    { label: 'Default', value: config.isDefault ? 'Yes' : 'No' }
  ]
}

function showToast(type, title, message) {
  if (toastRef.value) {
    toastRef.value[type]({ title, message })
  }
}

onMounted(() => {
  loadConfigs()
})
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
