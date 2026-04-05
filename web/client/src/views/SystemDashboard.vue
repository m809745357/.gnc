<template>
  <div class="dashboard-container">
    <!-- 动态网格背景 -->
    <div class="grid-background">
      <div class="grid-lines"></div>
      <div class="scan-line"></div>
    </div>

    <!-- 顶部标题区域 -->
    <header class="dashboard-header">
      <div class="header-content">
        <div class="header-left">
          <a href="/stats" @click.prevent="exitDashboard" class="back-btn">
            <span class="back-icon">←</span>
            <span class="back-text">EXIT</span>
          </a>
          <h1 class="title">
            <span class="title-icon">◈</span>
            GNC SYSTEM MONITOR
          </h1>
        </div>
        <div class="header-right">
          <div class="header-deco">
            <span class="status-dot"></span>
            <span class="status-text">LIVE</span>
          </div>
        </div>
      </div>
      <div class="header-line"></div>
    </header>

    <!-- Filter Control Bar -->
    <div class="control-bar">
      <div class="control-group">
        <label class="control-label">Time Range</label>
        <div class="time-selector">
          <button
            v-for="range in timeRanges"
            :key="range.value"
            :class="['time-btn', { active: selectedRange === range.value }]"
            @click="selectRange(range.value)"
          >
            {{ range.label }}
          </button>
        </div>
      </div>

      <div class="control-group">
        <label class="control-label">Workspace</label>
        <select v-model="selectedWorkspace" class="config-select">
          <option value="">All Workspaces</option>
          <option v-for="workspace in workspaces" :key="workspace.id" :value="workspace.id">
            {{ workspace.name || workspace.id }}
          </option>
        </select>
      </div>

      <div class="control-group">
        <label class="control-label">Config</label>
        <select v-model="selectedConfig" class="config-select">
          <option value="">All Configs</option>
          <option v-for="config in configs" :key="config" :value="config">
            {{ config }}
          </option>
        </select>
      </div>
    </div>

    <!-- System Overview -->
    <div class="system-overview">
      <!-- Token Statistics -->
      <div class="overview-card primary">
        <div class="card-deco">
          <div class="deco-corner top-left"></div>
          <div class="deco-corner top-right"></div>
          <div class="deco-corner bottom-left"></div>
          <div class="deco-corner bottom-right"></div>
        </div>
        <div class="card-icon">⚡</div>
        <div class="card-content">
          <div class="card-label">Total Tokens</div>
          <div class="card-value">
            <span class="value-number pulse-animation">{{ formatNumber(tokenStats.total_tokens || 0) }}</span>
          </div>
          <div class="card-trend trend-up">
            <span>↑</span>
            <span>Today's Usage</span>
          </div>
        </div>
      </div>

      <!-- Total Cost -->
      <div class="overview-card success">
        <div class="card-deco">
          <div class="deco-corner top-left"></div>
          <div class="deco-corner top-right"></div>
          <div class="deco-corner bottom-left"></div>
          <div class="deco-corner bottom-right"></div>
        </div>
        <div class="card-icon">💰</div>
        <div class="card-content">
          <div class="card-label">Total Cost</div>
          <div class="card-value">
            <span class="value-number">${{ (tokenStats.total_cost || 0).toFixed(2) }}</span>
          </div>
          <div class="card-trend trend-up">
            <span>↑</span>
            <span>Accumulated</span>
          </div>
        </div>
      </div>

      <!-- Config Count -->
      <div class="overview-card info">
        <div class="card-deco">
          <div class="deco-corner top-left"></div>
          <div class="deco-corner top-right"></div>
          <div class="deco-corner bottom-left"></div>
          <div class="deco-corner bottom-right"></div>
        </div>
        <div class="card-icon">⚙</div>
        <div class="card-content">
          <div class="card-label">Configs</div>
          <div class="card-value">
            <span class="value-number">{{ configStats.total }}</span>
          </div>
          <div class="card-trend trend-neutral">
            <span>●</span>
            <span>{{ configStats.default }} default</span>
          </div>
        </div>
      </div>

      <!-- Workspace Count -->
      <div class="overview-card warning">
        <div class="card-deco">
          <div class="deco-corner top-left"></div>
          <div class="deco-corner top-right"></div>
          <div class="deco-corner bottom-left"></div>
          <div class="deco-corner bottom-right"></div>
        </div>
        <div class="card-icon">📁</div>
        <div class="card-content">
          <div class="card-label">Workspaces</div>
          <div class="card-value">
            <span class="value-number">{{ workspaceStats.total }}</span>
          </div>
          <div class="card-trend trend-neutral">
            <span>●</span>
            <span>configured</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Budget Monitor -->
    <div class="budget-overview-section">
      <div class="section-header">
        <h2 class="section-title">
          <span class="title-line"></span>
          Budget Monitor
        </h2>
      </div>
      <div class="budget-cards">
        <div class="budget-status-card exceeded">
          <div class="status-icon">⚠</div>
          <div class="status-content">
            <div class="status-label">Exceeded</div>
            <div class="status-value">{{ budgetStats.exceeded }}</div>
          </div>
        </div>
        <div class="budget-status-card warning">
          <div class="status-icon">⚡</div>
          <div class="status-content">
            <div class="status-label">Warnings</div>
            <div class="status-value">{{ budgetStats.warning }}</div>
          </div>
        </div>
        <div class="budget-status-card normal">
          <div class="status-icon">✓</div>
          <div class="status-content">
            <div class="status-label">Normal</div>
            <div class="status-value">{{ budgetStats.normal }}</div>
          </div>
        </div>
        <div class="budget-status-card total">
          <div class="status-icon">∑</div>
          <div class="status-content">
            <div class="status-label">Total Budgets</div>
            <div class="status-value">{{ budgetStats.total }}</div>
          </div>
        </div>
      </div>
    </div>

    <!-- Chart Section -->
    <div class="chart-section">
      <div class="section-header">
        <h2 class="section-title">
          <span class="title-line"></span>
          {{ chartTitle }}
        </h2>
        <div class="chart-legend">
          <span class="legend-item">
            <span class="legend-dot tokens"></span>
            Tokens
          </span>
          <span class="legend-item">
            <span class="legend-dot cost"></span>
            Cost
          </span>
        </div>
      </div>

      <div class="chart-container">
        <div ref="trendChart" class="trend-chart"></div>
        <div class="chart-hint">
          <span class="hint-icon">👆</span>
          <span class="hint-text">{{ chartHint }}</span>
        </div>
      </div>
    </div>

    <!-- 趋势详情模态框 -->
    <TrendDetailModal
      :show="showTrendDetail"
      :selected-date="selectedTrendDate"
      title="Token Usage Details"
      @update:show="showTrendDetail = $event"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import * as echarts from 'echarts'
import axios from 'axios'
import TrendDetailModal from '@/components/business/TrendDetailModal.vue'

const API_BASE = '/api'
const router = useRouter()

// 趋势详情模态框
const showTrendDetail = ref(false)
const selectedTrendDate = ref('')

// 计算属性
const chartTitle = computed(() => {
  const titles = {
    today: "Today's Hourly Trend (0:00 - 23:00)",
    week: 'Weekly Token Usage Trend',
    month: 'Monthly Token Usage Trend'
  }
  return titles[selectedRange.value] || 'Token Usage Trend'
})

const chartHint = computed(() => {
  if (selectedRange.value === 'today') {
    return 'Click on any hour to view detailed records'
  }
  return 'Click on data points to view detailed records'
})

// 数据
const selectedRange = ref('today')
const selectedWorkspace = ref('')
const selectedConfig = ref('')
const workspaces = ref([])
const configs = ref([])
const loading = ref(false)
const timeRanges = [
  { label: 'Today', value: 'today' },
  { label: 'This Week', value: 'week' },
  { label: 'This Month', value: 'month' }
]

// 各类统计数据
const tokenStats = ref({
  total_tokens: 0,
  total_cost: 0,
  sessions: 0
})

const configStats = ref({
  total: 0,
  default: 0
})

const workspaceStats = ref({
  total: 0
})

const budgetStats = ref({
  total: 0,
  normal: 0,
  warning: 0,
  exceeded: 0
})

const trendChart = ref(null)
let chartInstance = null

// 方法
// 退出全屏并返回统计页面
const exitDashboard = async () => {
  try {
    // 退出全屏
    if (document.exitFullscreen) {
      await document.exitFullscreen();
    } else if (document.webkitExitFullscreen) {
      // Safari
      await document.webkitExitFullscreen();
    } else if (document.msExitFullscreen) {
      // IE11
      await document.msExitFullscreen();
    }
  } catch (error) {
    console.log('Exit fullscreen failed or was not in fullscreen:', error);
  }

  // 导航回 stats 页面
  router.push('/stats');
};

const selectRange = (range) => {
  selectedRange.value = range
  fetchTokenData()
}

const formatNumber = (num) => {
  if (!num) return '0'
  return num.toLocaleString()
}

// 获取配置统计
const fetchConfigStats = async () => {
  try {
    const res = await axios.get(`${API_BASE}/configs`)
    configStats.value.total = res.data.length
    configStats.value.default = res.data.filter(c => c.isDefault).length
    configs.value = res.data.map(c => c.name)
  } catch (error) {
    console.error('Failed to fetch config stats:', error)
  }
}

// 获取工作区统计
const fetchWorkspaceStats = async () => {
  try {
    const res = await axios.get(`${API_BASE}/workspaces`)
    workspaceStats.value.total = res.data.length
    workspaces.value = res.data
  } catch (error) {
    console.error('Failed to fetch workspace stats:', error)
  }
}

// 获取预算统计
const fetchBudgetStats = async () => {
  try {
    const res = await axios.get(`${API_BASE}/budgets`)
    const budgets = res.data || []

    budgetStats.value.total = budgets.length
    budgetStats.value.normal = 0
    budgetStats.value.warning = 0
    budgetStats.value.exceeded = 0

    // 检查每个预算的状态
    for (const budget of budgets) {
      if (!budget.is_enabled) continue

      try {
        const statusRes = await axios.get(`${API_BASE}/budgets/${budget.config_name}/check`)
        const alerts = statusRes.data.alerts || []

        const hasExceeded = alerts.some(a => a.type === 'exceeded')
        const hasWarning = alerts.some(a => a.type === 'warning')

        if (hasExceeded) {
          budgetStats.value.exceeded++
        } else if (hasWarning) {
          budgetStats.value.warning++
        } else {
          budgetStats.value.normal++
        }
      } catch (error) {
        // 状态检查失败，计入正常
        budgetStats.value.normal++
      }
    }
  } catch (error) {
    console.error('Failed to fetch budget stats:', error)
  }
}

// 获取 Token 数据
const fetchTokenData = async () => {
  try {
    loading.value = true

    // 构建通用筛选参数
    const baseParams = {
      days: getDaysFromRange(selectedRange.value)
    }
    if (selectedConfig.value) {
      baseParams.config_name = selectedConfig.value
    }
    if (selectedWorkspace.value) {
      baseParams.workspace_id = selectedWorkspace.value
    }

    // 获取汇总数据（应用筛选）
    const summaryRes = await axios.get(`${API_BASE}/stats/summary`, {
      params: baseParams
    })

    tokenStats.value = summaryRes.data.total || { total_tokens: 0, total_cost: 0, sessions: 0 }

    // 获取趋势数据（应用筛选）
    const granularity = selectedRange.value === 'today' ? 'hourly' : 'daily'
    const trendRes = await axios.get(`${API_BASE}/stats/trend`, {
      params: {
        ...baseParams,
        granularity
      }
    })

    // 后端已经确保返回完整的24小时数据，直接使用
    updateChart(trendRes.data)
  } catch (error) {
    console.error('Failed to fetch token data:', error)
  } finally {
    loading.value = false
  }
}

const getDaysFromRange = (range) => {
  const daysMap = {
    today: 1,
    week: 7,
    month: 30
  }
  return daysMap[range] || 30
}

// 从period字符串中提取小时
const extractHourFromPeriod = (period) => {
  if (!period) return null

  // 尝试匹配 "YYYY-MM-DD HH:00" 或 "HH:MM" 格式
  const fullMatch = period.match(/(\d{1,2}):/)
  if (fullMatch) {
    return parseInt(fullMatch[1])
  }

  return null
}

const initChart = () => {
  if (!trendChart.value) return

  chartInstance = echarts.init(trendChart.value)

  const option = {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      backgroundColor: 'rgba(10, 14, 23, 0.9)',
      borderColor: '#00f0ff',
      borderWidth: 1,
      textStyle: {
        color: '#e8eaed',
        fontFamily: 'JetBrains Mono'
      }
    },
    legend: {
      show: false
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      top: '10%',
      containLabel: true
    },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: [],
      axisLine: {
        lineStyle: {
          color: 'rgba(0, 240, 255, 0.3)'
        }
      },
      axisLabel: {
        color: '#6b7280',
        fontFamily: 'JetBrains Mono',
        interval: 'auto',
        rotate: 0
      }
    },
    yAxis: {
      type: 'value',
      axisLine: {
        lineStyle: {
          color: 'rgba(0, 240, 255, 0.3)'
        }
      },
      axisLabel: {
        color: '#6b7280',
        fontFamily: 'JetBrains Mono'
      },
      splitLine: {
        lineStyle: {
          color: 'rgba(0, 240, 255, 0.1)',
          type: 'dashed'
        }
      }
    },
    series: [
      {
        name: 'Tokens',
        type: 'line',
        smooth: true,
        data: [],
        symbol: 'circle',
        symbolSize: 8,
        lineStyle: {
          color: '#00f0ff',
          width: 2
        },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(0, 240, 255, 0.3)' },
              { offset: 1, color: 'rgba(0, 240, 255, 0)' }
            ]
          }
        },
        itemStyle: {
          color: '#00f0ff',
          borderColor: '#00f0ff',
          borderWidth: 2
        },
        emphasis: {
          itemStyle: {
            color: '#fff',
            borderColor: '#00f0ff',
            borderWidth: 3,
            shadowBlur: 10,
            shadowColor: '#00f0ff'
          },
          scale: 1.5
        }
      },
      {
        name: '费用',
        type: 'line',
        smooth: true,
        data: [],
        symbol: 'circle',
        symbolSize: 8,
        lineStyle: {
          color: '#ff9f1c',
          width: 2
        },
        itemStyle: {
          color: '#ff9f1c',
          borderColor: '#ff9f1c',
          borderWidth: 2
        },
        emphasis: {
          itemStyle: {
            color: '#fff',
            borderColor: '#ff9f1c',
            borderWidth: 3,
            shadowBlur: 10,
            shadowColor: '#ff9f1c'
          },
          scale: 1.5
        }
      }
    ]
  }

  chartInstance.setOption(option)

  // 先清理可能存在的旧事件监听器
  chartInstance.off('click')

  // 添加图表点击事件（下钻功能）
  chartInstance.on('click', (params) => {
    console.log('Chart clicked:', params) // 调试日志
    if (params.componentType === 'series' && params.seriesType === 'line') {
      // 获取点击的数据点日期
      const clickedDate = params.name
      console.log('Clicked date:', clickedDate) // 调试日志
      selectedTrendDate.value = clickedDate
      showTrendDetail.value = true
    }
  })
}

const updateChart = (data) => {
  if (!chartInstance) return

  const dates = data.map(d => d.period)
  const tokens = data.map(d => d.total_tokens || 0)
  const costs = data.map(d => d.estimated_cost || 0)

  // 判断是否为小时数据
  const isHourlyData = selectedRange.value === 'today' ||
                      (dates.length > 0 && dates[0] && dates[0].includes(':'))

  const xAxisConfig = {
    data: dates,
    axisLabel: {
      color: '#6b7280',
      fontFamily: 'JetBrains Mono',
      // 24小时数据时，调整标签显示策略
      interval: isHourlyData && dates.length === 24 ? 'auto' : 'auto',
      rotate: isHourlyData && dates.length === 24 ? 45 : 0
    }
  }

  chartInstance.setOption({
    xAxis: xAxisConfig,
    series: [
      { data: tokens },
      { data: costs }
    ]
  })
}

// 刷新所有数据
const refreshAllData = async () => {
  await Promise.all([
    fetchConfigStats(),
    fetchWorkspaceStats(),
    fetchBudgetStats(),
    fetchTokenData()
  ])
}

// 生命周期
onMounted(() => {
  refreshAllData()
  initChart()

  window.addEventListener('resize', () => {
    chartInstance?.resize()
  })

  // 定时刷新数据（每30秒）
  const interval = setInterval(refreshAllData, 30000)

  // 清理定时器
  return () => {
    clearInterval(interval)
  }
})

watch([selectedRange, selectedConfig, selectedWorkspace], () => {
  fetchTokenData()
})

watch(selectedRange, () => {
  // 切换时间范围时，重新绑定点击事件以确保生效
  if (chartInstance) {
    // 先移除所有点击事件监听器（ECharts 不支持直接移除，需要重新初始化）
    // 重新绑定点击事件
    chartInstance.off('click')
    chartInstance.on('click', (params) => {
      console.log('Chart clicked:', params) // 调试日志
      if (params.componentType === 'series' && params.seriesType === 'line') {
        const clickedDate = params.name
        console.log('Clicked date:', clickedDate) // 调试日志
        selectedTrendDate.value = clickedDate
        showTrendDetail.value = true
      }
    })
  }
})
</script>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;700&family=Orbitron:wght@400;700&display=swap');

.dashboard-container {
  min-height: 100vh;
  padding: 2rem;
  position: relative;
  font-family: 'JetBrains Mono', monospace;
  background: #0a0e27;
  color: #ffffff;
  overflow-x: hidden;
}

/* 动态网格背景 */
.grid-background {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 0;
  pointer-events: none;
  overflow: hidden;
}

.grid-lines {
  position: absolute;
  top: -50%;
  left: -50%;
  width: 200%;
  height: 200%;
  background-image:
    linear-gradient(rgba(0, 240, 255, 0.03) 1px, transparent 1px),
    linear-gradient(90deg, rgba(0, 240, 255, 0.03) 1px, transparent 1px);
  background-size: 50px 50px;
  animation: gridMove 20s linear infinite;
}

@keyframes gridMove {
  0% { transform: translate(0, 0); }
  100% { transform: translate(50px, 50px); }
}

.scan-line {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 2px;
  background: linear-gradient(90deg,
    transparent,
    rgba(0, 240, 255, 0.3),
    transparent
  );
  animation: scan 8s linear infinite;
}

@keyframes scan {
  0% { top: 0; }
  100% { top: 100%; }
}

/* 顶部标题 */
.dashboard-header {
  position: relative;
  z-index: 1;
  margin-bottom: 2rem;
}

.header-content {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 1.5rem;
}

.header-right {
  display: flex;
  align-items: center;
}

.back-btn {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 1rem;
  background: rgba(10, 14, 23, 0.8);
  border: 1px solid rgba(0, 240, 255, 0.3);
  color: #00f0ff;
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.75rem;
  text-decoration: none;
  letter-spacing: 0.1em;
  border-radius: 0.25rem;
  transition: all 0.3s ease;
  backdrop-filter: blur(10px);
}

.back-btn:hover {
  background: rgba(0, 240, 255, 0.15);
  border-color: #00f0ff;
  box-shadow: 0 0 20px rgba(0, 240, 255, 0.3);
  transform: translateX(-4px);
}

.back-icon {
  font-size: 1rem;
  transition: transform 0.3s ease;
}

.back-btn:hover .back-icon {
  transform: translateX(-2px);
}

.back-text {
  font-weight: 500;
}

.title {
  font-family: 'Orbitron', sans-serif;
  font-size: 2rem;
  font-weight: 700;
  color: #00f0ff;
  text-transform: uppercase;
  letter-spacing: 0.2em;
  display: flex;
  align-items: center;
  gap: 1rem;
  text-shadow: 0 0 20px rgba(0, 240, 255, 0.5);
}

.title-icon {
  font-size: 1.5rem;
  animation: rotate 10s linear infinite;
}

@keyframes rotate {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.header-deco {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.status-dot {
  width: 8px;
  height: 8px;
  background: #00f0ff;
  border-radius: 50%;
  animation: pulse 2s ease-in-out infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; box-shadow: 0 0 0 0 rgba(0, 240, 255, 0.7); }
  50% { opacity: 0.5; box-shadow: 0 0 0 10px rgba(0, 240, 255, 0); }
}

.status-text {
  font-size: 0.75rem;
  color: #00f0ff;
  letter-spacing: 0.2em;
}

.header-line {
  height: 1px;
  background: linear-gradient(90deg,
    transparent,
    rgba(0, 240, 255, 0.5),
    transparent
  );
  margin-top: 1rem;
}

/* 控制栏 */
.control-bar {
  position: relative;
  z-index: 1;
  display: flex;
  gap: 2rem;
  margin-bottom: 2rem;
  flex-wrap: wrap;
}

.control-group {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.control-label {
  font-size: 0.75rem;
  color: #6b7280;
  text-transform: uppercase;
  letter-spacing: 0.1em;
}

.time-selector {
  display: flex;
  gap: 0.5rem;
}

.time-btn {
  padding: 0.5rem 1rem;
  background: rgba(0, 240, 255, 0.05);
  border: 1px solid rgba(0, 240, 255, 0.2);
  color: #e8eaed;
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.875rem;
  cursor: pointer;
  transition: all 0.3s ease;
}

.time-btn:hover {
  background: rgba(0, 240, 255, 0.1);
  border-color: rgba(0, 240, 255, 0.4);
}

.time-btn.active {
  background: rgba(0, 240, 255, 0.2);
  border-color: #00f0ff;
  box-shadow: 0 0 20px rgba(0, 240, 255, 0.3);
}

.config-select {
  padding: 0.5rem 1rem;
  background: rgba(0, 240, 255, 0.05);
  border: 1px solid rgba(0, 240, 255, 0.2);
  color: #e8eaed;
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.875rem;
  cursor: pointer;
  min-width: 200px;
}

.config-select option {
  background: #0a0e27;
}

/* 系统总览区域 */
.system-overview {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 1.5rem;
  margin-bottom: 2rem;
}

.overview-card {
  position: relative;
  padding: 1.5rem;
  background: rgba(13, 21, 37, 0.8);
  border: 1px solid rgba(0, 240, 255, 0.1);
  backdrop-filter: blur(10px);
  border-radius: 0.75rem;
  transition: all 0.3s ease;
  overflow: hidden;
}

.overview-card:hover {
  border-color: rgba(0, 240, 255, 0.3);
  transform: translateY(-2px);
}

.card-deco {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  pointer-events: none;
}

.deco-corner {
  position: absolute;
  width: 10px;
  height: 10px;
  border-color: rgba(0, 240, 255, 0.3);
}

.deco-corner.top-left { top: 0; left: 0; border-top: 1px solid; border-left: 1px solid; }
.deco-corner.top-right { top: 0; right: 0; border-top: 1px solid; border-right: 1px solid; }
.deco-corner.bottom-left { bottom: 0; left: 0; border-bottom: 1px solid; border-left: 1px solid; }
.deco-corner.bottom-right { bottom: 0; right: 0; border-bottom: 1px solid; border-right: 1px solid; }

.overview-card:hover .deco-corner {
  border-color: #00f0ff;
}

.card-icon {
  position: absolute;
  top: 1.5rem;
  right: 1.5rem;
  font-size: 2rem;
  opacity: 0.5;
  transition: all 0.3s ease;
}

.overview-card:hover .card-icon {
  opacity: 1;
  transform: scale(1.1);
}

.card-content {
  position: relative;
  z-index: 1;
}

.card-label {
  font-size: 0.75rem;
  color: #6b7280;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  margin-bottom: 0.5rem;
}

.card-value {
  margin-bottom: 0.5rem;
}

.value-number {
  font-family: 'Orbitron', sans-serif;
  font-size: 2rem;
  font-weight: 700;
  color: #00f0ff;
}

.value-number.pulse-animation {
  animation: numberPulse 2s ease-in-out infinite;
}

@keyframes numberPulse {
  0%, 100% { text-shadow: 0 0 20px rgba(0, 240, 255, 0.5); }
  50% { text-shadow: 0 0 40px rgba(0, 240, 255, 0.8); }
}

.card-trend {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.75rem;
}

.trend-up { color: #00f0ff; }
.trend-down { color: #ff9f1c; }
.trend-neutral { color: #6b7280; }

/* 预算监控区域 */
.budget-overview-section {
  position: relative;
  z-index: 1;
  margin-bottom: 2rem;
}

.budget-cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1rem;
}

.budget-status-card {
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

.budget-status-card:hover {
  border-color: rgba(0, 240, 255, 0.2);
}

.budget-status-card.exceeded .status-icon {
  color: #ff9f1c;
  background: rgba(255, 159, 28, 0.1);
  border-color: #ff9f1c;
}

.budget-status-card.warning .status-icon {
  color: #ffd60a;
  background: rgba(255, 214, 10, 0.1);
  border-color: #ffd60a;
}

.budget-status-card.normal .status-icon {
  color: #00f0ff;
  background: rgba(0, 240, 255, 0.1);
  border-color: #00f0ff;
}

.budget-status-card.total .status-icon {
  color: #6b7280;
  background: rgba(107, 114, 128, 0.1);
  border-color: #6b7280;
}

.status-icon {
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.5rem;
  border: 1px solid;
  border-radius: 50%;
}

.status-value {
  font-family: 'Orbitron', sans-serif;
  font-size: 1.5rem;
  font-weight: 700;
  color: #ffffff;
}

.status-label {
  font-size: 0.75rem;
  color: #6b7280;
  text-transform: uppercase;
  letter-spacing: 0.1em;
}

/* 图表区域 */
.chart-section {
  position: relative;
  z-index: 1;
  background: rgba(13, 21, 37, 0.8);
  border: 1px solid rgba(0, 240, 255, 0.1);
  padding: 1.5rem;
  margin-bottom: 2rem;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
}

.section-title {
  font-family: 'Orbitron', sans-serif;
  font-size: 1rem;
  font-weight: 700;
  color: #00f0ff;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  display: flex;
  align-items: center;
  gap: 1rem;
}

.title-line {
  width: 30px;
  height: 2px;
  background: linear-gradient(90deg, #00f0ff, transparent);
}

.chart-legend {
  display: flex;
  gap: 1rem;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.75rem;
  color: #6b7280;
}

.legend-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.legend-dot.tokens { background: #00f0ff; box-shadow: 0 0 10px rgba(0, 240, 255, 0.5); }
.legend-dot.cost { background: #ff9f1c; box-shadow: 0 0 10px rgba(255, 159, 28, 0.5); }

.chart-container {
  height: 300px;
  position: relative;
}

.chart-hint {
  position: absolute;
  bottom: 0.5rem;
  right: 0.5rem;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.375rem 0.75rem;
  background: rgba(0, 240, 255, 0.1);
  border: 1px solid rgba(0, 240, 255, 0.2);
  border-radius: 4px;
  font-size: 0.75rem;
  color: rgba(0, 240, 255, 0.8);
  pointer-events: none;
  animation: fadeIn 1s ease-in-out;
}

.hint-icon {
  font-size: 1rem;
}

@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(-5px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.trend-chart {
  width: 100%;
  height: 100%;
  cursor: pointer;
}

/* 响应式 */
@media (max-width: 768px) {
  .dashboard-container {
    padding: 1rem;
  }

  .header-left {
    gap: 1rem;
  }

  .back-btn {
    padding: 0.4rem 0.75rem;
    font-size: 0.7rem;
  }

  .back-text {
    display: none;
  }

  .title {
    font-size: 1rem;
    letter-spacing: 0.1em;
  }

  .title-icon {
    font-size: 1rem;
  }

  .system-overview {
    grid-template-columns: 1fr;
  }

  .budget-cards {
    grid-template-columns: 1fr 1fr;
  }

  .control-bar {
    flex-direction: column;
    gap: 1rem;
  }

  .time-selector {
    flex-wrap: wrap;
  }

  .section-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 0.5rem;
  }
}
</style>
