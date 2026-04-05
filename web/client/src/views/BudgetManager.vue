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
                <span class="text-[#00f0ff] text-2xl">◈</span>
              </div>
            </div>
            <div>
              <h1 class="text-3xl font-bold text-white font-mono tracking-tight">
                BUDGET_MANAGER
              </h1>
              <div class="flex items-center gap-2 mt-1">
                <span class="w-1.5 h-1.5 bg-[#00f0ff] animate-pulse"></span>
                <span class="text-xs text-[#00f0ff]/60 font-mono">GNC BUDGET CONTROL SYSTEM</span>
              </div>
            </div>
          </div>

          <!-- 操作按钮 -->
          <div class="flex items-center gap-3">
            <Button @click="showCreateModal = true" variant="primary">
              + NEW BUDGET
            </Button>
          </div>
        </div>
      </div>
    </header>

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
      <div v-else class="flex flex-col gap-4">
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
      confirm-text="DELETE"
      cancel-text="CANCEL"
      :require-confirm="true"
      :confirm-value="budgetToDelete?.config_name || ''"
      confirm-placeholder="Type the config name to confirm"
      @confirm="confirmDelete"
      @cancel="cancelDelete"
    >
      <template #default>
        <div class="delete-warning">
          <p class="warning-text">⚠ This action cannot be undone.</p>
          <p class="warning-desc">All budget settings and usage history will be permanently removed.</p>
        </div>
      </template>
    </ConfirmDialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import axios from 'axios'
import Button from '@/components/base/Button.vue'
import Modal from '@/components/base/Modal.vue'
import EmptyState from '@/components/base/EmptyState.vue'
import ConfirmDialog from '@/components/base/ConfirmDialog.vue'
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

// 计算属性
const totalBudgets = computed(() => budgets.value.length)

const exceededCount = computed(() =>
  budgets.value.filter(b => b.status === 'exceeded').length
)

const warningCount = computed(() =>
  budgets.value.filter(b => b.status === 'warning').length
)

const normalCount = computed(() =>
  budgets.value.filter(b => b.status === 'normal').length
)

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

const getStatusClass = (budget) => {
  return budget.status || 'normal'
}

const periodLabel = (period) => {
  const labels = {
    daily: 'DAILY',
    weekly: 'WEEKLY',
    monthly: 'MONTHLY'
  }
  return labels[period] || period
}

const formatNumber = (num) => {
  if (!num) return '0'
  return num.toLocaleString()
}

const getTokenPercentage = (budget) => {
  if (!budget.token_limit || !budget.usage) return 0
  return Math.min((budget.usage.total_tokens / budget.token_limit) * 100, 100)
}

const getCostPercentage = (budget) => {
  if (!budget.cost_limit || !budget.usage) return 0
  return Math.min((budget.usage.total_cost / budget.cost_limit) * 100, 100)
}

const getMeterClass = (budget, type) => {
  const percentage = type === 'tokens' ? getTokenPercentage(budget) : getCostPercentage(budget)
  if (percentage >= 100) return 'exceeded'
  if (percentage >= budget.alert_threshold) return 'warning'
  return 'normal'
}

const alertText = (alert) => {
  const metricLabel = alert.metric === 'tokens' ? 'Token' : 'Cost'
  const percentage = Math.round(alert.ratio * 100)

  if (alert.type === 'exceeded') {
    return `${metricLabel} exceeded by ${percentage}%`
  }
  return `${metricLabel} usage reached ${percentage}%`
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
    await fetchBudgets()
    showDeleteDialog.value = false
    budgetToDelete.value = null
  } catch (error) {
    console.error('Failed to delete budget:', error)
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
    } else {
      await axios.post(`${API_BASE}`, form)
    }

    closeModal()
    await fetchBudgets()
  } catch (error) {
    console.error('Failed to save budget:', error)
    errorMessage.value = 'Save failed: ' + (error.response?.data?.error || error.message)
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

onMounted(() => {
  fetchBudgets()
})
</script>

<style scoped>
/* 删除确认对话框样式 */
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
