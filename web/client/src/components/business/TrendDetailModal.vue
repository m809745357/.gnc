<template>
  <Modal
    :model-value="show"
    :title="title"
    :size="'xl'"
    @update:model-value="handleClose"
  >
    <div class="trend-detail-content">
      <!-- 日期概览 -->
      <div class="detail-summary">
        <div class="summary-item">
          <span class="summary-label">Date</span>
          <span class="summary-value">{{ formatDate(selectedDate) }}</span>
        </div>
        <div class="summary-item">
          <span class="summary-label">Total Records</span>
          <span class="summary-value">{{ records.length }}</span>
        </div>
        <div class="summary-item">
          <span class="summary-label">Total Tokens</span>
          <span class="summary-value">{{ formatNumber(totalTokens) }}</span>
        </div>
        <div class="summary-item">
          <span class="summary-label">Total Cost</span>
          <span class="summary-value">${{ totalCost.toFixed(4) }}</span>
        </div>
      </div>

      <!-- 视图切换（仅在非小时查询时显示） -->
      <div v-if="!isHourlyQuery" class="view-toggle">
        <button
          :class="['toggle-btn', { active: viewMode === 'hourly' }]"
          @click="viewMode = 'hourly'"
        >
          <span class="toggle-icon">📊</span>
          <span>Hourly View</span>
        </button>
        <button
          :class="['toggle-btn', { active: viewMode === 'list' }]"
          @click="viewMode = 'list'"
        >
          <span class="toggle-icon">📋</span>
          <span>List View</span>
        </button>
      </div>

      <!-- 小时查询提示 -->
      <div v-else class="hourly-query-hint">
        <span class="hint-icon">⏰</span>
        <span class="hint-text">Showing records for {{ formatTimeRange(props.selectedDate) }}</span>
      </div>

      <!-- 加载状态 -->
      <div v-if="loading" class="flex flex-col items-center justify-center py-12">
        <Spinner variant="circle" size="md" />
        <p class="mt-4 text-[#00f0ff]/60 font-mono text-sm">LOADING RECORDS...</p>
      </div>

      <!-- 空状态 -->
      <EmptyState
        v-else-if="records.length === 0"
        icon="📋"
        title="NO RECORDS FOUND"
        description="No usage records for this date"
      />

      <!-- 按小时分组视图 -->
      <div v-else-if="viewMode === 'hourly'" class="hourly-view">
        <div class="hours-grid">
          <TransitionGroup name="list">
            <div
              v-for="(hourData, hour) in hourlyData"
              :key="hour"
              class="hour-card"
            >
              <div class="hour-header">
                <span class="hour-label">{{ hour }}</span>
                <span class="hour-count">{{ hourData.records.length }} records</span>
              </div>
              <div class="hour-stats">
                <div class="hour-stat">
                  <span class="stat-label">Tokens</span>
                  <span class="stat-value">{{ formatNumber(hourData.totalTokens) }}</span>
                </div>
                <div class="hour-stat">
                  <span class="stat-label">Cost</span>
                  <span class="stat-value">${{ hourData.totalCost.toFixed(4) }}</span>
                </div>
              </div>
              <button
                @click="expandHour(hour)"
                class="expand-btn"
              >
                <span>{{ expandedHours.has(hour) ? '▼' : '▶' }}</span>
                {{ expandedHours.has(hour) ? 'Hide' : 'Show' }} Details
              </button>
              <Transition name="expand">
                <div v-if="expandedHours.has(hour)" class="hour-records">
                  <div
                    v-for="record in hourData.records.slice(0, hourData.records.length > 10 && !showAllRecords[hour] ? 10 : hourData.records.length)"
                    :key="record.id"
                    class="hour-record-item"
                  >
                    <span class="record-time">{{ formatTime(record.timestamp) }}</span>
                    <span class="record-config">{{ record.config_name }}</span>
                    <span class="record-model">{{ record.model_name }}</span>
                    <span class="record-tokens">{{ formatNumber(record.total_tokens) }}</span>
                    <span class="record-cost">${{ record.estimated_cost?.toFixed(4) || '0.0000' }}</span>
                  </div>
                  <button
                    v-if="hourData.records.length > 10 && !showAllRecords[hour]"
                    @click="showAllRecords[hour] = true"
                    class="show-more-btn"
                  >
                    + Show {{ hourData.records.length - 10 }} more records
                  </button>
                </div>
              </Transition>
            </div>
          </TransitionGroup>
        </div>
      </div>

      <!-- 列表视图 -->
      <div v-else class="list-view">
        <div class="records-list">
          <div class="records-header">
            <span>Time</span>
            <span>Config</span>
            <span>Model</span>
            <span>Tokens</span>
            <span>Cost</span>
          </div>
          <div class="records-body">
            <TransitionGroup name="list">
              <div
                v-for="(record, index) in paginatedRecords"
                :key="record.id"
                class="record-row"
                :style="{ '--index': index }"
              >
                <span class="record-time">{{ formatTime(record.timestamp) }}</span>
                <span class="record-config">{{ record.config_name }}</span>
                <span class="record-model">{{ record.model_name }}</span>
                <span class="record-tokens">{{ formatNumber(record.total_tokens) }}</span>
                <span class="record-cost">${{ record.estimated_cost?.toFixed(4) || '0.0000' }}</span>
              </div>
            </TransitionGroup>
          </div>
        </div>

        <!-- 分页 -->
        <Pagination
          v-if="totalPages > 1"
          v-model:current-page="currentPage"
          :total-pages="totalPages"
          class="mt-4"
        />
      </div>
    </div>

    <template #footer>
      <Button @click="handleClose" variant="secondary">
        Close
      </Button>
    </template>
  </Modal>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import axios from 'axios'
import Modal from '@/components/base/Modal.vue'
import Button from '@/components/base/Button.vue'
import Spinner from '@/components/base/Spinner.vue'
import EmptyState from '@/components/base/EmptyState.vue'
import Pagination from '@/components/base/Pagination.vue'

const props = defineProps({
  show: Boolean,
  selectedDate: String,
  title: {
    type: String,
    default: 'Usage Details'
  }
})

const emit = defineEmits(['update:show', 'close'])

const loading = ref(false)
const records = ref([])
const currentPage = ref(1)
const pageSize = 20
const viewMode = ref('hourly') // 'hourly' | 'list'
const expandedHours = ref(new Set())
const showAllRecords = ref({})

// 检测是否为特定小时查询（包含 : 表示带小时）
const isHourlyQuery = computed(() => {
  return props.selectedDate && props.selectedDate.includes(':')
})

const API_BASE = '/api'

// 按小时分组数据
const hourlyData = computed(() => {
  const grouped = {}

  records.value.forEach(record => {
    const hour = extractHour(record.timestamp)
    if (!grouped[hour]) {
      grouped[hour] = {
        records: [],
        totalTokens: 0,
        totalCost: 0
      }
    }
    grouped[hour].records.push(record)
    grouped[hour].totalTokens += record.total_tokens || 0
    grouped[hour].totalCost += record.estimated_cost || 0
  })

  // 按小时排序
  const sortedHours = Object.keys(grouped).sort((a, b) => {
    return a.localeCompare(b)
  })

  // 按小时数排序（降序）
  sortedHours.sort((a, b) => {
    return grouped[b].records.length - grouped[a].records.length
  })

  const result = {}
  sortedHours.forEach(hour => {
    result[hour] = grouped[hour]
  })

  return result
})

const totalTokens = computed(() => {
  return records.value.reduce((sum, r) => sum + (r.total_tokens || 0), 0)
})

const totalCost = computed(() => {
  return records.value.reduce((sum, r) => sum + (r.estimated_cost || 0), 0)
})

const totalPages = computed(() => Math.ceil(records.value.length / pageSize))

const paginatedRecords = computed(() => {
  const start = (currentPage.value - 1) * pageSize
  const end = start + pageSize
  return records.value.slice(start, end)
})

function extractHour(timestamp) {
  if (!timestamp) return 'Unknown'
  const date = new Date(timestamp)
  const hour = date.getHours()
  const ampm = hour >= 12 ? 'PM' : 'AM'
  const displayHour = hour % 12 || 12
  return `${displayHour}:00 ${ampm}`
}

function expandHour(hour) {
  if (expandedHours.value.has(hour)) {
    expandedHours.value.delete(hour)
  } else {
    expandedHours.value.add(hour)
  }
}

async function loadRecords() {
  if (!props.selectedDate || !props.show) return

  loading.value = true
  try {
    const params = {
      date: props.selectedDate,
      limit: 500 // 增加限制以获取更多数据
    }
    const response = await axios.get(`${API_BASE}/stats/records`, { params })
    records.value = response.data || []
    currentPage.value = 1
    expandedHours.value.clear()

    // 如果是小时查询，自动切换到列表视图
    if (isHourlyQuery.value) {
      viewMode.value = 'list'
    }
  } catch (error) {
    console.error('Failed to load records:', error)
    records.value = []
  } finally {
    loading.value = false
  }
}

function formatDate(dateStr) {
  if (!dateStr) return '-'
  const date = new Date(dateStr)
  return date.toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short'
  })
}

function formatTimeRange(dateStr) {
  if (!dateStr) return '-'

  // 如果包含时间，显示具体时间范围
  if (dateStr.includes(':')) {
    const parts = dateStr.split(' ')
    if (parts.length >= 2) {
      const [datePart, timePart] = parts
      const hourMatch = timePart.match(/^(\d+):/)
      if (hourMatch) {
        const hour = parseInt(hourMatch[1])
        return `${datePart} ${hour}:00 - ${hour + 1}:00`
      }
    }
  }

  // 如果只是日期（YYYY-MM-DD），显示为整天范围
  try {
    const date = new Date(dateStr)
    // 检查是否是有效日期
    if (!isNaN(date.getTime())) {
      const formattedDate = date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      })
      return `${formattedDate} (All Day)`
    }
  } catch (e) {
    // 如果日期解析失败，返回原字符串
  }

  // 如果没有时间或格式不对，返回原字符串
  return dateStr
}

function formatTime(timestamp) {
  if (!timestamp) return '-'
  const date = new Date(timestamp)
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  })
}

function formatNumber(num) {
  if (!num) return '0'
  return num.toLocaleString()
}

function handleClose() {
  emit('update:show', false)
  emit('close')
}

watch(() => props.show, (newVal) => {
  if (newVal) {
    loadRecords()
  } else {
    records.value = []
    currentPage.value = 1
    expandedHours.value.clear()
  }
})

watch(() => props.selectedDate, () => {
  if (props.show) {
    loadRecords()
  }
})
</script>

<style scoped>
.trend-detail-content {
  padding: 1rem 0;
}

.detail-summary {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 1rem;
  padding: 1rem;
  background: rgba(10, 14, 39, 0.5);
  border: 1px solid rgba(0, 240, 255, 0.1);
  border-radius: 8px;
  margin-bottom: 1rem;
}

.summary-item {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.summary-label {
  font-size: 0.75rem;
  color: #6b7280;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.summary-value {
  font-family: 'Orbitron', sans-serif;
  font-size: 1.125rem;
  font-weight: 700;
  color: #00f0ff;
}

/* 视图切换 */
.view-toggle {
  display: flex;
  gap: 0.5rem;
  margin-bottom: 1rem;
  justify-content: center;
}

/* 小时查询提示 */
.hourly-query-hint {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.75rem 1rem;
  background: rgba(0, 240, 255, 0.05);
  border: 1px solid rgba(0, 240, 255, 0.2);
  border-radius: 8px;
  margin-bottom: 1rem;
}

.hint-icon {
  font-size: 1.25rem;
}

.hint-text {
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.875rem;
  color: #00f0ff;
}

.toggle-btn {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 1rem;
  background: rgba(10, 14, 39, 0.5);
  border: 1px solid rgba(0, 240, 255, 0.2);
  border-radius: 6px;
  color: #9ca3af;
  font-size: 0.875rem;
  font-family: 'JetBrains Mono', monospace;
  cursor: pointer;
  transition: all 0.2s;
}

.toggle-btn:hover {
  border-color: rgba(0, 240, 255, 0.4);
  background: rgba(0, 240, 255, 0.05);
}

.toggle-btn.active {
  background: rgba(0, 240, 255, 0.15);
  border-color: #00f0ff;
  color: #00f0ff;
}

.toggle-icon {
  font-size: 1rem;
}

/* 按小时视图 */
.hours-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 1rem;
  max-height: 600px;
  overflow-y: auto;
}

.hour-card {
  background: rgba(10, 14, 39, 0.5);
  border: 1px solid rgba(0, 240, 255, 0.1);
  border-radius: 8px;
  padding: 1rem;
  transition: all 0.2s;
}

.hour-card:hover {
  border-color: rgba(0, 240, 255, 0.2);
}

.hour-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.75rem;
  padding-bottom: 0.75rem;
  border-bottom: 1px solid rgba(0, 240, 255, 0.1);
}

.hour-label {
  font-family: 'Orbitron', sans-serif;
  font-size: 1.25rem;
  font-weight: 700;
  color: #00f0ff;
}

.hour-count {
  font-size: 0.75rem;
  color: #6b7280;
  font-family: 'JetBrains Mono', monospace;
}

.hour-stats {
  display: flex;
  gap: 1rem;
  margin-bottom: 0.75rem;
}

.hour-stat {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.stat-label {
  font-size: 0.625rem;
  color: #6b7280;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.stat-value {
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.875rem;
  color: #fff;
}

.expand-btn {
  width: 100%;
  padding: 0.5rem;
  background: rgba(0, 240, 255, 0.05);
  border: 1px solid rgba(0, 240, 255, 0.2);
  border-radius: 4px;
  color: #9ca3af;
  font-size: 0.75rem;
  font-family: 'JetBrains Mono', monospace;
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.25rem;
}

.expand-btn:hover {
  background: rgba(0, 240, 255, 0.1);
  border-color: rgba(0, 240, 255, 0.4);
  color: #00f0ff;
}

.hour-records {
  margin-top: 0.75rem;
  padding-top: 0.75rem;
  border-top: 1px solid rgba(0, 240, 255, 0.1);
}

.hour-record-item {
  display: grid;
  grid-template-columns: 1fr 1fr 1.5fr 1fr 1fr;
  gap: 0.5rem;
  padding: 0.5rem;
  border-bottom: 1px solid rgba(0, 240, 255, 0.05);
  font-size: 0.75rem;
}

.hour-record-item:last-child {
  border-bottom: none;
}

.record-time {
  color: #9ca3af;
  font-family: 'JetBrains Mono', monospace;
}

.record-config {
  color: #00f0ff;
  font-family: 'JetBrains Mono', monospace;
}

.record-model {
  color: #9ca3af;
  font-family: 'JetBrains Mono', monospace;
}

.record-tokens {
  color: #fff;
  font-family: 'JetBrains Mono', monospace;
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.record-cost {
  color: #ff9f1c;
  font-family: 'JetBrains Mono', monospace;
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.show-more-btn {
  width: 100%;
  padding: 0.5rem;
  background: transparent;
  border: none;
  color: #6b7280;
  font-size: 0.75rem;
  font-family: 'JetBrains Mono', monospace;
  cursor: pointer;
  transition: color 0.2s;
}

.show-more-btn:hover {
  color: #00f0ff;
}

/* 列表视图 */
.list-view {
  /* 保持原有样式 */
}

.records-list {
  border: 1px solid rgba(0, 240, 255, 0.1);
  border-radius: 8px;
  overflow: hidden;
}

.records-header {
  display: grid;
  grid-template-columns: 1fr 1fr 1.5fr 1fr 1fr;
  gap: 0.5rem;
  padding: 0.75rem 1rem;
  background: rgba(10, 14, 39, 0.5);
  font-size: 0.75rem;
  color: #6b7280;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.records-body {
  max-height: 400px;
  overflow-y: auto;
}

.record-row {
  display: grid;
  grid-template-columns: 1fr 1fr 1.5fr 1fr 1fr;
  gap: 0.5rem;
  padding: 0.75rem 1rem;
  border-bottom: 1px solid rgba(0, 240, 255, 0.05);
  transition: background 0.2s;
  font-size: 0.875rem;
}

.record-row:hover {
  background: rgba(0, 240, 255, 0.05);
}

/* 过渡动画 */
.list-enter-active {
  transition: all 0.3s ease-out;
}
.list-leave-active {
  transition: all 0.2s ease-in;
}
.list-enter-from {
  opacity: 0;
  transform: translateX(-10px);
}
.list-leave-to {
  opacity: 0;
  transform: scale(0.95);
}

.expand-enter-active,
.expand-leave-active {
  transition: all 0.3s ease;
  transition-origin: top;
}
.expand-enter-from,
.expand-leave-to {
  opacity: 0;
  transform: scaleY(0);
}

@media (max-width: 768px) {
  .hours-grid {
    grid-template-columns: 1fr;
  }

  .records-header,
  .record-row,
  .hour-record-item {
    grid-template-columns: 1fr 1fr;
    gap: 0.25rem;
  }

  .records-header > *,
  .record-row > *,
  .hour-record-item > * {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}
</style>
