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
                <span class="text-[#00f0ff] text-2xl">📊</span>
              </div>
            </div>
            <div>
              <h1 class="text-3xl font-bold text-white font-mono tracking-tight">
                DIALOGUE_STATS
              </h1>
              <div class="flex items-center gap-2 mt-1">
                <span class="w-1.5 h-1.5 bg-[#00f0ff] animate-pulse"></span>
                <span class="text-xs text-[#00f0ff]/60 font-mono">GNC DATA ANALYSIS SYSTEM</span>
              </div>
            </div>
          </div>

          <!-- 操作按钮 -->
          <div class="flex items-center gap-3">
            <button
              @click="showCleanupDialog = true"
              class="relative px-5 py-2.5 text-sm font-mono rounded bg-purple-500/10 text-purple-400 border border-purple-500/30 hover:bg-purple-500/20 hover:border-purple-500/60 hover:shadow-[0_0_20px_rgba(168,85,247,0.2)] transition-all duration-300"
            >
              <span class="relative z-10">CLEANUP</span>
            </button>
            <button
              @click="refreshData"
              :disabled="loading"
              class="relative px-5 py-2.5 text-sm font-mono rounded bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/30 hover:bg-[#00f0ff]/20 hover:border-[#00f0ff]/60 hover:shadow-[0_0_20px_rgba(0,240,255,0.3)] transition-all duration-300 overflow-hidden group"
            >
              <span class="relative z-10">{{ loading ? 'SCANNING...' : 'REFRESH' }}</span>
            </button>
          </div>
        </div>
      </div>
    </header>

    <!-- 主内容区 -->
    <main class="relative z-10 max-w-7xl mx-auto px-6">
      <!-- 统计卡片区域 -->
      <section class="mb-8">
        <div class="flex items-center gap-2 mb-4">
          <span class="w-1 h-1 bg-[#00f0ff]/60"></span>
          <span class="text-xs text-[#00f0ff]/60 font-mono tracking-widest">STATISTICS OVERVIEW</span>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <TransitionGroup name="list">
            <div
              v-for="(stat, index) in statsData"
              :key="stat.label"
              class="relative bg-[#0d1525] border border-[#00f0ff]/20 rounded-lg p-6 hover:border-[#00f0ff]/40 transition-all duration-300 group"
              :style="{ '--index': index }"
            >
              <div class="absolute inset-0 bg-gradient-to-br from-[#00f0ff]/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
              <div class="relative">
                <div class="text-3xl mb-2">{{ stat.icon }}</div>
                <div class="text-4xl font-bold text-[#00f0ff] font-mono mb-1">{{ stat.value }}</div>
                <div class="text-xs text-gray-500 font-mono tracking-wider">{{ stat.label }}</div>
              </div>
            </div>
          </TransitionGroup>
        </div>
      </section>

      <!-- 图表和词云区域 -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        <!-- 趋势图 -->
        <section class="bg-[#0d1525] border border-[#00f0ff]/20 rounded-lg p-6">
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
        <section class="bg-[#0d1525] border border-[#00f0ff]/20 rounded-lg p-6">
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
        <section class="bg-[#0d1525] border border-[#00f0ff]/20 rounded-lg p-6">
          <div class="flex items-center justify-between mb-4">
            <div class="flex items-center gap-2">
              <span class="text-xl">📊</span>
              <h2 class="text-sm font-mono text-white tracking-wider">WORD FREQUENCY</h2>
            </div>
            <span class="text-xs text-gray-600 font-mono">TOP {{ topWords.length }}</span>
          </div>
          <div class="space-y-2">
            <TransitionGroup name="list">
              <div
                v-for="(item, index) in topWords.slice(0, 10)"
                :key="item.word"
                class="flex items-center gap-3 p-3 bg-[#0a0e27]/50 rounded border border-transparent hover:border-[#00f0ff]/20 cursor-pointer transition-all duration-200 group"
                :style="{ '--index': index }"
                @click="handleWordClick(item)"
              >
                <span class="text-xs font-mono text-gray-600 w-6">0{{ index + 1 }}</span>
                <div class="flex-1">
                  <div class="text-sm text-white mb-1">{{ item.word }}</div>
                  <div class="h-1 bg-gray-800 rounded-full overflow-hidden">
                    <div
                      class="h-full bg-gradient-to-r from-[#00f0ff] to-[#00f0ff]/50 transition-all duration-500"
                      :style="{ width: (item.frequency / Math.max(...topWords.map(w => w.frequency)) * 100) + '%' }"
                    ></div>
                  </div>
                </div>
                <span class="text-xs font-mono text-[#00f0ff]/60">{{ item.frequency }}</span>
              </div>
            </TransitionGroup>
          </div>
        </section>

        <!-- 关键词 -->
        <section class="bg-[#0d1525] border border-[#00f0ff]/20 rounded-lg p-6">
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
                class="px-3 py-1.5 bg-[#0a0e27]/50 rounded-full border border-[#00f0ff]/10 text-[#00f0ff]/80 text-xs font-mono cursor-pointer hover:bg-[#00f0ff]/10 hover:border-[#00f0ff]/30 transition-all duration-200"
                :style="{ '--index': topKeywords.indexOf(item) }"
                @click="handleKeywordClick(item)"
              >
                {{ item.keyword }}
              </span>
            </TransitionGroup>
          </div>
        </section>

        <!-- 指令排行 -->
        <section class="bg-[#0d1525] border border-[#00f0ff]/20 rounded-lg p-6">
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
                class="flex items-center justify-between p-3 bg-[#0a0e27]/50 rounded border border-transparent hover:border-[#00f0ff]/20 cursor-pointer transition-all duration-200"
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
    <transition name="modal">
      <div v-if="showCleanupDialog" class="fixed inset-0 z-50 flex items-center justify-center">
        <div class="absolute inset-0 bg-black/80 backdrop-blur-sm" @click.self="showCleanupDialog = false"></div>
        <div class="relative bg-[#0d1525] border border-[#00f0ff]/30 rounded-lg p-6 max-w-md w-full mx-4 shadow-[0_0_40px_rgba(0,240,255,0.1)]">
          <div class="flex items-center justify-between mb-6">
            <div class="flex items-center gap-3">
              <span class="text-2xl">⚠</span>
              <h3 class="text-lg font-mono text-white">DATA CLEANUP</h3>
            </div>
            <button
              @click="showCleanupDialog = false"
              class="text-gray-500 hover:text-white transition-colors"
            >
              ✕
            </button>
          </div>
          <div class="mb-6">
            <p class="text-gray-400 text-sm mb-4">Select retention period. Data older than this will be permanently deleted:</p>
            <div class="grid grid-cols-4 gap-2">
              <button
                v-for="option in [30, 60, 90, 180]"
                :key="option"
                @click="cleanupDays = option"
                class="px-4 py-2 font-mono text-sm rounded border transition-all duration-200"
                :class="cleanupDays === option
                  ? 'bg-[#00f0ff]/20 text-[#00f0ff] border-[#00f0ff]/40'
                  : 'text-gray-500 border-gray-700 hover:border-[#00f0ff]/30'"
              >
                {{ option }}D
              </button>
            </div>
            <div class="mt-4 flex items-start gap-2 p-3 bg-red-500/10 border border-red-500/30 rounded">
              <span class="text-red-400">⚠</span>
              <span class="text-xs text-red-300">This action cannot be undone. Deleted data cannot be recovered.</span>
            </div>
          </div>
          <div class="flex justify-end gap-3">
            <button
              @click="showCleanupDialog = false"
              class="px-4 py-2 text-sm font-mono rounded text-gray-400 hover:text-white transition-colors"
            >
              CANCEL
            </button>
            <button
              @click="cleanupData"
              :disabled="cleanupLoading"
              class="px-4 py-2 text-sm font-mono rounded bg-red-500/20 text-red-400 border border-red-500/30 hover:bg-red-500/30 hover:border-red-500/50 transition-all disabled:opacity-50"
            >
              {{ cleanupLoading ? 'CLEANING...' : 'EXECUTE' }}
            </button>
          </div>
        </div>
      </div>
    </transition>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import dialogueStatsApi from '../api/dialogueStats';
import TrendChart from '../components/TrendChart.vue';
import WordCloud from '../components/WordCloud.vue';
import FreqRanking from '../components/FreqRanking.vue';

// 数据状态
const loading = ref(false);
const stats = ref({
  totalDialogues: 0,
  totalWords: 0,
  totalCommands: 0,
  recentDialogues: 0
});

// 计算统计数据用于展示
const statsData = computed(() => [
  { icon: '💬', value: stats.value.totalDialogues, label: 'DIALOGUES' },
  { icon: '📝', value: stats.value.totalWords, label: 'WORDS' },
  { icon: '⚡', value: stats.value.totalCommands, label: 'COMMANDS' },
  { icon: '📅', value: stats.value.recentDialogues, label: '7 DAYS' }
]);

// 趋势数据
const trendDays = ref(30);
const trendData = ref([]);

// 词云数据
const wordCloudData = ref([]);
const topWords = ref([]);

// 关键词数据
const topKeywords = ref([]);

// 指令数据
const topCommands = ref([]);

// 清理对话框
const showCleanupDialog = ref(false);
const cleanupDays = ref(90);
const cleanupLoading = ref(false);

// 加载统计数据
async function loadStats() {
  try {
    const data = await dialogueStatsApi.getStats();
    if (data) {
      stats.value = data;
    }
  } catch (error) {
    console.error('Failed to load stats:', error);
  }
}

// 加载趋势数据
async function loadTrendData() {
  try {
    const endDate = new Date().toISOString().split('T')[0];
    const startDate = new Date(Date.now() - trendDays.value * 24 * 60 * 60 * 1000)
      .toISOString()
      .split('T')[0];

    const data = await dialogueStatsApi.getTrend(startDate, endDate);
    trendData.value = data;
  } catch (error) {
    console.error('Failed to load trend:', error);
  }
}

// 加载词频数据
async function loadWordData() {
  try {
    const words = await dialogueStatsApi.getTopWords(100);
    topWords.value = words;
    wordCloudData.value = words;
  } catch (error) {
    console.error('Failed to load words:', error);
  }
}

// 加载关键词数据
async function loadKeywordData() {
  try {
    const keywords = await dialogueStatsApi.getTopKeywords(50);
    topKeywords.value = keywords;
  } catch (error) {
    console.error('Failed to load keywords:', error);
  }
}

// 加载指令数据
async function loadCommandData() {
  try {
    const commands = await dialogueStatsApi.getTopCommands(30);
    topCommands.value = commands;
  } catch (error) {
    console.error('Failed to load commands:', error);
  }
}

// 刷新所有数据
async function refreshData() {
  loading.value = true;
  try {
    await Promise.all([
      loadStats(),
      loadTrendData(),
      loadWordData(),
      loadKeywordData(),
      loadCommandData()
    ]);
  } finally {
    loading.value = false;
  }
}

// 清理旧数据
async function cleanupData() {
  cleanupLoading.value = true;
  try {
    const result = await dialogueStatsApi.cleanupOldDialogues(cleanupDays.value);
    if (result) {
      showCleanupDialog.value = false;
      await refreshData();
    }
  } catch (error) {
    alert('清理失败: ' + error.message);
  } finally {
    cleanupLoading.value = false;
  }
}

// 点击词汇
function handleWordClick(word) {
  console.log('Word clicked:', word);
}

// 点击关键词
function handleKeywordClick(keyword) {
  console.log('Keyword clicked:', keyword);
}

// 点击指令
function handleCommandClick(command) {
  console.log('Command clicked:', command);
}

onMounted(() => {
  refreshData();
});
</script>

<style scoped>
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

/* 模态框过渡动画 */
.modal-enter-active,
.modal-leave-active {
  transition: all 0.3s ease;
}
.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}
.modal-enter-from .relative,
.modal-leave-to .relative {
  transform: scale(0.95);
}
</style>
