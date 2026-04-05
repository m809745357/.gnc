<template>
  <div class="relative">
    <!-- 页面头部 -->
    <PageHeader
      title="WORKSPACE_MANAGER"
      subtitle="GNC WORKSPACE SYSTEM"
      icon="📁"
    >
      <template #actions>
        <Button @click="goToConfigs" variant="ghost">
          BACK TO CONFIGS
        </Button>
        <Button @click="openCreateModal" variant="primary">
          + NEW WORKSPACE
        </Button>
      </template>
    </PageHeader>

    <!-- 主内容区 -->
    <main class="relative z-10 max-w-7xl mx-auto px-6">
      <!-- 加载状态 -->
      <div v-if="loading" class="flex flex-col items-center justify-center py-20">
        <Spinner variant="circle" size="lg" />
        <p class="mt-6 text-[#00f0ff]/60 font-mono text-sm">LOADING WORKSPACES...</p>
      </div>

      <!-- 错误状态 -->
      <div v-else-if="error" class="text-center py-12">
        <div class="text-6xl mb-4">⚠</div>
        <p class="text-red-400 font-mono">{{ error }}</p>
      </div>

      <!-- 空状态 -->
      <EmptyState
        v-else-if="workspaces.length === 0"
        icon="📋"
        title="NO WORKSPACES FOUND"
        description="Click the button above to create your first workspace"
      >
        <template #action>
          <Button @click="goToCreate" variant="primary">
            Create Workspace
          </Button>
        </template>
      </EmptyState>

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

    <!-- 创建工作区模态框 -->
    <Modal
      v-model="showCreateModal"
      title="CREATE WORKSPACE"
      :size="'md'"
    >
      <WorkspaceForm
        v-model="createFormData"
        :error-message="formErrorMessage"
        @submit="handleCreateWorkspace"
        @cancel="cancelCreate"
        @close="cancelCreate"
      />
    </Modal>

    <!-- 编辑工作区模态框 -->
    <Modal
      v-model="showEditModal"
      :title="`EDIT WORKSPACE: ${editingWorkspace?.name || ''}`"
      :size="'md'"
    >
      <WorkspaceForm
        v-model="editingWorkspace"
        :workspace-id="editingWorkspace?.id || ''"
        :error-message="formErrorMessage"
        @submit="handleUpdateWorkspace"
        @cancel="cancelEdit"
        @close="cancelEdit"
      />
    </Modal>

    <!-- 删除确认对话框 -->
    <ConfirmDialog
      v-model:show="showDeleteModal"
      type="danger"
      title="DELETE WORKSPACE"
      :message="`Are you sure you want to delete ${workspaceToDelete?.name || ''}?`"
      :details="getWorkspaceDetails(workspaceToDelete)"
      :require-confirm="true"
      :confirm-value="workspaceToDelete?.name || ''"
      confirm-placeholder="Type the workspace name to confirm"
      confirm-text="DELETE"
      @confirm="confirmDelete"
      @cancel="cancelDelete"
    >
      <template #default>
        <div class="delete-warning">
          <p class="warning-text">⚠ This action cannot be undone.</p>
          <p class="warning-desc">All workspace data and configurations will be permanently removed.</p>
        </div>
      </template>
    </ConfirmDialog>

    <!-- Toast 组件 -->
    <Toast ref="toastRef" />
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { getWorkspaces, createWorkspace, deleteWorkspace, updateWorkspace } from '@/api/workspace'
import Button from '@/components/base/Button.vue'
import PageHeader from '@/components/base/PageHeader.vue'
import Spinner from '@/components/base/Spinner.vue'
import EmptyState from '@/components/base/EmptyState.vue'
import ConfirmDialog from '@/components/base/ConfirmDialog.vue'
import Toast from '@/components/base/Toast.vue'
import Modal from '@/components/base/Modal.vue'
import WorkspaceForm from '@/components/business/WorkspaceForm.vue'
import WorkspaceCard from '@/components/business/WorkspaceCard.vue'

const router = useRouter()

const workspaces = ref([])
const loading = ref(true)
const error = ref('')
const showDeleteModal = ref(false)
const workspaceToDelete = ref(null)
const toastRef = ref(null)
const showCreateModal = ref(false)
const showEditModal = ref(false)
const editingWorkspace = ref(null)
const formErrorMessage = ref('')
const createFormData = ref({
  name: '',
  path: '',
  shell: 'powershell',
  description: ''
})

async function loadWorkspaces() {
  try {
    loading.value = true
    error.value = ''
    workspaces.value = await getWorkspaces()
  } catch (e) {
    error.value = e.message
    showToast('error', 'Error', e.message)
  } finally {
    loading.value = false
  }
}

function goToConfigs() {
  router.push({ name: 'config-list' })
}

function goToCreate() {
  openCreateModal()
}

function openCreateModal() {
  editingWorkspace.value = null
  formErrorMessage.value = ''
  createFormData.value = {
    name: '',
    path: '',
    shell: 'powershell',
    description: ''
  }
  showCreateModal.value = true
}

function goToEdit(id) {
  const workspace = workspaces.value.find(w => w.id === id)
  if (workspace) {
    editingWorkspace.value = workspace
    formErrorMessage.value = ''
    showEditModal.value = true
  }
}

function handleDelete(workspace) {
  workspaceToDelete.value = workspace
  showDeleteModal.value = true
}

async function confirmDelete() {
  if (!workspaceToDelete.value) return

  try {
    await deleteWorkspace(workspaceToDelete.value.id)
    showToast('success', 'Deleted', `Workspace ${workspaceToDelete.value.name} deleted`)
    showDeleteModal.value = false
    await loadWorkspaces()
  } catch (e) {
    showToast('error', 'Error', e.message)
  }
}

function cancelDelete() {
  showDeleteModal.value = false
  workspaceToDelete.value = null
}

function getWorkspaceDetails(workspace) {
  if (!workspace) return []

  return [
    { label: 'Name', value: workspace.name },
    { label: 'Path', value: workspace.path },
    { label: 'Shell', value: workspace.shell || 'Default' }
  ]
}

function showToast(type, title, message) {
  if (toastRef.value) {
    toastRef.value[type]({ title, message })
  }
}

// 创建工作区
async function handleCreateWorkspace(formData) {
  formErrorMessage.value = ''

  try {
    await createWorkspace({
      name: formData.name.trim(),
      path: formData.path.trim(),
      shell: formData.shell,
      description: formData.description?.trim() || ''
    })

    showToast('success', 'Created', 'Workspace created successfully')
    showCreateModal.value = false
    await loadWorkspaces()
  } catch (e) {
    formErrorMessage.value = e.message || 'Failed to create workspace'
  }
}

// 编辑工作区
async function handleUpdateWorkspace(formData) {
  if (!editingWorkspace.value) return

  formErrorMessage.value = ''

  try {
    await updateWorkspace(editingWorkspace.value.id, {
      name: formData.name.trim(),
      path: formData.path.trim(),
      shell: formData.shell,
      description: formData.description?.trim() || ''
    })

    showToast('success', 'Updated', 'Workspace updated successfully')
    showEditModal.value = false
    editingWorkspace.value = null
    await loadWorkspaces()
  } catch (e) {
    formErrorMessage.value = e.message || 'Failed to update workspace'
  }
}

function cancelCreate() {
  showCreateModal.value = false
  editingWorkspace.value = null
  formErrorMessage.value = ''
  createFormData.value = {
    name: '',
    path: '',
    shell: 'powershell',
    description: ''
  }
}

function cancelEdit() {
  showEditModal.value = false
  editingWorkspace.value = null
  formErrorMessage.value = ''
}

onMounted(() => {
  loadWorkspaces()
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

.delete-warning {
  text-align: center;
}

.warning-text {
  font-family: 'Orbitron', -apple-system, sans-serif;
  font-size: 0.875rem;
  font-weight: 700;
  color: #ff9f1c;
  margin: 0 0 0.5rem 0;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.warning-desc {
  font-size: 0.8125rem;
  color: #9ca3af;
  margin: 0;
  font-family: 'JetBrains Mono', monospace;
}
</style>
