<template>
  <div class="business-showcase-page">
    <!-- Header -->
    <header class="showcase-header">
      <h1 class="showcase-title">GNC Business Components</h1>
      <p class="showcase-subtitle">业务组件展示 - Business Component Showcase</p>
      <div class="showcase-meta">
        <Badge variant="primary" dot>3 Components</Badge>
        <Badge variant="success">Production Ready</Badge>
      </div>
    </header>

    <!-- Theme Switcher -->
    <div class="showcase-controls">
      <label>Theme: </label>
      <select v-model="currentTheme" @change="changeTheme" class="theme-select">
        <option value="default">🌌 Sci-Fi Dark</option>
        <option value="light">☀️ Light Mode</option>
        <option value="purple">🟣 Purple Creative</option>
      </select>
      <Button @click="goToBaseShowcase" variant="secondary" size="sm">
        ← Base Components
      </Button>
    </div>

    <!-- Budget Overview Section -->
    <section class="showcase-section">
      <h2 class="section-title">BudgetOverview 预算概览</h2>
      <div class="demo-card">
        <h3>Component Usage 组件用法</h3>
        <p class="demo-description">
          显示预算统计概览，包括超量、警告、正常和总预算数量。
          自动根据传入的预算列表计算各状态数量。
        </p>
        <div class="demo-code">
          <code>
            &lt;BudgetOverview :budgets="budgets" /&gt;
          </code>
        </div>

        <Divider text="Live Demo" />

        <div class="demo-content">
          <BudgetOverview :budgets="demoBudgets" />
        </div>

        <div class="demo-actions">
          <Button @click="randomizeBudgets" variant="ghost" size="sm">
            🎲 Randomize Data
          </Button>
        </div>
      </div>
    </section>

    <!-- Budget List Item Section -->
    <section class="showcase-section">
      <h2 class="section-title">BudgetListItem 预算列表项</h2>
      <div class="demo-card">
        <h3>Component Usage 组件用法</h3>
        <p class="demo-description">
          单个预算项的完整展示，包括状态指示器、进度条、警告信息和启用开关。
          支持编辑、删除和切换启用状态操作。
        </p>
        <div class="demo-code">
          <code>
            &lt;BudgetListItem
            <br />&nbsp;&nbsp;:budget="budget"
            <br />&nbsp;&nbsp;@edit="handleEdit"
            <br />&nbsp;&nbsp;@delete="handleDelete"
            <br />&nbsp;&nbsp;@toggle="handleToggle"
            <br />/&gt;
          </code>
        </div>

        <Divider text="Live Demo" />

        <div class="demo-content">
          <BudgetListItem
            :budget="demoBudgetItem"
            @edit="handleBudgetEdit"
            @delete="handleBudgetDelete"
            @toggle="handleBudgetToggle"
          />
        </div>

        <div class="demo-actions">
          <Button @click="cycleBudgetStatus" variant="ghost" size="sm">
            🔄 Cycle Status
          </Button>
        </div>
      </div>
    </section>

    <!-- Budget Form Section -->
    <section class="showcase-section">
      <h2 class="section-title">BudgetForm 预算表单</h2>
      <div class="demo-card">
        <h3>Component Usage 组件用法</h3>
        <p class="demo-description">
          预算创建和编辑表单，包含配置选择、周期设置、限制配置和阈值滑块。
          支持新增和编辑两种模式，自动验证输入。
        </p>
        <div class="demo-code">
          <code>
            &lt;BudgetForm
            <br />&nbsp;&nbsp;v-model="formData"
            <br />&nbsp;&nbsp;:configs="availableConfigs"
            <br />&nbsp;&nbsp;:is-edit="isEditMode"
            <br />&nbsp;&nbsp;@submit="handleSubmit"
            <br />/&gt;
          </code>
        </div>

        <Divider text="Live Demo" />

        <div class="demo-content">
          <BudgetForm
            v-model="demoBudgetForm"
            :configs="availableConfigs"
            :is-edit="false"
            @submit="handleBudgetSubmit"
            @cancel="handleBudgetCancel"
          />
        </div>
      </div>
    </section>

    <!-- Complete Example Section -->
    <section class="showcase-section">
      <h2 class="section-title">Complete Example 完整示例</h2>
      <div class="demo-card">
        <h3>Budget Manager Full Example</h3>
        <p class="demo-description">
          结合所有业务组件的完整预算管理界面示例。
        </p>

        <Divider />

        <div class="complete-demo">
          <div class="demo-header">
            <h4>Budget Manager Demo</h4>
            <Button @click="addNewBudget" variant="primary" size="sm">
              + Add Budget
            </Button>
          </div>

          <BudgetOverview :budgets="completeBudgets" />

          <EmptyState
            v-if="completeBudgets.length === 0"
            icon="◈"
            title="NO BUDGETS"
            description="Click the button above to add a budget"
          >
            <template #action>
              <Button @click="addNewBudget" variant="primary">
                Create First Budget
              </Button>
            </template>
          </EmptyState>

          <TransitionGroup v-else name="list" tag="div" class="budget-list">
            <BudgetListItem
              v-for="budget in completeBudgets"
              :key="budget.id"
              :budget="budget"
              @edit="editCompleteBudget"
              @delete="deleteCompleteBudget"
              @toggle="toggleCompleteBudget"
            />
          </TransitionGroup>
        </div>
      </div>
    </section>

    <!-- Props Documentation -->
    <section class="showcase-section">
      <h2 class="section-title">API Reference 接口文档</h2>
      <div class="component-grid">
        <!-- BudgetOverview Props -->
        <div class="api-card">
          <h3>BudgetOverview Props</h3>
          <table class="api-table">
            <thead>
              <tr>
                <th>Prop</th>
                <th>Type</th>
                <th>Default</th>
                <th>Description</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>budgets</td>
                <td>Array</td>
                <td>[]</td>
                <td>预算列表，自动计算各状态数量</td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- BudgetListItem Props -->
        <div class="api-card">
          <h3>BudgetListItem Props</h3>
          <table class="api-table">
            <thead>
              <tr>
                <th>Prop</th>
                <th>Type</th>
                <th>Default</th>
                <th>Description</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>budget</td>
                <td>Object</td>
                <td>required</td>
                <td>预算对象（含 status, usage, alerts 等）</td>
              </tr>
            </tbody>
          </table>
          <h4>Events</h4>
          <table class="api-table">
            <tbody>
              <tr>
                <td>@edit</td>
                <td>(budget) => void</td>
                <td>点击编辑按钮时触发</td>
              </tr>
              <tr>
                <td>@delete</td>
                <td>(budget) => void</td>
                <td>点击删除按钮时触发</td>
              </tr>
              <tr>
                <td>@toggle</td>
                <td>(budget) => void</td>
                <td>切换启用状态时触发</td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- BudgetForm Props -->
        <div class="api-card">
          <h3>BudgetForm Props</h3>
          <table class="api-table">
            <thead>
              <tr>
                <th>Prop</th>
                <th>Type</th>
                <th>Default</th>
                <th>Description</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>modelValue</td>
                <td>Object</td>
                <td>{}</td>
                <td>表单数据对象</td>
              </tr>
              <tr>
                <td>configs</td>
                <td>Array</td>
                <td>[]</td>
                <td>可用配置列表</td>
              </tr>
              <tr>
                <td>isEdit</td>
                <td>Boolean</td>
                <td>false</td>
                <td>是否为编辑模式</td>
              </tr>
              <tr>
                <td>errorMessage</td>
                <td>String</td>
                <td>''</td>
                <td>错误提示信息</td>
              </tr>
            </tbody>
          </table>
          <h4>Events</h4>
          <table class="api-table">
            <tbody>
              <tr>
                <td>@submit</td>
                <td>(form) => void</td>
                <td>表单提交时触发</td>
              </tr>
              <tr>
                <td>@cancel</td>
                <td>() => void</td>
                <td>点击取消按钮时触发</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- Footer -->
    <footer class="showcase-footer">
      <Divider text="End of Business Showcase" dashed />
      <p class="footer-text">
        GNC Business Components © 2026 | Domain-Specific Components
      </p>
    </footer>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useTheme } from '@/composables/useTheme.js'
import Button from '../base/Button.vue'
import Badge from '../base/Badge.vue'
import Divider from '../base/Divider.vue'
import EmptyState from '../base/EmptyState.vue'
import BudgetOverview from '../business/BudgetOverview.vue'
import BudgetListItem from '../business/BudgetListItem.vue'
import BudgetForm from '../business/BudgetForm.vue'

const router = useRouter()
const { currentTheme, setTheme } = useTheme()

const availableConfigs = ['glm-pro', 'glm-flash', 'glm-4.7']

// Demo data for individual components
const demoBudgets = ref([
  { config_name: 'glm-pro', period: 'daily', status: 'normal', is_enabled: true },
  { config_name: 'glm-flash', period: 'daily', status: 'warning', is_enabled: true },
  { config_name: 'glm-4.7', period: 'daily', status: 'exceeded', is_enabled: false }
])

const demoBudgetItem = ref({
  config_name: 'glm-pro',
  period: 'daily',
  token_limit: 100000,
  cost_limit: 1.00,
  alert_threshold: 80,
  is_enabled: true,
  status: 'warning',
  usage: {
    total_tokens: 85000,
    total_cost: 0.85
  },
  alerts: [
    { type: 'warning', metric: 'tokens', ratio: 0.85 }
  ]
})

const demoBudgetForm = ref({
  config_name: '',
  period: 'daily',
  token_limit: null,
  cost_limit: null,
  alert_threshold: 80
})

// Complete example data
const completeBudgets = ref([
  {
    id: 1,
    config_name: 'glm-pro',
    period: 'daily',
    token_limit: 100000,
    cost_limit: 1.00,
    alert_threshold: 80,
    is_enabled: true,
    status: 'normal',
    usage: {
      total_tokens: 45000,
      total_cost: 0.45
    },
    alerts: []
  },
  {
    id: 2,
    config_name: 'glm-flash',
    period: 'daily',
    token_limit: 50000,
    cost_limit: 0.50,
    alert_threshold: 80,
    is_enabled: true,
    status: 'warning',
    usage: {
      total_tokens: 42000,
      total_cost: 0.42
    },
    alerts: [
      { type: 'warning', metric: 'tokens', ratio: 0.84 }
    ]
  }
])

const changeTheme = () => {
  setTheme(currentTheme.value)
}

const goToBaseShowcase = () => {
  router.push('/design')
}

// Demo handlers
const randomizeBudgets = () => {
  const statuses = ['normal', 'warning', 'exceeded']
  demoBudgets.value = demoBudgets.value.map(b => ({
    ...b,
    status: statuses[Math.floor(Math.random() * statuses.length)]
  }))
}

const cycleBudgetStatus = () => {
  const statuses = ['normal', 'warning', 'exceeded', 'disabled']
  const currentIndex = statuses.indexOf(demoBudgetItem.value.status)
  const nextIndex = (currentIndex + 1) % statuses.length
  demoBudgetItem.value.status = statuses[nextIndex]

  // Update usage based on status
  const percentageMap = { normal: 0.45, warning: 0.85, exceeded: 1.05, disabled: 0 }
  const percentage = percentageMap[statuses[nextIndex]]
  demoBudgetItem.value.usage = {
    total_tokens: Math.floor(100000 * percentage),
    total_cost: parseFloat((1.00 * percentage).toFixed(2))
  }

  // Update alerts
  demoBudgetItem.value.alerts = []
  if (nextIndex === 1) {
    demoBudgetItem.value.alerts.push({ type: 'warning', metric: 'tokens', ratio: percentage })
  } else if (nextIndex === 2) {
    demoBudgetItem.value.alerts.push({ type: 'exceeded', metric: 'tokens', ratio: percentage })
  }
}

const handleBudgetEdit = (budget) => {
  console.log('Edit budget:', budget)
}

const handleBudgetDelete = (budget) => {
  console.log('Delete budget:', budget)
}

const handleBudgetToggle = (budget) => {
  console.log('Toggle budget:', budget)
}

const handleBudgetSubmit = (form) => {
  console.log('Submit budget:', form)
}

const handleBudgetCancel = () => {
  console.log('Cancel budget form')
}

// Complete example handlers
const addNewBudget = () => {
  const newId = Math.max(...completeBudgets.value.map(b => b.id), 0) + 1
  completeBudgets.value.push({
    id: newId,
    config_name: availableConfigs[Math.floor(Math.random() * availableConfigs.length)],
    period: 'daily',
    token_limit: 100000,
    cost_limit: 1.00,
    alert_threshold: 80,
    is_enabled: true,
    status: 'normal',
    usage: {
      total_tokens: Math.floor(Math.random() * 50000),
      total_cost: parseFloat((Math.random() * 0.5).toFixed(2))
    },
    alerts: []
  })
}

const editCompleteBudget = (budget) => {
  console.log('Edit:', budget)
}

const deleteCompleteBudget = (budget) => {
  completeBudgets.value = completeBudgets.value.filter(b => b.id !== budget.id)
}

const toggleCompleteBudget = (budget) => {
  const index = completeBudgets.value.findIndex(b => b.id === budget.id)
  if (index !== -1) {
    completeBudgets.value[index].is_enabled = budget.is_enabled
  }
}
</script>

<style scoped>
.business-showcase-page {
  max-width: 1400px;
  margin: 0 auto;
  padding: var(--gnc-spacing-8);
  font-family: var(--gnc-font-mono);
}

.showcase-header {
  text-align: center;
  margin-bottom: var(--gnc-spacing-12);
  padding: var(--gnc-spacing-8);
  background: var(--gnc-bg-secondary);
  border: 1px solid var(--gnc-border-default);
  border-radius: var(--gnc-radius-lg);
  position: relative;
  overflow: hidden;
}

.showcase-header::before {
  content: '';
  position: absolute;
  inset: 0;
  background: repeating-linear-gradient(
    0deg,
    transparent,
    transparent 1px,
    rgba(168, 85, 247, 0.03) 1px,
    rgba(168, 85, 247, 0.03) 2px
  );
  background-size: 100% 4px;
  animation: header-scan 20s linear infinite;
  pointer-events: none;
}

@keyframes header-scan {
  0% { transform: translateY(-100%); }
  100% { transform: translateY(100%); }
}

.showcase-title {
  font-family: var(--gnc-font-display);
  font-size: var(--gnc-text-4xl);
  font-weight: var(--gnc-font-extrabold);
  color: #a855f7;
  margin: 0 0 var(--gnc-spacing-2) 0;
  text-transform: uppercase;
  letter-spacing: var(--gnc-tracking-wider);
  text-shadow: 0 0 20px rgba(168, 85, 247, 0.5),
               0 0 40px rgba(168, 85, 247, 0.2);
  position: relative;
  z-index: 1;
}

.showcase-subtitle {
  font-size: var(--gnc-text-lg);
  color: var(--gnc-text-secondary);
  margin: 0 0 var(--gnc-spacing-4) 0;
  position: relative;
  z-index: 1;
}

.showcase-meta {
  display: flex;
  gap: var(--gnc-spacing-3);
  justify-content: center;
}

.showcase-controls {
  display: flex;
  align-items: center;
  gap: var(--gnc-spacing-4);
  margin-bottom: var(--gnc-spacing-8);
  padding: var(--gnc-spacing-4);
  background: var(--gnc-bg-secondary);
  border: 1px solid var(--gnc-border-default);
  border-radius: var(--gnc-radius-base);
  justify-content: center;
}

.theme-select {
  padding: var(--gnc-spacing-2) var(--gnc-spacing-4);
  font-family: var(--gnc-font-mono);
  font-size: var(--gnc-text-sm);
  color: var(--gnc-text-primary);
  background-color: var(--gnc-bg-primary);
  border: 1px solid var(--gnc-border-default);
  border-radius: var(--gnc-radius-base);
  cursor: pointer;
}

.showcase-section {
  margin-bottom: var(--gnc-spacing-12);
}

.section-title {
  font-family: var(--gnc-font-display);
  font-size: var(--gnc-text-2xl);
  font-weight: var(--gnc-font-bold);
  color: var(--gnc-text-primary);
  margin: 0 0 var(--gnc-spacing-6) 0;
  text-transform: uppercase;
  letter-spacing: var(--gnc-tracking-wide);
  border-bottom: 1px solid var(--gnc-border-subtle);
  padding-bottom: var(--gnc-spacing-3);
}

.demo-card {
  background-color: var(--gnc-bg-secondary);
  border: 1px solid var(--gnc-border-default);
  border-radius: var(--gnc-radius-lg);
  padding: var(--gnc-spacing-6);
  transition: all var(--gnc-duration-base) var(--gnc-ease-default);
}

.demo-card:hover {
  border-color: #a855f7;
  box-shadow: 0 0 20px rgba(168, 85, 247, 0.15);
}

.demo-card h3 {
  font-size: var(--gnc-text-xl);
  font-weight: var(--gnc-font-semibold);
  color: #a855f7;
  margin: 0 0 var(--gnc-spacing-3) 0;
  text-transform: uppercase;
  letter-spacing: var(--gnc-tracking-wide);
}

.demo-description {
  color: var(--gnc-text-secondary);
  margin: var(--gnc-spacing-3) 0;
  line-height: 1.6;
}

.demo-code {
  background: var(--gnc-bg-primary);
  border: 1px solid var(--gnc-border-subtle);
  border-radius: var(--gnc-radius-base);
  padding: var(--gnc-spacing-4);
  margin: var(--gnc-spacing-4) 0;
  overflow-x: auto;
}

.demo-code code {
  font-family: 'JetBrains Mono', monospace;
  font-size: var(--gnc-text-sm);
  color: #a855f7;
  white-space: pre;
}

.demo-content {
  padding: var(--gnc-spacing-6) 0;
}

.demo-actions {
  display: flex;
  gap: var(--gnc-spacing-3);
  margin-top: var(--gnc-spacing-4);
  padding-top: var(--gnc-spacing-4);
  border-top: 1px solid var(--gnc-border-subtle);
}

.component-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
  gap: var(--gnc-spacing-6);
}

.api-card {
  background-color: var(--gnc-bg-secondary);
  border: 1px solid var(--gnc-border-default);
  border-radius: var(--gnc-radius-lg);
  padding: var(--gnc-spacing-6);
}

.api-card h3 {
  font-size: var(--gnc-text-lg);
  font-weight: var(--gnc-font-semibold);
  color: #a855f7;
  margin: 0 0 var(--gnc-spacing-4) 0;
}

.api-card h4 {
  font-size: var(--gnc-text-base);
  font-weight: var(--gnc-font-semibold);
  color: var(--gnc-text-primary);
  margin: var(--gnc-spacing-6) 0 var(--gnc-spacing-3) 0;
}

.api-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--gnc-text-sm);
}

.api-table th,
.api-table td {
  padding: var(--gnc-spacing-2) var(--gnc-spacing-3);
  text-align: left;
  border-bottom: 1px solid var(--gnc-border-subtle);
}

.api-table th {
  background: var(--gnc-bg-primary);
  color: #a855f7;
  font-weight: var(--gnc-font-semibold);
}

.api-table td {
  color: var(--gnc-text-secondary);
}

.api-table code {
  font-family: 'JetBrains Mono', monospace;
  background: var(--gnc-bg-primary);
  padding: 0.125rem 0.25rem;
  border-radius: var(--gnc-radius-sm);
  font-size: var(--gnc-text-xs);
}

.complete-demo {
  background: var(--gnc-bg-primary);
  border: 1px solid var(--gnc-border-subtle);
  border-radius: var(--gnc-radius-base);
  padding: var(--gnc-spacing-6);
}

.demo-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: var(--gnc-spacing-6);
  padding-bottom: var(--gnc-spacing-4);
  border-bottom: 1px solid var(--gnc-border-subtle);
}

.demo-header h4 {
  font-size: var(--gnc-text-lg);
  font-weight: var(--gnc-font-semibold);
  color: var(--gnc-text-primary);
  margin: 0;
}

.budget-list {
  display: flex;
  flex-direction: column;
  gap: var(--gnc-spacing-4);
  margin-top: var(--gnc-spacing-6);
}

/* List transition */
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

.showcase-footer {
  margin-top: var(--gnc-spacing-16);
}

.footer-text {
  text-align: center;
  font-size: var(--gnc-text-sm);
  color: var(--gnc-text-muted);
  margin: 0;
}

@media (max-width: 768px) {
  .component-grid {
    grid-template-columns: 1fr;
  }

  .demo-header {
    flex-direction: column;
    gap: var(--gnc-spacing-3);
    align-items: flex-start;
  }

  .showcase-controls {
    flex-wrap: wrap;
  }
}
</style>
