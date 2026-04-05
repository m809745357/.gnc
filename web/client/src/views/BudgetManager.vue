<template>
  <div class="relative">
    <!-- 页面头部 -->
    <PageHeader
      title="BUDGET_MANAGER"
      subtitle="GNC BUDGET CONTROL SYSTEM"
      icon="◈"
    >
      <template #actions>
        <Button @click="showCreateModal = true" variant="primary">
          + NEW BUDGET
        </Button>
      </template>
    </PageHeader>

    <!-- 主内容区 -->
    <main class="relative z-10 max-w-7xl mx-auto px-6">
      <!-- Budget Status Overview -->
      <BudgetOverview :budgets="budgets" />

      <!-- Empty State -->
      <EmptyState
        v-if="budgets.length === 0"
        icon="◈"
        title="NO BUDGETS FOUND"
        description="Click the button above to create your first budget"
      >
        <template #action>
          <Button @click="showCreateModal = true" variant="primary">
            Create Budget
          </Button>
        </template>
      </EmptyState>

      <!-- Budget List -->
      <div v-else class="budget-list">
        <TransitionGroup name="list">
          <BudgetListItem
            v-for="budget in budgets"
            :key="budget.config_name"
            :budget="budget"
            @edit="editBudget"
            @delete="deleteBudget"
            @toggle="toggleBudget"
          />
        </TransitionGroup>
      </div>
    </main>

    <!-- 创建/编辑预算模态框 -->
    <Modal
      v-model="showModal"
      :title="editingBudget ? 'EDIT BUDGET' : 'CREATE BUDGET'"
      :size="'lg'"
    >
      <BudgetForm
        v-model="formData"
        :configs="availableConfigs"
        :is-edit="!!editingBudget"
        :error-message="errorMessage"
        @submit="saveBudget"
        @cancel="closeModal"
      />
    </Modal>

    <!-- 删除确认对话框 -->
    <ConfirmDialog
      v-model:show="showDeleteDialog"
      type="danger"
      title="DELETE BUDGET"
      :message="`Are you sure you want to delete the budget for ${budgetToDelete?.config_name || ''}?`"
      :details="getBudgetDetails(budgetToDelete)"
      confirm-text="DELETE"
      cancel-text="CANCEL"
      :require-confirm="true"
      :confirm-value="budgetToDelete?.config_name || ''"
      confirm-placeholder="Type the config name to confirm"
      @confirm="confirmDelete"
      @cancel="cancelDelete"
    >
      <template #default>
        <DeleteWarning />
      </template>
    </ConfirmDialog>

    <!-- Toast 组件 -->
    <Toast ref="toastRef" />
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import axios from 'axios'
import PageHeader from '@/components/base/PageHeader.vue'
import Button from '@/components/base/Button.vue'
import Modal from '@/components/base/Modal.vue'
import EmptyState from '@/components/base/EmptyState.vue'
import ConfirmDialog from '@/components/base/ConfirmDialog.vue'
import Toast from '@/components/base/Toast.vue'
import DeleteWarning from '@/components/base/DeleteWarning.vue'
import BudgetOverview from '@/components/business/BudgetOverview.vue'
import BudgetListItem from '@/components/business/BudgetListItem.vue'
import BudgetForm from '@/components/business/BudgetForm.vue'

const API_BASE = '/api/budgets'

const budgets = ref([])
const showCreateModal = ref(false)
const editingBudget = ref(null)
const showDeleteDialog = ref(false)
const budgetToDelete = ref(null)
const availableConfigs = ref(['glm-pro', 'glm-flash', 'glm-4.7'])
const errorMessage = ref('')
const toastRef = ref(null)

const formData = ref({
  config_name: '',
  period: 'daily',
  token_limit: null,
  cost_limit: null,
  alert_threshold: 80
})

// 计算模态框显示状态
const showModal = computed({
  get: () => showCreateModal.value || editingBudget.value,
  set: (value) => {
    if (!value) closeModal()
  }
})

// 方法
const fetchBudgets = async () => {
  try {
    const response = await axios.get(`${API_BASE}`)
    budgets.value = response.data

    // 获取每个预算的状态
    for (const budget of budgets.value) {
      const status = await axios.get(`${API_BASE}/${budget.config_name}/check`)
      budget.usage = status.data.usage
      budget.alerts = status.data.alerts
      budget.status = determineStatus(status.data)
    }
  } catch (error) {
    console.error('Failed to fetch budgets:', error)
    showToast('error', 'Error', 'Failed to fetch budgets')
  }
}

const determineStatus = (statusData) => {
  if (!statusData.has_budget) return 'disabled'

  const hasExceeded = statusData.alerts?.some(a => a.type === 'exceeded')
  const hasWarning = statusData.alerts?.some(a => a.type === 'warning')

  if (hasExceeded) return 'exceeded'
  if (hasWarning) return 'warning'
  return 'normal'
}

const toggleBudget = async (budget) => {
  try {
    await axios.put(`${API_BASE}/${budget.config_name}`, {
      is_enabled: budget.is_enabled
    })
    await fetchBudgets()
  } catch (error) {
    console.error('Failed to toggle budget:', error)
    budget.is_enabled = !budget.is_enabled // 回滚
    showToast('error', 'Error', 'Failed to toggle budget')
  }
}

const editBudget = (budget) => {
  editingBudget.value = budget
  formData.value = {
    config_name: budget.config_name,
    period: budget.period,
    token_limit: budget.token_limit,
    cost_limit: budget.cost_limit,
    alert_threshold: budget.alert_threshold
  }
  errorMessage.value = ''
}

const deleteBudget = (budget) => {
  budgetToDelete.value = budget
  showDeleteDialog.value = true
}

const confirmDelete = async () => {
  if (!budgetToDelete.value) return

  try {
    await axios.delete(`${API_BASE}/${budgetToDelete.value.config_name}`)
    showToast('success', 'Deleted', `Budget for ${budgetToDelete.value.config_name} deleted`)
    showDeleteDialog.value = false
    await fetchBudgets()
  } catch (error) {
    console.error('Failed to delete budget:', error)
    showToast('error', 'Error', 'Failed to delete budget')
  }
}

const cancelDelete = () => {
  showDeleteDialog.value = false
  budgetToDelete.value = null
}

const saveBudget = async (form) => {
  errorMessage.value = ''

  // Validate at least one limit is set
  if (!form.token_limit && !form.cost_limit) {
    errorMessage.value = 'Please set a Token limit or Cost limit'
    return
  }

  try {
    if (editingBudget.value) {
      await axios.put(`${API_BASE}/${editingBudget.value.config_name}`, form)
      showToast('success', 'Updated', 'Budget updated successfully')
    } else {
      await axios.post(`${API_BASE}`, form)
      showToast('success', 'Created', 'Budget created successfully')
    }

    closeModal()
    await fetchBudgets()
  } catch (error) {
    console.error('Failed to save budget:', error)
    errorMessage.value = 'Save failed: ' + (error.response?.data?.error || error.message)
    showToast('error', 'Error', errorMessage.value)
  }
}

const closeModal = () => {
  showCreateModal.value = false
  editingBudget.value = null
  formData.value = {
    config_name: '',
    period: 'daily',
    token_limit: null,
    cost_limit: null,
    alert_threshold: 80
  }
  errorMessage.value = ''
}

const getBudgetDetails = (budget) => {
  if (!budget) return []

  return [
    { label: 'Name', value: budget.config_name },
    { label: 'Period', value: budget.period?.toUpperCase() || 'DAILY' },
    { label: 'Token Limit', value: budget.token_limit ? formatNumber(budget.token_limit) : 'Not set' },
    { label: 'Cost Limit', value: budget.cost_limit ? `$${budget.cost_limit}` : 'Not set' }
  ]
}

const formatNumber = (num) => {
  if (!num) return '0'
  return num.toLocaleString()
}

const showToast = (type, title, message) => {
  if (toastRef.value) {
    toastRef.value[type]({ title, message })
  }
}

onMounted(() => {
  fetchBudgets()
})
</script>

<style scoped>
.budget-list {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

/* 列表过渡动画 */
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
