<template>
  <div class="relative">
    <!-- 页面头部 -->
    <PageHeader
      title="DIALOGUE_STATS"
      subtitle="GNC DATA ANALYSIS SYSTEM"
      icon="📊"
    >
      <template #actions>
        <Button @click="showCleanupDialog = true" variant="secondary">
          CLEANUP
        </Button>
        <Button @click="refreshData" :disabled="loading" variant="primary">
          {{ loading ? 'SCANNING...' : 'REFRESH' }}
        </Button>
      </template>
    </PageHeader>

    <!-- 主内容区 -->
    <main class="relative z-10 max-w-7xl mx-auto px-6">
      <!-- 统计概览卡片 -->
      <section class="mb-8">
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <OverviewCard
            v-for="stat in statsData"
            :key="stat.label"
            :label="stat.label"
            :value="stat.value"
          >
            <template #icon>{{ stat.icon }}</template>
          </OverviewCard>
        </div>
      </section>

      <!-- 图表和词云区域 -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        <!-- 趋势图 -->
        <section class="content-card">
          <div class="flex items-center justify-between mb-4">
            <div class="flex items-center gap-2">
              <span class="text-xl">📈</span>
              <h2 class="text-sm font-mono text-white tracking-wider">TEMPORAL ANALYSIS</h2>
            </div>
            <div class="flex gap-2">
              <button
                v-for="days in [7, 30, 90]"
                :key="days"
                @click="trendDays = days; loadTrendData()"
                class="px-3 py-1 text-xs font-mono rounded border transition-all duration-200"
                :class="trendDays === days
                  ? 'bg-[#00f0ff]/20 text-[#00f0ff] border-[#00f0ff]/40'
                  : 'text-gray-500 border-gray-700 hover:border-[#00f0ff]/30'"
              >
                {{ days }}D
              </button>
            </div>
          </div>
          <TrendChart
            :data="trendData"
            title=""
            height="280px"
          />
        </section>

        <!-- 词云 -->
        <section class="content-card">
          <div class="flex items-center gap-2 mb-4">
            <span class="text-xl">☁</span>
            <h2 class="text-sm font-mono text-white tracking-wider">SEMANTIC CLOUD</h2>
          </div>
          <div class="flex items-center justify-center" style="min-height: 280px;">
            <WordCloud
              :words="wordCloudData"
              :width="500"
              :height="280"
              @word-click="handleWordClick"
            />
          </div>
        </section>
      </div>

      <!-- 底部排行榜区域 -->
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <!-- 词汇排行 -->
        <section class="content-card">
          <div class="flex items-center justify-between mb-4">
            <div class="flex items-center gap-2">
              <span class="text-xl">📊</span>
              <h2 class="text-sm font-mono text-white tracking-wider">WORD FREQUENCY</h2>
            </div>
            <span class="text-xs text-gray-600 font-mono">TOP {{ topWords.length }}</span>
          </div>
          <FreqRanking
            :items="topWords.slice(0, 10)"
            @item-click="handleWordClick"
          />
        </section>

        <!-- 关键词 -->
        <section class="content-card">
          <div class="flex items-center justify-between mb-4">
            <div class="flex items-center gap-2">
              <span class="text-xl">🔑</span>
              <h2 class="text-sm font-mono text-white tracking-wider">KEYWORDS</h2>
            </div>
            <span class="text-xs text-gray-600 font-mono">TOP {{ topKeywords.length }}</span>
          </div>
          <div class="flex flex-wrap gap-2">
            <TransitionGroup name="list">
              <span
                v-for="item in topKeywords.slice(0, 16)"
                :key="item.keyword"
                class="keyword-tag"
                :style="{ '--index': topKeywords.indexOf(item) }"
                @click="handleKeywordClick(item)"
              >
                {{ item.keyword }}
              </span>
            </TransitionGroup>
          </div>
        </section>

        <!-- 指令排行 -->
        <section class="content-card">
          <div class="flex items-center justify-between mb-4">
            <div class="flex items-center gap-2">
              <span class="text-xl">⚡</span>
              <h2 class="text-sm font-mono text-white tracking-wider">COMMANDS</h2>
            </div>
            <span class="text-xs text-gray-600 font-mono">TOP {{ topCommands.length }}</span>
          </div>
          <div class="space-y-2">
            <TransitionGroup name="list">
              <div
                v-for="item in topCommands.slice(0, 8)"
                :key="item.command"
                class="command-item"
                :style="{ '--index': topCommands.indexOf(item) }"
                @click="handleCommandClick(item)"
              >
                <span class="text-sm text-white font-mono">{{ item.command }}</span>
                <span class="text-xs font-mono text-[#00f0ff]/60">{{ item.frequency }}x</span>
              </div>
            </TransitionGroup>
          </div>
        </section>
      </div>
    </main>

    <!-- 清理确认对话框 -->
    <ConfirmDialog
      v-model:show="showCleanupDialog"
      type="warning"
      title="DATA CLEANUP"
      message="Select retention period. Data older than this will be permanently deleted:"
      confirm-text="EXECUTE"
      cancel-text="CANCEL"
      :require-confirm="false"
      @confirm="cleanupData"
    >
      <template #default>
        <div class="grid grid-cols-4 gap-2 mb-4">
          <button
            v-for="option in [30, 60, 90, 180]"
            :key="option"
            @click="cleanupDays = option"
            class="cleanup-option"
            :class="{ active: cleanupDays === option }"
          >
            {{ option }}D
          </button>
        </div>
        <div class="flex items-start gap-2 p-3 bg-red-500/10 border border-red-500/30 rounded">
          <span class="text-red-400">⚠</span>
          <span class="text-xs text-red-300">This action cannot be undone. Deleted data cannot be recovered.</span>
        </div>
      </template>
    </ConfirmDialog>

    <!-- Toast 组件 -->
    <Toast ref="toastRef" />
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import dialogueStatsApi from '../api/dialogueStats'
import PageHeader from '@/components/base/PageHeader.vue'
import Button from '@/components/base/Button.vue'
import OverviewCard from '@/components/base/OverviewCard.vue'
import ConfirmDialog from '@/components/base/ConfirmDialog.vue'
import Toast from '@/components/base/Toast.vue'
import TrendChart from '../components/business/TrendChart.vue'
import WordCloud from '../components/business/WordCloud.vue'
import FreqRanking from '../components/business/FreqRanking.vue'

// 数据状态
const loading = ref(false)
const stats = ref({
  totalDialogues: 0,
  totalWords: 0,
  totalCommands: 0,
  recentDialogues: 0
})

// 计算统计数据用于展示
const statsData = computed(() => [
  { icon: '💬', value: stats.value.totalDialogues, label: 'DIALOGUES' },
  { icon: '📝', value: stats.value.totalWords, label: 'WORDS' },
  { icon: '⚡', value: stats.value.totalCommands, label: 'COMMANDS' },
  { icon: '📅', value: stats.value.recentDialogues, label: '7 DAYS' }
])

// 趋势数据
const trendDays = ref(30)
const trendData = ref([])

// 词云数据
const wordCloudData = ref([])
const topWords = ref([])

// 关键词数据
const topKeywords = ref([])

// 指令数据
const topCommands = ref([])

// 清理对话框
const showCleanupDialog = ref(false)
const cleanupDays = ref(90)
const cleanupLoading = ref(false)
const toastRef = ref(null)

// 加载统计数据
async function loadStats() {
  try {
    const data = await dialogueStatsApi.getStats()
    if (data) {
      stats.value = data
    }
  } catch (error) {
    console.error('Failed to load stats:', error)
  }
}

// 加载趋势数据
async function loadTrendData() {
  try {
    const endDate = new Date().toISOString().split('T')[0]
    const startDate = new Date(Date.now() - trendDays.value * 24 * 60 * 60 * 1000)
      .toISOString()
      .split('T')[0]

    const data = await dialogueStatsApi.getTrend(startDate, endDate)
    trendData.value = data
  } catch (error) {
    console.error('Failed to load trend:', error)
  }
}

// 加载词频数据
async function loadWordData() {
  try {
    const words = await dialogueStatsApi.getTopWords(100)
    topWords.value = words
    wordCloudData.value = words
  } catch (error) {
    console.error('Failed to load words:', error)
  }
}

// 加载关键词数据
async function loadKeywordData() {
  try {
    const keywords = await dialogueStatsApi.getTopKeywords(50)
    topKeywords.value = keywords
  } catch (error) {
    console.error('Failed to load keywords:', error)
  }
}

// 加载指令数据
async function loadCommandData() {
  try {
    const commands = await dialogueStatsApi.getTopCommands(30)
    topCommands.value = commands
  } catch (error) {
    console.error('Failed to load commands:', error)
  }
}

// 刷新所有数据
async function refreshData() {
  loading.value = true
  try {
    await Promise.all([
      loadStats(),
      loadTrendData(),
      loadWordData(),
      loadKeywordData(),
      loadCommandData()
    ])
  } finally {
    loading.value = false
  }
}

// 清理旧数据
async function cleanupData() {
  try {
    const result = await dialogueStatsApi.cleanupOldDialogues(cleanupDays.value)
    if (result) {
      showCleanupDialog.value = false
      showToast('success', 'Success', 'Data cleaned successfully')
      await refreshData()
    }
  } catch (error) {
    showToast('error', 'Error', error.message)
  }
}

// 点击词汇
function handleWordClick(word) {
  console.log('Word clicked:', word)
}

// 点击关键词
function handleKeywordClick(keyword) {
  console.log('Keyword clicked:', keyword)
}

// 点击指令
function handleCommandClick(command) {
  console.log('Command clicked:', command)
}

function showToast(type, title, message) {
  if (toastRef.value) {
    toastRef.value[type]({ title, message })
  }
}

onMounted(() => {
  refreshData()
})
</script>

<style scoped>
.content-card {
  background: #0d1525;
  border: 1px solid rgba(0, 240, 255, 0.2);
  border-radius: 0.5rem;
  padding: 1.5rem;
}

.keyword-tag {
  padding: 0.375rem 0.75rem;
  background: rgba(10, 14, 39, 0.5);
  border-radius: 9999px;
  border: 1px solid rgba(0, 240, 255, 0.1);
  color: rgba(0, 240, 255, 0.8);
  font-size: 0.75rem;
  font-family: 'JetBrains Mono', monospace;
  cursor: pointer;
  transition: all 0.2s;
}

.keyword-tag:hover {
  background: rgba(0, 240, 255, 0.1);
  border-color: rgba(0, 240, 255, 0.3);
}

.command-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.75rem;
  background: rgba(10, 14, 39, 0.5);
  border-radius: 0.5rem;
  border: 1px solid transparent;
  cursor: pointer;
  transition: all 0.2s;
}

.command-item:hover {
  border-color: rgba(0, 240, 255, 0.2);
}

.cleanup-option {
  padding: 0.5rem 1rem;
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.875rem;
  border-radius: 0.375rem;
  border: 1px solid #374151;
  background: transparent;
  color: #9ca3af;
  cursor: pointer;
  transition: all 0.2s;
}

.cleanup-option:hover {
  border-color: rgba(0, 240, 255, 0.3);
}

.cleanup-option.active {
  background: rgba(0, 240, 255, 0.2);
  color: #00f0ff;
  border-color: rgba(0, 240, 255, 0.4);
}

/* 列表项过渡动画 */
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
