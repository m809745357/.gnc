<template>
  <div class="trend-chart-container">
    <div ref="chartRef" class="trend-chart" :style="{ height }"></div>
    <div v-if="loading" class="loading-overlay">
      <Spinner variant="circle" size="sm" />
      <span class="ml-2">加载中...</span>
    </div>
    <div v-if="error" class="error-message">
      {{ error }}
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, watch, onBeforeUnmount } from 'vue'
import * as echarts from 'echarts'
import Spinner from '@/components/base/Spinner.vue'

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
  },
  clickable: {
    type: Boolean,
    default: true
  }
})

const emit = defineEmits(['data-point-click'])

const chartRef = ref(null)
const loading = ref(false)
const error = ref(null)
let chartInstance = null

function initChart() {
  if (!chartRef.value) {
    return
  }

  try {
    // 销毁现有实例
    if (chartInstance) {
      chartInstance.dispose()
    }

    // 创建新实例
    chartInstance = echarts.init(chartRef.value)

    // 设置点击事件
    if (props.clickable) {
      chartInstance.on('click', (params) => {
        handleDataPointClick(params)
      })
    }

    updateChart()
  } catch (err) {
    error.value = '图表初始化失败: ' + err.message
    console.error('ECharts init error:', err)
  }
}

function handleDataPointClick(params) {
  if (params.componentType === 'series' && params.seriesType === 'line') {
    const dataPoint = {
      date: params.name,
      value: params.value,
      index: params.dataIndex,
      raw: props.data[params.dataIndex]
    }
    emit('data-point-click', dataPoint)
  }
}

function updateChart() {
  if (!chartInstance || !props.data) {
    return
  }

  error.value = null

  // 准备数据
  const dates = props.data.map(item => item.date || item.period || '')
  const counts = props.data.map(item => item.count || item.total_tokens || 0)

  // 配置选项
  const option = {
    title: {
      text: props.title,
      left: 'center',
      textStyle: {
        fontSize: 14,
        fontWeight: 'normal',
        color: '#9ca3af'
      }
    },
    tooltip: {
      trigger: 'axis',
      backgroundColor: 'rgba(10, 14, 23, 0.9)',
      borderColor: '#00f0ff',
      borderWidth: 1,
      textStyle: {
        color: '#e8eaed',
        fontFamily: 'JetBrains Mono'
      },
      formatter: function (params) {
        const param = params[0]
        const value = param.value
        const unit = props.data[0]?.total_tokens !== undefined ? ' Tokens' : ' 次对话'
        return `${param.axisValue}<br/><span style="color: #00f0ff">${value.toLocaleString()}</span>${unit}`
      }
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      top: props.title ? '15%' : '5%',
      containLabel: true
    },
    xAxis: {
      type: 'category',
      data: dates,
      boundaryGap: false,
      axisLabel: {
        rotate: 45,
        color: '#6b7280',
        fontFamily: 'JetBrains Mono',
        fontSize: 11,
        formatter: function (value) {
          // 简化日期显示
          if (value && value.length >= 10) {
            return value.substring(5) // 只显示 MM-DD
          }
          return value
        }
      },
      axisLine: {
        lineStyle: {
          color: 'rgba(0, 240, 255, 0.3)'
        }
      }
    },
    yAxis: {
      type: 'value',
      name: '',
      minInterval: 1,
      axisLabel: {
        color: '#6b7280',
        fontFamily: 'JetBrains Mono'
      },
      axisLine: {
        lineStyle: {
          color: 'rgba(0, 240, 255, 0.3)'
        }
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
        name: '使用量',
        type: 'line',
        smooth: true,
        data: counts,
        symbol: props.clickable ? 'circle' : 'none',
        symbolSize: props.clickable ? 8 : 0,
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(0, 240, 255, 0.3)' },
              { offset: 1, color: 'rgba(0, 240, 255, 0.05)' }
            ]
          }
        },
        lineStyle: {
          color: '#00f0ff',
          width: 2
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
          scale: props.clickable ? 1.5 : 1
        }
      }
    ]
  }

  try {
    chartInstance.setOption(option)
  } catch (err) {
    error.value = '图表渲染失败: ' + err.message
    console.error('ECharts setOption error:', err)
  }
}

function handleResize() {
  if (chartInstance) {
    chartInstance.resize()
  }
}

onMounted(() => {
  initChart()
  window.addEventListener('resize', handleResize)
})

watch(() => props.data, () => {
  updateChart()
}, { deep: true })

watch(() => props.title, () => {
  updateChart()
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize)
  if (chartInstance) {
    chartInstance.dispose()
    chartInstance = null
  }
})
</script>

<style scoped>
.trend-chart-container {
  position: relative;
  width: 100%;
  min-height: 300px;
}

.trend-chart {
  width: 100%;
  height: 100%;
  cursor: pointer;
}

.loading-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(10, 14, 23, 0.9);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  color: #00f0ff;
  font-family: 'JetBrains Mono', monospace;
}

.error-message {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  padding: 16px 24px;
  background: rgba(127, 29, 29, 0.9);
  border: 1px solid #ef4444;
  border-radius: 8px;
  color: #ef4444;
  font-family: 'JetBrains Mono', monospace;
  font-size: 14px;
}
</style>
