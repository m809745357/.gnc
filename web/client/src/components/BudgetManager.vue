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
            <button
              @click="showCreateModal = true"
              class="relative px-5 py-2.5 text-sm font-mono rounded bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/30 hover:bg-[#00f0ff]/20 hover:border-[#00f0ff]/60 hover:shadow-[0_0_20px_rgba(0,240,255,0.3)] transition-all duration-300 overflow-hidden group"
            >
              <span class="relative z-10">+ NEW BUDGET</span>
            </button>
          </div>
        </div>
      </div>
    </header>

    <!-- 主内容区 -->
    <main class="relative z-10 max-w-7xl mx-auto px-6">
      <!-- Budget Status Overview -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div class="overview-card warning">
          <div class="overview-icon">⚠</div>
          <div class="overview-content">
            <div class="overview-label">EXCEEDED</div>
            <div class="overview-value">{{ exceededCount }}</div>
          </div>
        </div>

        <div class="overview-card alert">
          <div class="overview-icon">⚡</div>
          <div class="overview-content">
            <div class="overview-label">WARNINGS</div>
            <div class="overview-value">{{ warningCount }}</div>
          </div>
        </div>

        <div class="overview-card normal">
          <div class="overview-icon">✓</div>
          <div class="overview-content">
            <div class="overview-label">NORMAL</div>
            <div class="overview-value">{{ normalCount }}</div>
          </div>
        </div>

        <div class="overview-card total">
          <div class="overview-icon">∑</div>
          <div class="overview-content">
            <div class="overview-label">TOTAL BUDGETS</div>
            <div class="overview-value">{{ totalBudgets }}</div>
          </div>
        </div>
      </div>

      <!-- Empty State -->
      <div v-if="budgets.length === 0" class="flex flex-col items-center justify-center py-20">
        <div class="relative mb-6">
          <div class="absolute -inset-4 bg-[#00f0ff]/10 rounded-full blur-xl"></div>
          <div class="relative w-24 h-24 flex items-center justify-center bg-[#0d1525] border-2 border-dashed border-[#00f0ff]/30 rounded-full">
            <span class="text-4xl">◈</span>
          </div>
        </div>
        <h3 class="text-xl text-white font-mono mb-2">NO BUDGETS FOUND</h3>
        <p class="text-gray-500 font-mono text-sm mb-6">Click the button above to create your first budget</p>
      </div>

      <!-- Budget List -->
      <div v-else class="flex flex-col gap-4">
        <TransitionGroup name="list">
          <div
            v-for="budget in budgets"
            :key="budget.config_name"
            :class="['budget-item', getStatusClass(budget)]"
            style="animation-delay: calc(var(--index) * 50ms);"
            :style="{ '--index': budgets.indexOf(budget) }"
          >
            <div class="budget-status">
              <div :class="['status-indicator', budget.status]"></div>
            </div>

            <div class="budget-info">
              <div class="budget-header-row">
                <h3 class="budget-name">{{ budget.config_name }}</h3>
                <div class="budget-actions">
                  <button class="action-btn edit" @click="editBudget(budget)" title="EDIT">
                    ✎
                  </button>
                  <button class="action-btn delete" @click="deleteBudget(budget)" title="DELETE">
                    ×
                  </button>
                </div>
              </div>

              <div class="budget-period">
                PERIOD: <span>{{ periodLabel(budget.period) }}</span>
              </div>
            </div>

            <div class="budget-meters">
              <!-- Token 限制进度条 -->
              <div v-if="budget.token_limit" class="meter-row">
                <div class="meter-label">
                  <span>Tokens</span>
                  <span class="meter-values">
                    {{ formatNumber(budget.usage?.total_tokens || 0) }} /
                    {{ formatNumber(budget.token_limit) }}
                  </span>
                </div>
                <div class="meter-bar">
                  <div
                    :class="['meter-fill', getMeterClass(budget, 'tokens')]"
                    :style="{ width: getTokenPercentage(budget) + '%' }"
                  >
                    <div class="meter-glow"></div>
                  </div>
                  <div class="meter-markers">
                    <span
                      v-for="mark in [80, 100]"
                      :key="mark"
                      :class="['meter-marker', { active: getTokenPercentage(budget) >= mark }]"
                      :style="{ left: mark + '%' }"
                    ></span>
                  </div>
                </div>
              </div>

              <!-- Cost Limit Progress Bar -->
              <div v-if="budget.cost_limit" class="meter-row">
                <div class="meter-label">
                  <span>COST</span>
                  <span class="meter-values">
                    ${{ (budget.usage?.total_cost || 0).toFixed(2) }} /
                    ${{ budget.cost_limit.toFixed(2) }}
                  </span>
                </div>
                <div class="meter-bar">
                  <div
                    :class="['meter-fill', getMeterClass(budget, 'cost')]"
                    :style="{ width: getCostPercentage(budget) + '%' }"
                  >
                    <div class="meter-glow"></div>
                  </div>
                  <div class="meter-markers">
                    <span
                      v-for="mark in [80, 100]"
                      :key="mark"
                      :class="['meter-marker', { active: getCostPercentage(budget) >= mark }]"
                      :style="{ left: mark + '%' }"
                    ></span>
                  </div>
                </div>
              </div>
            </div>

            <div v-if="budget.alerts && budget.alerts.length > 0" class="budget-alerts">
              <div
                v-for="(alert, index) in budget.alerts"
                :key="index"
                :class="['alert-item', alert.type]"
              >
                <span class="alert-icon">
                  {{ alert.type === 'exceeded' ? '⚠' : '⚡' }}
                </span>
                <span class="alert-text">
                  {{ alertText(alert) }}
                </span>
              </div>
            </div>

            <div class="budget-toggle">
              <label class="toggle-label">
                <input
                  type="checkbox"
                  v-model="budget.is_enabled"
                  @change="toggleBudget(budget)"
                >
                <span class="toggle-slider"></span>
                <span class="toggle-text">{{ budget.is_enabled ? 'ENABLED' : 'DISABLED' }}</span>
              </label>
            </div>
          </div>
        </TransitionGroup>
      </div>
    </main>

    <!-- 创建/编辑预算模态框 -->
    <Transition
      enter-active-class="transition ease-out duration-200"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition ease-in duration-150"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div v-if="showCreateModal || editingBudget" class="fixed inset-0 z-50 flex items-center justify-center" @click.self="closeModal">
        <div class="absolute inset-0 bg-black/80 backdrop-blur-sm"></div>

        <Transition
          enter-active-class="transition ease-out duration-200"
          enter-from-class="opacity-0 scale-95"
          enter-to-class="opacity-100 scale-100"
          leave-active-class="transition ease-in duration-150"
          leave-from-class="opacity-100 scale-100"
          leave-to-class="opacity-0 scale-95"
        >
          <div v-if="showCreateModal || editingBudget" class="relative bg-[#0d1525]/95 backdrop-blur-xl rounded-lg border border-[#00f0ff]/30 w-full max-w-lg mx-4 shadow-2xl overflow-hidden">
            <!-- 顶部装饰线 -->
            <div class="h-[2px] bg-gradient-to-r from-transparent via-[#00f0ff] to-transparent"></div>

            <!-- Header -->
            <div class="px-6 py-4 border-b border-[#00f0ff]/10 flex justify-between items-center">
              <h2 class="text-lg font-semibold text-white font-mono tracking-wide">
                {{ editingBudget ? 'EDIT BUDGET' : 'CREATE BUDGET' }}
              </h2>
              <button @click="closeModal" class="text-gray-400 hover:text-[#00f0ff] transition-colors p-2">
                ✕
              </button>
            </div>

            <!-- Form Content -->
            <form @submit.prevent="saveBudget" class="p-6 space-y-4">
              <div>
                <label class="block text-sm font-mono mb-2 text-[#00f0ff]/80 flex items-center gap-2">
                  <span class="text-[#00f0ff]">&gt;</span>
                  CONFIG NAME
                </label>
                <select v-model="formData.config_name" class="w-full px-4 py-3 bg-[#0a0e27] border border-[#00f0ff]/20 rounded-lg focus:border-[#00f0ff] focus:outline-none text-white font-mono transition-colors" required :disabled="editingBudget">
                  <option value="">SELECT CONFIG</option>
                  <option v-for="config in availableConfigs" :key="config" :value="config">
                    {{ config }}
                  </option>
                </select>
              </div>

              <div>
                <label class="block text-sm font-mono mb-2 text-[#00f0ff]/80 flex items-center gap-2">
                  <span class="text-[#00f0ff]">&gt;</span>
                  PERIOD
                </label>
                <select v-model="formData.period" class="w-full px-4 py-3 bg-[#0a0e27] border border-[#00f0ff]/20 rounded-lg focus:border-[#00f0ff] focus:outline-none text-white font-mono transition-colors" required>
                  <option value="daily">DAILY</option>
                  <option value="weekly">WEEKLY</option>
                  <option value="monthly">MONTHLY</option>
                </select>
              </div>

              <div class="grid grid-cols-2 gap-4">
                <div>
                  <label class="block text-sm font-mono mb-2 text-[#00f0ff]/80 flex items-center gap-2">
                    <span class="text-[#00f0ff]">&gt;</span>
                    TOKEN LIMIT
                  </label>
                  <input
                    type="number"
                    v-model.number="formData.token_limit"
                    class="w-full px-4 py-3 bg-[#0a0e27] border border-[#00f0ff]/20 rounded-lg focus:border-[#00f0ff] focus:outline-none text-white font-mono placeholder-gray-600 transition-colors"
                    placeholder="E.G. 100000"
                    min="0"
                  >
                </div>

                <div>
                  <label class="block text-sm font-mono mb-2 text-[#00f0ff]/80 flex items-center gap-2">
                    <span class="text-[#00f0ff]">&gt;</span>
                    COST LIMIT ($)
                  </label>
                  <input
                    type="number"
                    v-model.number="formData.cost_limit"
                    class="w-full px-4 py-3 bg-[#0a0e27] border border-[#00f0ff]/20 rounded-lg focus:border-[#00f0ff] focus:outline-none text-white font-mono placeholder-gray-600 transition-colors"
                    placeholder="E.G. 1.00"
                    min="0"
                    step="0.01"
                  >
                </div>
              </div>

              <div>
                <label class="block text-sm font-mono mb-2 text-[#00f0ff]/80 flex items-center gap-2">
                  <span class="text-[#00f0ff]">&gt;</span>
                  ALERT THRESHOLD: {{ formData.alert_threshold }}%
                </label>
                <input
                  type="range"
                  v-model.number="formData.alert_threshold"
                  min="50"
                  max="95"
                  step="5"
                  class="w-full h-2 bg-[#00f0ff]/10 rounded-lg appearance-none cursor-pointer accent-[#00f0ff]"
                >
              </div>

              <!-- Error Message -->
              <div v-if="errorMessage" class="flex items-center gap-2 p-3 bg-red-500/10 border border-red-500/30 rounded-lg">
                <span class="text-red-500">✕</span>
                <span class="text-red-400 font-mono text-sm">{{ errorMessage }}</span>
              </div>
            </form>

            <!-- Footer Buttons -->
            <div class="px-6 py-4 border-t border-[#00f0ff]/10 flex justify-end gap-3">
              <button
                type="button"
                @click="closeModal"
                class="relative px-5 py-2.5 text-sm font-mono rounded bg-white/5 text-gray-300 border border-gray-600/30 hover:bg-white/10 hover:border-gray-400/50 transition-all duration-300"
              >
                <span class="relative z-10">CANCEL</span>
              </button>
              <button
                type="submit"
                @click.prevent="saveBudget"
                class="relative px-5 py-2.5 text-sm font-mono rounded bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/30 hover:bg-[#00f0ff]/20 hover:border-[#00f0ff]/60 hover:shadow-[0_0_20px_rgba(0,240,255,0.3)] transition-all duration-300"
              >
                <span class="relative z-10">{{ editingBudget ? 'UPDATE' : 'CREATE' }}</span>
              </button>
            </div>

            <!-- 底部装饰线 -->
            <div class="h-[2px] bg-gradient-to-r from-transparent via-[#00f0ff]/50 to-transparent"></div>
          </div>
        </Transition>
      </div>
    </Transition>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import axios from 'axios'

const API_BASE = '/api/budgets'

const budgets = ref([])
const showCreateModal = ref(false)
const editingBudget = ref(null)
const availableConfigs = ref(['glm-pro', 'glm-flash', 'glm-4.7'])
const errorMessage = ref('')

const formData = ref({
  config_name: '',
  period: 'daily',
  token_limit: null,
  cost_limit: null,
  alert_threshold: 80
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
      budget.usage = status.usage
      budget.alerts = status.alerts
      budget.status = determineStatus(status)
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

const deleteBudget = async (budget) => {
  if (!confirm(`Are you sure you want to delete the budget for ${budget.config_name}?`)) return

  try {
    await axios.delete(`${API_BASE}/${budget.config_name}`)
    await fetchBudgets()
  } catch (error) {
    console.error('Failed to delete budget:', error)
  }
}

const saveBudget = async () => {
  errorMessage.value = ''

  // Validate at least one limit is set
  if (!formData.value.token_limit && !formData.value.cost_limit) {
    errorMessage.value = 'Please set a Token limit or Cost limit'
    return
  }

  try {
    if (editingBudget.value) {
      await axios.put(`${API_BASE}/${editingBudget.value.config_name}`, formData.value)
    } else {
      await axios.post(`${API_BASE}`, formData.value)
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
/* 概览卡片 */
.overview-card {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 1rem;
  background: rgba(13, 21, 37, 0.8);
  border: 1px solid rgba(0, 240, 255, 0.1);
  backdrop-filter: blur(10px);
  border-radius: 0.5rem;
  transition: all 0.3s ease;
}

.overview-card:hover {
  border-color: rgba(0, 240, 255, 0.2);
}

.overview-icon {
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.5rem;
  background: rgba(0, 240, 255, 0.1);
  border: 1px solid rgba(0, 240, 255, 0.3);
  border-radius: 50%;
}

.overview-icon.warning {
  color: #ff9f1c;
  border-color: #ff9f1c;
  background: rgba(255, 159, 28, 0.1);
}

.overview-icon.alert {
  color: #ffd60a;
  border-color: #ffd60a;
  background: rgba(255, 214, 10, 0.1);
}

.overview-icon.normal {
  color: #00f0ff;
  border-color: #00f0ff;
}

.overview-icon.total {
  color: #6b7280;
  border-color: #6b7280;
}

.overview-value {
  font-family: 'Orbitron', sans-serif;
  font-size: 1.5rem;
  font-weight: 700;
  color: #ffffff;
}

.overview-label {
  font-size: 0.75rem;
  color: #6b7280;
  text-transform: uppercase;
  letter-spacing: 0.1em;
}

/* 预算列表项 */
.budget-item {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 1rem;
  padding: 1.5rem;
  background: rgba(13, 21, 37, 0.8);
  border: 1px solid rgba(0, 240, 255, 0.1);
  backdrop-filter: blur(10px);
  border-radius: 0.75rem;
  transition: all 0.3s ease;
  position: relative;
  overflow: hidden;
}

.budget-item::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  width: 3px;
  height: 100%;
  background: #00f0ff;
  opacity: 0.3;
  transition: opacity 0.3s ease;
}

.budget-item.warning::before { background: #ffd60a; }
.budget-item.exceeded::before { background: #ff9f1c; }
.budget-item.disabled::before { background: #6b7280; opacity: 0.2; }

.budget-item:hover {
  border-color: rgba(0, 240, 255, 0.3);
  transform: translateX(5px);
}

.budget-item:hover::before {
  opacity: 1;
}

.budget-status {
  display: flex;
  align-items: flex-start;
  padding-top: 0.5rem;
}

.status-indicator {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  position: relative;
}

.status-indicator::after {
  content: '';
  position: absolute;
  top: 50%;
  left: 50%;
  width: 20px;
  height: 20px;
  background: inherit;
  border-radius: 50%;
  transform: translate(-50%, -50%);
  opacity: 0.3;
  animation: ping 2s ease-out infinite;
}

@keyframes ping {
  0% { transform: translate(-50%, -50%) scale(0.5); opacity: 0.5; }
  100% { transform: translate(-50%, -50%) scale(1.5); opacity: 0; }
}

.status-indicator.normal { background: #00f0ff; }
.status-indicator.warning { background: #ffd60a; }
.status-indicator.exceeded { background: #ff9f1c; animation: ping 1s ease-out infinite; }
.status-indicator.disabled { background: #6b7280; }
.status-indicator.disabled::after { animation: none; }

.budget-info {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.budget-header-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.budget-name {
  font-family: 'Orbitron', sans-serif;
  font-size: 1.125rem;
  font-weight: 700;
  color: #ffffff;
}

.budget-actions {
  display: flex;
  gap: 0.5rem;
}

.action-btn {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 240, 255, 0.05);
  border: 1px solid rgba(0, 240, 255, 0.2);
  color: #6b7280;
  cursor: pointer;
  transition: all 0.3s ease;
  font-size: 1rem;
}

.action-btn:hover {
  background: rgba(0, 240, 255, 0.1);
  border-color: #00f0ff;
  color: #00f0ff;
}

.action-btn.delete:hover {
  background: rgba(255, 159, 28, 0.1);
  border-color: #ff9f1c;
  color: #ff9f1c;
}

.budget-period {
  font-size: 0.75rem;
  color: #6b7280;
}

.budget-period span {
  color: #00f0ff;
}

.budget-meters {
  grid-column: 2;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin-top: 0.5rem;
}

.meter-row {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.meter-label {
  display: flex;
  justify-content: space-between;
  font-size: 0.75rem;
  color: #6b7280;
}

.meter-values {
  font-variant-numeric: tabular-nums;
  color: #ffffff;
}

.meter-bar {
  position: relative;
  height: 24px;
  background: rgba(0, 240, 255, 0.05);
  border: 1px solid rgba(0, 240, 255, 0.1);
  border-radius: 0.25rem;
  overflow: hidden;
}

.meter-fill {
  height: 100%;
  transition: width 0.5s ease;
  position: relative;
}

.meter-fill.normal {
  background: linear-gradient(90deg, rgba(0, 240, 255, 0.5), #00f0ff);
}

.meter-fill.warning {
  background: linear-gradient(90deg, rgba(255, 214, 10, 0.5), #ffd60a);
}

.meter-fill.exceeded {
  background: linear-gradient(90deg, rgba(255, 159, 28, 0.5), #ff9f1c);
  animation: exceededPulse 1s ease-in-out infinite;
}

@keyframes exceededPulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.7; }
}

.meter-glow {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: inherit;
  filter: blur(10px);
  opacity: 0.5;
}

.meter-markers {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  pointer-events: none;
}

.meter-marker {
  position: absolute;
  top: 0;
  width: 1px;
  height: 100%;
  background: rgba(0, 240, 255, 0.2);
  transform: translateX(-50%);
}

.meter-marker.active {
  background: rgba(255, 159, 28, 0.5);
}

.budget-alerts {
  grid-column: 2;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin-top: 0.5rem;
}

.alert-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 0.75rem;
  border-radius: 0.25rem;
  font-size: 0.75rem;
}

.alert-item.exceeded {
  background: rgba(255, 159, 28, 0.1);
  border: 1px solid rgba(255, 159, 28, 0.3);
  color: #ff9f1c;
}

.alert-item.warning {
  background: rgba(255, 214, 10, 0.1);
  border: 1px solid rgba(255, 214, 10, 0.3);
  color: #ffd60a;
}

.alert-icon {
  font-size: 1rem;
}

.budget-toggle {
  grid-column: 2;
  margin-top: 0.5rem;
}

.toggle-label {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  cursor: pointer;
  font-size: 0.875rem;
}

.toggle-slider {
  position: relative;
  width: 44px;
  height: 24px;
  background: rgba(0, 240, 255, 0.1);
  border: 1px solid rgba(0, 240, 255, 0.3);
  border-radius: 12px;
  transition: all 0.3s ease;
}

.toggle-slider::before {
  content: '';
  position: absolute;
  top: 2px;
  left: 2px;
  width: 18px;
  height: 18px;
  background: #6b7280;
  border-radius: 50%;
  transition: all 0.3s ease;
}

input:checked + .toggle-slider {
  background: rgba(0, 240, 255, 0.2);
  border-color: #00f0ff;
}

input:checked + .toggle-slider::before {
  left: 22px;
  background: #00f0ff;
}

.toggle-text {
  color: #6b7280;
}

input:checked ~ .toggle-text {
  color: #00f0ff;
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
