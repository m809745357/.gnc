<template>
  <div class="freq-ranking">
    <div class="ranking-header">
      <h3 class="ranking-title">{{ title }}</h3>
      <div class="ranking-controls">
        <select v-model="sortBy" class="sort-select">
          <option value="frequency">按频率</option>
          <option value="name">按名称</option>
        </select>
      </div>
    </div>

    <div v-if="loading" class="loading-state">
      <span>加载中...</span>
    </div>

    <div v-else-if="sortedItems.length === 0" class="empty-state">
      <p>暂无数据</p>
    </div>

    <div v-else class="ranking-list">
      <div
        v-for="(item, index) in displayedItems"
        :key="item.word || item.keyword || item.command || index"
        class="ranking-item"
        :class="{ 'top-item': index < 3 }"
        @click="handleItemClick(item)"
      >
        <div class="item-rank" :class="`rank-${index + 1}`">
          <span v-if="index < 3" class="rank-icon">🏆</span>
          <span v-else class="rank-number">{{ index + 1 }}</span>
        </div>
        <div class="item-content">
          <div class="item-name">{{ item.word || item.keyword || item.command }}</div>
          <div class="item-meta">
            <span class="item-frequency">
              频率: {{ item.frequency || item.count || 0 }}
            </span>
            <span v-if="item.last_seen || item.last_used" class="item-date">
              {{ formatDate(item.last_seen || item.last_used) }}
            </span>
          </div>
          <div class="item-bar">
            <div
              class="item-bar-fill"
              :style="{ width: getBarWidth(item) + '%' }"
            ></div>
          </div>
        </div>
      </div>

      <button
        v-if="sortedItems.length > displayLimit"
        class="load-more-btn"
        @click="toggleShowAll"
      >
        {{ showAll ? '收起' : `显示更多 (还有 ${sortedItems.length - displayLimit} 项)` }}
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue';

const props = defineProps({
  items: {
    type: Array,
    default: () => []
  },
  title: {
    type: String,
    default: '排行榜'
  },
  displayLimit: {
    type: Number,
    default: 20
  },
  sortBy: {
    type: String,
    default: 'frequency'
  }
});

const emit = defineEmits(['item-click']);

const sortBy = ref(props.sortBy);
const showAll = ref(false);

const sortedItems = computed(() => {
  const items = [...props.items];

  if (sortBy.value === 'frequency') {
    return items.sort((a, b) => {
      const freqA = a.frequency || a.count || 0;
      const freqB = b.frequency || b.count || 0;
      return freqB - freqA;
    });
  } else if (sortBy.value === 'name') {
    return items.sort((a, b) => {
      const nameA = (a.word || a.keyword || a.command || '').toLowerCase();
      const nameB = (b.word || b.keyword || b.command || '').toLowerCase();
      return nameA.localeCompare(nameB, 'zh-CN');
    });
  }

  return items;
});

const displayedItems = computed(() => {
  if (showAll.value) {
    return sortedItems.value;
  }
  return sortedItems.value.slice(0, props.displayLimit);
});

const maxFrequency = computed(() => {
  const freqs = sortedItems.value.map(item => item.frequency || item.count || 0);
  return Math.max(...freqs, 1);
});

function getBarWidth(item) {
  const freq = item.frequency || item.count || 0;
  return (freq / maxFrequency.value) * 100;
}

function formatDate(dateStr) {
  if (!dateStr) return '';

  try {
    const date = new Date(dateStr);
    const now = new Date();
    const diff = now - date;
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));

    if (days === 0) return '今天';
    if (days === 1) return '昨天';
    if (days < 7) return `${days} 天前`;

    return date.toLocaleDateString('zh-CN', {
      month: 'short',
      day: 'numeric'
    });
  } catch {
    return dateStr;
  }
}

function handleItemClick(item) {
  emit('item-click', item);
}

function toggleShowAll() {
  showAll.value = !showAll.value;
}
</script>

<style scoped>
.freq-ranking {
  background: #fff;
  border-radius: 8px;
  padding: 20px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.ranking-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  padding-bottom: 12px;
  border-bottom: 2px solid #f0f0f0;
}

.ranking-title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: #333;
}

.sort-select {
  padding: 6px 12px;
  border: 1px solid #ddd;
  border-radius: 4px;
  background: #fff;
  font-size: 14px;
  cursor: pointer;
}

.loading-state,
.empty-state {
  text-align: center;
  padding: 40px 20px;
  color: #999;
}

.ranking-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.ranking-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px;
  border-radius: 6px;
  cursor: pointer;
  transition: background 0.2s;
}

.ranking-item:hover {
  background: #f5f5f5;
}

.ranking-item.top-item {
  background: #fffbf0;
  border: 1px solid #ffe58f;
}

.item-rank {
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: #f0f0f0;
  font-weight: 600;
  font-size: 14px;
}

.ranking-item.top-item .item-rank {
  background: linear-gradient(135deg, #ffd700, #ffed4e);
  color: #8b4513;
}

.rank-icon {
  font-size: 16px;
}

.item-content {
  flex: 1;
  min-width: 0;
}

.item-name {
  font-size: 15px;
  font-weight: 500;
  color: #333;
  margin-bottom: 4px;
  word-break: break-all;
}

.item-meta {
  display: flex;
  gap: 12px;
  font-size: 12px;
  color: #999;
  margin-bottom: 6px;
}

.item-bar {
  height: 4px;
  background: #f0f0f0;
  border-radius: 2px;
  overflow: hidden;
}

.item-bar-fill {
  height: 100%;
  background: linear-gradient(90deg, #1890ff, #40a9ff);
  transition: width 0.3s;
}

.load-more-btn {
  margin-top: 12px;
  padding: 10px 20px;
  border: 1px solid #ddd;
  border-radius: 4px;
  background: #fff;
  color: #666;
  font-size: 14px;
  cursor: pointer;
  transition: all 0.2s;
}

.load-more-btn:hover {
  background: #f5f5f5;
  border-color: #bbb;
}
</style>
