<template>
  <div class="budget-summary-card">
    <div class="card-header">
      <span class="card-icon">◈</span>
      <h3 class="card-title">预算状态</h3>
    </div>

    <div v-if="loading" class="card-loading">
      <div class="loading-spinner"></div>
    </div>

    <div v-else-if="budgetStatuses.length === 0" class="card-empty">
      <div class="empty-icon">∑</div>
      <div class="empty-text">暂无预算配置</div>
      <RouterLink to="/budgets" class="empty-link">
        创建预算
      </RouterLink>
    </div>

    <div v-else class="card-content">
      <!-- 状态概览 -->
      <div class="status-overview">
        <div
          v-for="(status, index) in statusSummary"
          :key="index"
          :class="['status-item', status.type]"
        >
          <span class="status-dot"></span>
          <span class="status-label">{{ status.label }}</span>
          <span class="status-count">{{ status.count }}</span>
        </div>
      </div>

      <!-- 告警列表 -->
      <div v-if="alerts.length > 0" class="alerts-list">
        <div class="alerts-header">
          <span class="alerts-icon">⚠</span>
          <span class="alerts-title">活跃告警</span>
        </div>
        <div class="alerts-items">
          <div
            v-for="(alert, index) in alerts.slice(0, 3)"
            :key="index"
            :class="['alert-item', alert.type]"
          >
            <span class="alert-config">{{ alert.config_name }}</span>
            <span class="alert-message">{{ alert.message }}</span>
          </div>
        </div>
      </div>

      <!-- 查看详情链接 -->
      <RouterLink to="/budgets" class="card-link">
        查看详情 →
      </RouterLink>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import axios from 'axios'

const loading = ref(true)
const budgetStatuses = ref([])

const statusSummary = computed(() => {
  const summary = [
    { type: 'exceeded', label: '超限', count: 0 },
    { type: 'warning', label: '告警', count: 0 },
    { type: 'normal', label: '正常', count: 0 }
  ]

  budgetStatuses.value.forEach(status => {
    if (status.alerts?.some(a => a.type === 'exceeded')) {
      summary[0].count++
    } else if (status.alerts?.some(a => a.type === 'warning')) {
      summary[1].count++
    } else {
      summary[2].count++
    }
  })

  return summary
})

const alerts = computed(() => {
  const allAlerts = []

  budgetStatuses.value.forEach(status => {
    status.alerts?.forEach(alert => {
      const metricLabel = alert.metric === 'tokens' ? 'Token' : '费用'
      const percentage = Math.round(alert.ratio * 100)

      allAlerts.push({
        config_name: status.config_name,
        type: alert.type,
        message: alert.type === 'exceeded'
          ? `${metricLabel}超限 ${percentage}%`
          : `${metricLabel}达 ${percentage}%`
      })
    })
  })

  return allAlerts.sort((a, b) => {
    if (a.type === 'exceeded' && b.type !== 'exceeded') return -1
    if (a.type !== 'exceeded' && b.type === 'exceeded') return 1
    return 0
  })
})

const fetchBudgetStatuses = async () => {
  try {
    const response = await axios.get('/api/budgets/check/all')
    budgetStatuses.value = response.data.filter(s => s.has_budget)
  } catch (error) {
    console.error('Failed to fetch budget statuses:', error)
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  fetchBudgetStatuses()
})
</script>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;700&family=Orbitron:wght@400;700&display=swap');

.budget-summary-card {
  background: rgba(10, 14, 23, 0.9);
  border: 1px solid rgba(0, 245, 212, 0.1);
  backdrop-filter: blur(10px);
  border-radius: 8px;
  overflow: hidden;
  font-family: 'JetBrains Mono', monospace;
}

.card-header {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 1rem;
  border-bottom: 1px solid rgba(0, 245, 212, 0.1);
}

.card-icon {
  font-size: 1.25rem;
  color: #00f5d4;
  animation: rotate 10s linear infinite;
}

@keyframes rotate {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.card-title {
  font-family: 'Orbitron', sans-serif;
  font-size: 0.875rem;
  font-weight: 700;
  color: #00f5d4;
  text-transform: uppercase;
  letter-spacing: 0.1em;
}

.card-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 3rem 1rem;
}

.loading-spinner {
  width: 32px;
  height: 32px;
  border: 2px solid rgba(0, 245, 212, 0.1);
  border-top-color: #00f5d4;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.card-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 2rem 1rem;
  text-align: center;
}

.empty-icon {
  font-size: 2rem;
  color: rgba(0, 245, 212, 0.3);
  margin-bottom: 0.5rem;
}

.empty-text {
  font-size: 0.875rem;
  color: #6b7280;
  margin-bottom: 1rem;
}

.empty-link {
  font-size: 0.75rem;
  color: #00f5d4;
  text-decoration: none;
  padding: 0.5rem 1rem;
  border: 1px solid rgba(0, 245, 212, 0.3);
  border-radius: 4px;
  transition: all 0.3s ease;
}

.empty-link:hover {
  background: rgba(0, 245, 212, 0.1);
  border-color: #00f5d4;
}

.card-content {
  padding: 1rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.status-overview {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.5rem;
}

.status-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
  padding: 0.75rem 0.5rem;
  border-radius: 4px;
  background: rgba(0, 245, 212, 0.03);
  border: 1px solid rgba(0, 245, 212, 0.1);
}

.status-item.exceeded {
  background: rgba(255, 159, 28, 0.05);
  border-color: rgba(255, 159, 28, 0.2);
}

.status-item.warning {
  background: rgba(255, 214, 10, 0.05);
  border-color: rgba(255, 214, 10, 0.2);
}

.status-item.normal {
  background: rgba(0, 245, 212, 0.05);
  border-color: rgba(0, 245, 212, 0.2);
}

.status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: currentColor;
}

.status-item.exceeded .status-dot { color: #ff9f1c; animation: pulse 2s ease-in-out infinite; }
.status-item.warning .status-dot { color: #ffd60a; }
.status-item.normal .status-dot { color: #00f5d4; }

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
}

.status-label {
  font-size: 0.625rem;
  color: #6b7280;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.status-count {
  font-family: 'Orbitron', sans-serif;
  font-size: 1.25rem;
  font-weight: 700;
}

.status-item.exceeded .status-count { color: #ff9f1c; }
.status-item.warning .status-count { color: #ffd60a; }
.status-item.normal .status-count { color: #00f5d4; }

.alerts-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.alerts-header {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem;
  background: rgba(255, 159, 28, 0.05);
  border: 1px solid rgba(255, 159, 28, 0.2);
  border-radius: 4px;
}

.alerts-icon {
  font-size: 1rem;
}

.alerts-title {
  font-size: 0.75rem;
  color: #ff9f1c;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.alerts-items {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.alert-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.5rem 0.75rem;
  border-radius: 4px;
  font-size: 0.75rem;
}

.alert-item.exceeded {
  background: rgba(255, 159, 28, 0.05);
  border-left: 2px solid #ff9f1c;
}

.alert-item.warning {
  background: rgba(255, 214, 10, 0.05);
  border-left: 2px solid #ffd60a;
}

.alert-config {
  font-weight: 700;
  color: #e8eaed;
}

.alert-item.exceeded .alert-config { color: #ff9f1c; }
.alert-item.warning .alert-config { color: #ffd60a; }

.alert-message {
  color: #6b7280;
}

.card-link {
  text-align: center;
  padding: 0.75rem;
  background: rgba(0, 245, 212, 0.05);
  border: 1px solid rgba(0, 245, 212, 0.2);
  border-radius: 4px;
  font-size: 0.75rem;
  color: #00f5d4;
  text-decoration: none;
  transition: all 0.3s ease;
}

.card-link:hover {
  background: rgba(0, 245, 212, 0.1);
  border-color: #00f5d4;
  box-shadow: 0 0 10px rgba(0, 245, 212, 0.2);
}
</style>
