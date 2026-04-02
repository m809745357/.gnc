<template>
  <div class="word-cloud-container">
    <div ref="wordCloudCanvas" class="word-cloud-canvas"></div>
    <div v-if="loading" class="loading-overlay">
      <span>加载中...</span>
    </div>
    <div v-if="error" class="error-message">
      {{ error }}
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, watch, onBeforeUnmount } from 'vue';
import WordCloud from 'wordcloud';

const props = defineProps({
  words: {
    type: Array,
    default: () => []
  },
  width: {
    type: Number,
    default: 600
  },
  height: {
    type: Number,
    default: 400
  },
  minFontSize: {
    type: Number,
    default: 12
  },
  maxFontSize: {
    type: Number,
    default: 60
  }
});

const emit = defineEmits(['word-click']);

const wordCloudCanvas = ref(null);
const loading = ref(false);
const error = ref(null);
let wordCloudInstance = null;

// 生成随机颜色
function getColor() {
  const colors = [
    '#1f77b4', '#ff7f0e', '#2ca02c', '#d62728', '#9467bd',
    '#8c564b', '#e377c2', '#7f7f7f', '#bcbd22', '#17becf'
  ];
  return colors[Math.floor(Math.random() * colors.length)];
}

// 渲染词云
function renderWordCloud() {
  if (!wordCloudCanvas.value || !props.words || props.words.length === 0) {
    return;
  }

  error.value = null;

  // 清空容器
  wordCloudCanvas.value.innerHTML = '';

  // 准备数据
  const maxFreq = Math.max(...props.words.map(w => w.frequency || 1));
  const minFreq = Math.min(...props.words.map(w => w.frequency || 1));

  const wordList = props.words.map(item => [
    item.word || item.keyword || '',
    item.frequency || item.weight || item.total_weight || 1
  ]);

  // 配置选项
  const options = {
    list: wordList,
    gridSize: 8,
    weightFactor: function (size) {
      const normalizedFreq = (size - minFreq) / (maxFreq - minFreq || 1);
      return props.minFontSize + normalizedFreq * (props.maxFontSize - props.minFontSize);
    },
    fontFamily: 'Impact, "Microsoft YaHei", sans-serif',
    color: getColor,
    rotateRatio: 0.3,
    rotationSteps: 2,
    backgroundColor: 'transparent',
    shape: 'circle',
    ellipticity: 1,
    drawOutOfBound: false,
    shrinkToFit: true,
    click: function (item) {
      emit('word-click', item);
    }
  };

  try {
    WordCloud(wordCloudCanvas.value, options);
  } catch (err) {
    error.value = '词云渲染失败: ' + err.message;
    console.error('WordCloud error:', err);
  }
}

onMounted(() => {
  renderWordCloud();
});

watch(() => props.words, () => {
  renderWordCloud();
}, { deep: true });

onBeforeUnmount(() => {
  if (wordCloudCanvas.value) {
    wordCloudCanvas.value.innerHTML = '';
  }
});
</script>

<style scoped>
.word-cloud-container {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 400px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.word-cloud-canvas {
  width: 100%;
  height: 100%;
  position: relative;
}

.word-cloud-canvas :deep(canvas) {
  max-width: 100%;
  height: auto;
}

.loading-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(255, 255, 255, 0.9);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  color: #666;
}

.error-message {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  padding: 16px 24px;
  background: #fee;
  border: 1px solid #fcc;
  border-radius: 4px;
  color: #c33;
}
</style>
