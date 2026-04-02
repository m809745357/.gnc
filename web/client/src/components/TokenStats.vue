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
                TOKEN_STATS
              </h1>
              <div class="flex items-center gap-2 mt-1">
                <span class="w-1.5 h-1.5 bg-[#00f0ff] animate-pulse"></span>
                <span class="text-xs text-[#00f0ff]/60 font-mono">GNC USAGE STATISTICS</span>
              </div>
            </div>
          </div>

          <!-- 操作按钮 -->
          <div class="flex items-center gap-3">
            <!-- 连接状态指示器 -->
            <div
              :class="['flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-mono border transition-all',
                isConnected
                  ? 'bg-green-500/10 text-green-400 border-green-500/30'
                  : 'bg-yellow-500/10 text-yellow-400 border-yellow-500/30']"
              :title="isConnected ? '实时连接已启用' : '正在重连...'"
            >
              <span :class="['w-1.5 h-1.5 rounded-full', isConnected ? 'bg-green-400' : 'bg-yellow-400 animate-pulse']"></span>
              <span>{{ isConnected ? 'LIVE' : 'RECONNECTING' }}</span>
            </div>

            <button
              @click="refreshData"
              :disabled="loading"
              class="relative px-5 py-2.5 text-sm font-mono rounded bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/30 hover:bg-[#00f0ff]/20 hover:border-[#00f0ff]/60 hover:shadow-[0_0_20px_rgba(0,240,255,0.3)] transition-all duration-300 disabled:opacity-50"
            >
              <span class="relative z-10">{{ loading ? 'Loading...' : 'Refresh' }}</span>
            </button>
          </div>
        </div>

        <!-- 筛选栏 -->
        <div class="flex flex-col sm:flex-row gap-4 mt-6">
          <div class="flex items-center gap-2">
            <label class="text-sm text-gray-400 font-mono">Time Range:</label>
            <div class="flex gap-2">
              <button
                v-for="range in timeRanges"
                :key="range.value"
                :class="['px-3 py-1 text-xs font-mono rounded border transition-all',
                  selectedRange === range.value
                    ? 'bg-[#00f0ff]/20 text-[#00f0ff] border-[#00f0ff]/50'
                    : 'bg-gray-500/10 text-gray-400 border-gray-500/30 hover:border-gray-500/60']"
                @click="selectRange(range.value)"
              >
                {{ range.label }}
              </button>
            </div>
          </div>
          <div class="flex items-center gap-2">
            <label class="text-sm text-gray-400 font-mono">Workspace:</label>
            <select
              v-model="selectedWorkspace"
              class="px-3 py-1 text-sm bg-[#0a0e27] border border-[#00f0ff]/20 rounded text-white font-mono focus:border-[#00f0ff] focus:outline-none"
            >
              <option value="">All Workspaces</option>
              <option v-for="workspace in workspaces" :key="workspace.id" :value="workspace.id">
                {{ workspace.name || workspace.id }}
              </option>
            </select>
          </div>
          <div class="flex items-center gap-2">
            <label class="text-sm text-gray-400 font-mono">Config:</label>
            <select
              v-model="selectedConfig"
              class="px-3 py-1 text-sm bg-[#0a0e27] border border-[#00f0ff]/20 rounded text-white font-mono focus:border-[#00f0ff] focus:outline-none"
            >
              <option value="">All Configs</option>
              <option v-for="config in configs" :key="config" :value="config">
                {{ config }}
              </option>
            </select>
          </div>
        </div>
      </div>
    </header>

    <!-- 主内容区 -->
    <main class="relative z-10 max-w-7xl mx-auto px-6">
      <!-- 汇总统计 -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div class="stat-card">
          <div class="stat-icon tokens">⚡</div>
          <div class="stat-content">
            <div class="stat-label">Total Tokens</div>
            <div class="stat-value">{{ formatNumber(summary.total_tokens || 0) }}</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon cost">💰</div>
          <div class="stat-content">
            <div class="stat-label">Total Cost</div>
            <div class="stat-value">${{ (summary.total_cost || 0).toFixed(2) }}</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon sessions">◉</div>
          <div class="stat-content">
            <div class="stat-label">Sessions</div>
            <div class="stat-value">{{ summary.sessions || 0 }}</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon records">📋</div>
          <div class="stat-content">
            <div class="stat-label">Records</div>
            <div class="stat-value">{{ totalRecords }}</div>
          </div>
        </div>
      </div>

      <!-- 加载状态 -->
      <div v-if="loading && records.length === 0" class="flex flex-col items-center justify-center py-20">
        <div class="relative">
          <div class="w-16 h-16 border-4 border-[#00f0ff]/20 rounded-full animate-spin"></div>
          <div class="absolute top-0 left-0 w-16 h-16 border-4 border-[#00f0ff] rounded-full animate-spin border-t-transparent"></div>
        </div>
        <p class="mt-6 text-[#00f0ff]/60 font-mono text-sm">LOADING STATISTICS...</p>
      </div>

      <!-- 空状态 -->
      <div v-else-if="records.length === 0" class="flex flex-col items-center justify-center py-20">
        <div class="relative mb-6">
          <div class="absolute -inset-4 bg-[#00f0ff]/10 rounded-full blur-xl"></div>
          <div class="relative w-24 h-24 flex items-center justify-center bg-[#0d1525] border-2 border-dashed border-[#00f0ff]/30 rounded-full">
            <span class="text-4xl">◈</span>
          </div>
        </div>
        <h3 class="text-xl text-white font-mono mb-2">NO RECORDS FOUND</h3>
        <p class="text-gray-500 font-mono text-sm">Usage records will be displayed here</p>
      </div>

      <!-- 记录列表 -->
      <div v-else class="space-y-3">
        <TransitionGroup name="list">
          <div
            v-for="(record, index) in paginatedRecords"
            :key="record.id"
            class="record-card"
            style="animation-delay: calc(var(--index) * 30ms);"
            :style="{ '--index': index }"
          >
            <div class="record-header">
              <div class="record-title">
                <span class="config-badge">{{ record.config_name }}</span>
                <span class="model-name">{{ record.model_name }}</span>
              </div>
              <div class="record-time">{{ formatTime(record.timestamp) }}</div>
            </div>
            <div class="record-metrics">
              <div class="metric">
                <span class="metric-label">Input</span>
                <span class="metric-value">{{ formatNumber(record.input_tokens) }}</span>
              </div>
              <div class="metric-divider">→</div>
              <div class="metric">
                <span class="metric-label">Output</span>
                <span class="metric-value">{{ formatNumber(record.output_tokens) }}</span>
              </div>
              <div class="metric-divider">=</div>
              <div class="metric highlight">
                <span class="metric-label">Total</span>
                <span class="metric-value">{{ formatNumber(record.total_tokens) }}</span>
              </div>
              <div class="metric-divider">$</div>
              <div class="metric cost">
                <span class="metric-label">Cost</span>
                <span class="metric-value">${{ record.estimated_cost?.toFixed(4) || '0.0000' }}</span>
              </div>
            </div>
          </div>
        </TransitionGroup>
      </div>

      <!-- 分页 -->
      <div v-if="totalPages > 1" class="flex justify-center items-center gap-2 mt-8">
        <button
          :class="['px-3 py-1 rounded text-sm transition-all',
            currentPage === 1
              ? 'bg-gray-500/10 text-gray-600 cursor-not-allowed'
              : 'bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/30 hover:bg-[#00f0ff]/20']"
          :disabled="currentPage === 1"
          @click="currentPage--"
        >
          ‹
        </button>
        <span
          v-for="page in visiblePages"
          :key="page"
          :class="['px-3 py-1 rounded text-sm cursor-pointer transition-all',
            page === currentPage
              ? 'bg-[#00f0ff] text-[#0a0e27] font-bold'
              : 'bg-gray-500/10 text-gray-400 hover:bg-gray-500/20']"
          @click="currentPage = page"
        >
          {{ page }}
        </span>
        <button
          :class="['px-3 py-1 rounded text-sm transition-all',
            currentPage === totalPages
              ? 'bg-gray-500/10 text-gray-600 cursor-not-allowed'
              : 'bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/30 hover:bg-[#00f0ff]/20']"
          :disabled="currentPage === totalPages"
          @click="currentPage++"
        >
          ›
        </button>
      </div>
    </main>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import axios from 'axios'
import { useWebSocket } from '../composables/useWebSocket'

const API_BASE = '/api'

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

const summary = ref({
  total_tokens: 0,
  total_cost: 0,
  sessions: 0
})

const records = ref([])
const currentPage = ref(1)
const pageSize = 10
const totalRecords = ref(0)

// WebSocket 实时更新
const { isConnected } = useWebSocket({
  onTokenUpdate: (data) => {
    console.log('实时 token 更新:', data)

    // 避免重复添加（基于 session_id + timestamp）
    const exists = records.value.some(r =>
      r.session_id === data.session_id &&
      new Date(r.recorded_at).getTime() === new Date(data.timestamp).getTime()
    )

    if (!exists) {
      // 添加新记录到列表顶部
      const newRecord = {
        id: `realtime-${Date.now()}`,
        session_id: data.session_id,
        workspace_id: data.workspace_id,
        config_name: data.config_name,
        model_name: data.model_name,
        input_tokens: data.tokens.input,
        output_tokens: data.tokens.output,
        total_tokens: data.tokens.total,
        estimated_cost: 0, // 后端计算
        recorded_at: data.timestamp
      }

      records.value.unshift(newRecord)
      totalRecords.value = records.value.length

      // 更新汇总统计
      summary.value.total_tokens += data.tokens.total
      summary.value.sessions = new Set(records.value.map(r => r.session_id)).size
    }
  }
})

// 计算属性
const totalPages = computed(() => Math.ceil(totalRecords.value / pageSize))

const visiblePages = computed(() => {
  const pages = []
  const maxVisible = 5
  let start = Math.max(1, currentPage.value - Math.floor(maxVisible / 2))
  let end = Math.min(totalPages.value, start + maxVisible - 1)

  if (end - start < maxVisible - 1) {
    start = Math.max(1, end - maxVisible + 1)
  }

  for (let i = start; i <= end; i++) {
    pages.push(i)
  }
  return pages
})

const paginatedRecords = computed(() => {
  const start = (currentPage.value - 1) * pageSize
  const end = start + pageSize
  return records.value.slice(start, end)
})

// 方法
const selectRange = (range) => {
  selectedRange.value = range
  fetchData()
}

const refreshData = () => {
  fetchData()
}

const fetchConfigs = async () => {
  try {
    const res = await axios.get(`${API_BASE}/configs`)
    configs.value = res.data.map(c => c.name)
  } catch (error) {
    console.error('Failed to fetch configs:', error)
  }
}

const fetchWorkspaces = async () => {
  try {
    const res = await axios.get(`${API_BASE}/workspaces`)
    workspaces.value = res.data
  } catch (error) {
    console.error('Failed to fetch workspaces:', error)
  }
}

const formatNumber = (num) => {
  if (!num) return '0'
  return num.toLocaleString()
}

const formatTime = (timestamp) => {
  if (!timestamp) return '-'
  const date = new Date(timestamp)
  return date.toLocaleString('en-US', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  })
}

const fetchData = async () => {
  try {
    loading.value = true

    // 获取汇总数据
    const summaryRes = await axios.get(`${API_BASE}/stats/summary`, {
      params: {
        days: getDaysFromRange(selectedRange.value)
      }
    })
    summary.value = summaryRes.data.total || { total_tokens: 0, total_cost: 0, sessions: 0 }

    // 获取记录
    const params = { limit: 100 }
    if (selectedConfig.value) {
      params.config_name = selectedConfig.value
    }
    if (selectedWorkspace.value) {
      params.workspaceId = selectedWorkspace.value
    }
    const recordsRes = await axios.get(`${API_BASE}/stats/records`, { params })

    records.value = recordsRes.data
    totalRecords.value = recordsRes.data.length
  } catch (error) {
    console.error('Failed to fetch data:', error)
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

// 生命周期
onMounted(async () => {
  await fetchConfigs()
  await fetchWorkspaces()
  fetchData()
})

watch([selectedRange, selectedConfig, selectedWorkspace], () => {
  currentPage.value = 1
  fetchData()
})
</script>

<style scoped>
/* 统计卡片 */
.stat-card {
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

.stat-card:hover {
  border-color: rgba(0, 240, 255, 0.2);
}

.stat-icon {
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

.stat-icon.cost {
  color: #ff9f1c;
  border-color: #ff9f1c;
  background: rgba(255, 159, 28, 0.1);
}

.stat-icon.sessions {
  color: #ffd60a;
  border-color: #ffd60a;
  background: rgba(255, 214, 10, 0.1);
}

.stat-icon.records {
  color: #6b7280;
  border-color: #6b7280;
}

.stat-value {
  font-family: 'Orbitron', sans-serif;
  font-size: 1.5rem;
  font-weight: 700;
  color: #ffffff;
}

.stat-label {
  font-size: 0.75rem;
  color: #6b7280;
  text-transform: uppercase;
  letter-spacing: 0.1em;
}

/* 记录卡片 */
.record-card {
  padding: 1rem;
  background: rgba(13, 21, 37, 0.8);
  border: 1px solid rgba(0, 240, 255, 0.1);
  backdrop-filter: blur(10px);
  border-radius: 0.5rem;
  transition: all 0.3s ease;
}

.record-card:hover {
  border-color: rgba(0, 240, 255, 0.2);
}

.record-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.75rem;
}

.record-title {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.config-badge {
  padding: 0.25rem 0.5rem;
  background: rgba(0, 240, 255, 0.1);
  border: 1px solid rgba(0, 240, 255, 0.3);
  border-radius: 4px;
  font-size: 0.75rem;
  color: #00f0ff;
  font-family: 'JetBrains Mono', monospace;
}

.model-name {
  font-size: 0.875rem;
  color: #9ca3af;
  font-family: 'JetBrains Mono', monospace;
}

.record-time {
  font-size: 0.75rem;
  color: #6b7280;
  font-family: 'JetBrains Mono', monospace;
}

.record-metrics {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.metric {
  display: flex;
  align-items: center;
  gap: 0.25rem;
}

.metric.highlight {
  color: #00f0ff;
}

.metric.cost {
  color: #ff9f1c;
}

.metric-label {
  font-size: 0.625rem;
  color: #6b7280;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.metric-value {
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.875rem;
  color: #ffffff;
  font-variant-numeric: tabular-nums;
}

.metric-divider {
  color: #6b7280;
  font-size: 0.75rem;
}

/* 列表过渡动画 */
.list-enter-active {
  transition: all 0.3s ease-out;
}
.list-leave-active {
  transition: all 0.2s ease-in;
}
.list-enter-from {
  opacity: 0;
  transform: translateY(10px);
}
.list-leave-to {
  opacity: 0;
  transform: scale(0.95);
}

/* 响应式 */
@media (max-width: 640px) {
  .record-metrics {
    gap: 0.25rem;
  }

  .metric-divider {
    display: none;
  }
}
</style>
