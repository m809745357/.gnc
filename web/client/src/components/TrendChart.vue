<template>
  <div class="trend-chart-container">
    <div ref="chartRef" class="trend-chart"></div>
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
import * as echarts from 'echarts';

const props = defineProps({
  data: {
    type: Array,
    default: () => []
  },
  height: {
    type: String,
    default: '400px'
  },
  title: {
    type: String,
    default: ''
  }
});

const chartRef = ref(null);
const loading = ref(false);
const error = ref(null);
let chartInstance = null;

function initChart() {
  if (!chartRef.value) {
    return;
  }

  try {
    // 销毁现有实例
    if (chartInstance) {
      chartInstance.dispose();
    }

    // 创建新实例
    chartInstance = echarts.init(chartRef.value);

    updateChart();
  } catch (err) {
    error.value = '图表初始化失败: ' + err.message;
    console.error('ECharts init error:', err);
  }
}

function updateChart() {
  if (!chartInstance || !props.data) {
    return;
  }

  error.value = null;

  // 准备数据
  const dates = props.data.map(item => item.date || '');
  const counts = props.data.map(item => item.count || 0);

  // 配置选项
  const option = {
    title: {
      text: props.title,
      left: 'center',
      textStyle: {
        fontSize: 16,
        fontWeight: 'normal'
      }
    },
    tooltip: {
      trigger: 'axis',
      formatter: function (params) {
        const param = params[0];
        return `${param.axisValue}<br/>对话次数: ${param.value}`;
      }
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      containLabel: true
    },
    xAxis: {
      type: 'category',
      data: dates,
      boundaryGap: false,
      axisLabel: {
        rotate: 45,
        formatter: function (value) {
          // 简化日期显示
          if (value && value.length >= 10) {
            return value.substring(5); // 只显示 MM-DD
          }
          return value;
        }
      }
    },
    yAxis: {
      type: 'value',
      name: '对话次数',
      minInterval: 1
    },
    series: [
      {
        name: '对话次数',
        type: 'line',
        smooth: true,
        data: counts,
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(24, 144, 255, 0.3)' },
              { offset: 1, color: 'rgba(24, 144, 255, 0.05)' }
            ]
          }
        },
        lineStyle: {
          color: '#1890ff',
          width: 2
        },
        itemStyle: {
          color: '#1890ff'
        }
      }
    ]
  };

  try {
    chartInstance.setOption(option);
  } catch (err) {
    error.value = '图表渲染失败: ' + err.message;
    console.error('ECharts setOption error:', err);
  }
}

function handleResize() {
  if (chartInstance) {
    chartInstance.resize();
  }
}

onMounted(() => {
  initChart();
  window.addEventListener('resize', handleResize);
});

watch(() => props.data, () => {
  updateChart();
}, { deep: true });

watch(() => props.title, () => {
  updateChart();
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize);
  if (chartInstance) {
    chartInstance.dispose();
    chartInstance = null;
  }
});
</script>

<style scoped>
.trend-chart-container {
  position: relative;
  width: 100%;
  height: v-bind(height);
  min-height: 300px;
}

.trend-chart {
  width: 100%;
  height: 100%;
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
