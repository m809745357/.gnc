<template>
  <div class="relative">
    <!-- 页面头部 -->
    <PageHeader
      title="TOKEN_STATS"
      subtitle="GNC USAGE STATISTICS"
      icon="◈"
    >
      <template #actions>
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

        <Button @click="refreshData" :disabled="loading" variant="primary">
          {{ loading ? 'Loading...' : 'Refresh' }}
        </Button>
      </template>
    </PageHeader>

    <!-- 主内容区 -->
    <main class="relative z-10 max-w-7xl mx-auto px-6">
      <!-- 筛选栏 -->
      <div class="filter-bar">
        <TimeRangeSelector
          v-model="selectedRange"
          label="Time Range"
          :ranges="timeRanges"
          @change="handleRangeChange"
        />
        <div class="filter-group">
          <label class="filter-label">Workspace</label>
          <Select
            v-model="selectedWorkspace"
            :options="workspaceOptions"
            placeholder="All Workspaces"
            size="sm"
          />
        </div>
        <div class="filter-group">
          <label class="filter-label">Config</label>
          <Select
            v-model="selectedConfig"
            :options="configOptions"
            placeholder="All Configs"
            size="sm"
          />
        </div>
      </div>
      <!-- 汇总统计 -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <OverviewCard label="Total Tokens" :value="formatNumber(summary.total_tokens || 0)" variant="tokens">
          <template #icon>⚡</template>
        </OverviewCard>
        <OverviewCard label="Total Cost" :value="`$${(summary.total_cost || 0).toFixed(2)}`" variant="cost">
          <template #icon>💰</template>
        </OverviewCard>
        <OverviewCard label="Sessions" :value="summary.sessions || 0" variant="sessions">
          <template #icon>◉</template>
        </OverviewCard>
        <OverviewCard label="Records" :value="totalRecords" variant="records">
          <template #icon>📋</template>
        </OverviewCard>
      </div>

      <!-- 加载状态 -->
      <div v-if="loading && records.length === 0" class="flex flex-col items-center justify-center py-20">
        <Spinner variant="circle" size="lg" />
        <p class="mt-6 text-[#00f0ff]/60 font-mono text-sm">LOADING STATISTICS...</p>
      </div>

      <!-- 空状态 -->
      <EmptyState
        v-else-if="records.length === 0"
        icon="◈"
        title="NO RECORDS FOUND"
        description="Usage records will be displayed here"
      />

      <!-- 记录列表 -->
      <div v-else class="space-y-3">
        <TransitionGroup name="list">
          <RecordCard
            v-for="(record, index) in paginatedRecords"
            :key="record.id"
            :config-name="record.config_name"
            :model-name="record.model_name"
            :time="formatTime(record.timestamp)"
            :metrics="getRecordMetrics(record)"
            style="animation-delay: calc(var(--index) * 30ms);"
            :style="{ '--index': index }"
          />
        </TransitionGroup>
      </div>

      <!-- 分页 -->
      <Pagination
        v-if="totalPages > 1"
        v-model:current-page="currentPage"
        :total-pages="totalPages"
        class="mt-8"
      />
    </main>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import axios from 'axios'
import { useWebSocket } from '@/composables/useWebSocket'
import PageHeader from '@/components/base/PageHeader.vue'
import Button from '@/components/base/Button.vue'
import OverviewCard from '@/components/base/OverviewCard.vue'
import RecordCard from '@/components/base/RecordCard.vue'
import TimeRangeSelector from '@/components/base/TimeRangeSelector.vue'
import Pagination from '@/components/base/Pagination.vue'
import Select from '@/components/base/Select.vue'
import Spinner from '@/components/base/Spinner.vue'
import EmptyState from '@/components/base/EmptyState.vue'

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

// 计算属性
const workspaceOptions = computed(() => [
  { value: '', label: 'All Workspaces' },
  ...workspaces.value.map(w => ({ value: w.id, label: w.name || w.id }))
])

const configOptions = computed(() => [
  { value: '', label: 'All Configs' },
  ...configs.value.map(c => ({ value: c, label: c }))
])

const totalPages = computed(() => Math.ceil(totalRecords.value / pageSize))

const paginatedRecords = computed(() => {
  const start = (currentPage.value - 1) * pageSize
  const end = start + pageSize
  return records.value.slice(start, end)
})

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
        estimated_cost: 0,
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

// 方法
const handleRangeChange = () => {
  currentPage.value = 1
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

const getRecordMetrics = (record) => [
  { label: 'Input', value: formatNumber(record.input_tokens), divider: '→' },
  { label: 'Output', value: formatNumber(record.output_tokens), divider: '=' },
  { label: 'Total', value: formatNumber(record.total_tokens), variant: 'highlight', divider: '$' },
  { label: 'Cost', value: `$${record.estimated_cost?.toFixed(4) || '0.0000'}`, variant: 'cost' }
]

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
.filter-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 1.5rem;
  margin-bottom: 2rem;
}

.filter-group {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.filter-label {
  font-size: 0.75rem;
  color: #6b7280;
  text-transform: uppercase;
  letter-spacing: 0.1em;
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
</style>
