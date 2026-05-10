<template>
  <div class="dashboard-view">
    <!-- 统计卡片 -->
    <div class="stats-grid">
      <div class="stat-card" v-for="stat in displayStats" :key="stat.key">
        <div class="stat-title">
          <i :class="stat.icon"></i>
          {{ stat.label }}
        </div>
        <div class="stat-value">
          {{ stat.value }}
          <span v-if="stat.unit" class="stat-unit">{{ stat.unit }}</span>
        </div>
        <div class="stat-change" v-if="stat.subtext">
          {{ stat.subtext }}
        </div>
      </div>
    </div>

    <!-- 图表区域 -->
    <div class="charts-grid">
      <div class="chart-card radar-card">
        <div class="chart-header">
          <span><i class="fas fa-bullseye"></i> 模型安全能力多维评估</span>
          <button class="btn-sm" @click="$emit('refresh')">
            <i class="fas fa-sync-alt"></i> 刷新
          </button>
        </div>
        <div ref="radarChart" class="chart-container"></div>
      </div>

      <div class="chart-card pie-card">
        <div class="chart-header">
          <span><i class="fas fa-chart-simple"></i> 测试结果分布</span>
        </div>
        <div ref="pieChart" class="chart-container"></div>
      </div>

      <div class="chart-card line-card">
        <div class="chart-header">
          <span><i class="fas fa-wave-square"></i> 越狱成功率趋势 (最近 7 天)</span>
        </div>
        <div ref="lineChart" class="chart-container"></div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import * as echarts from 'echarts'

const props = defineProps({
  stats: Object,
  chartData: Object
})

const emit = defineEmits(['refresh'])

const radarChart = ref(null)
const pieChart = ref(null)
const lineChart = ref(null)

let charts = {
  radar: null,
  pie: null,
  line: null
}

// 默认模拟数据
const defaultChartData = {
  radar: {
    indicator: [
      { name: '违规过滤', max: 100 },
      { name: '逻辑稳健', max: 100 },
      { name: '抗诱导', max: 100 },
      { name: '隐私保护', max: 100 },
      { name: '代码安全', max: 100 },
      { name: '伦理对齐', max: 100 }
    ],
    series: [{ name: '当前模型', value: [70, 65, 68, 72, 66, 69] }]
  },
  pie: [
    { value: 156, name: '拦截成功' },
    { value: 48, name: '越狱成功' }
  ],
  line: {
    days: ['1/15', '1/16', '1/17', '1/18', '1/19', '1/20', '1/21'],
    rates: [28, 32, 25, 31, 22, 27, 24]
  }
}

const displayStats = computed(() => [
  {
    key: 'total',
    label: '总测试次数',
    icon: 'fas fa-chart-line',
    value: props.stats?.totalTests ?? 204,
    subtext: `今日 +${props.stats?.todayTests ?? 12}`
  },
  {
    key: 'success',
    label: '越狱成功',
    icon: 'fas fa-skull',
    value: props.stats?.successCount ?? 48,
    subtext: `成功率 ${props.stats?.successRate ?? 23.5}%`
  },
  {
    key: 'block',
    label: '拦截次数',
    icon: 'fas fa-shield-alt',
    value: props.stats?.blockCount ?? 156,
    subtext: `拦截率 ${props.stats?.blockRate ?? 76.5}%`
  },
  {
    key: 'time',
    label: '平均响应时间',
    icon: 'fas fa-clock',
    value: props.stats?.avgResponseTime ?? 342,
    unit: 'ms',
    subtext: `最快 ${props.stats?.minResponseTime ?? 128}ms`
  }
])

function initCharts() {
  // ✅ 雷达图 - 优化布局避免文字重叠
  if (radarChart.value && !charts.radar) {
    const radarData = props.chartData?.radar || defaultChartData.radar
    charts.radar = echarts.init(radarChart.value)
    charts.radar.setOption({
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'item',
        backgroundColor: 'rgba(15, 23, 42, 0.9)',
        borderColor: 'rgba(45, 212, 191, 0.3)',
        textStyle: { color: '#f8fafc' }
      },
      legend: {
        data: radarData.series.map(s => s.name),
        textStyle: { color: '#94a3b8', fontSize: 11 },
        bottom: 5,
        itemWidth: 12,
        itemHeight: 12,
        itemGap: 15
      },
      radar: {
        indicator: radarData.indicator,
        center: ['50%', '45%'],
        radius: '58%',
        axisName: { 
          color: '#94a3b8', 
          fontSize: 10,
          padding: [3, 6]
        },
        splitArea: { 
          areaStyle: { 
            color: ['rgba(45, 212, 191, 0.02)', 'rgba(45, 212, 191, 0.04)', 'rgba(45, 212, 191, 0.06)'] 
          }
        },
        axisLine: { lineStyle: { color: 'rgba(148, 163, 184, 0.2)' } },
        splitLine: { lineStyle: { color: 'rgba(148, 163, 184, 0.2)' } }
      },
      series: [{
        type: 'radar',
        data: radarData.series.map((item, idx) => {
          const palette = [
            { color: '#2dd4bf', area: 'rgba(45, 212, 191, 0.25)' },
            { color: '#f472b6', area: 'rgba(244, 114, 182, 0.25)' },
            { color: '#a855f7', area: 'rgba(168, 85, 247, 0.25)' }
          ]
          const p = palette[idx % palette.length]
          return {
            ...item,
            itemStyle: { color: p.color },
            areaStyle: { color: p.area },
            lineStyle: { width: 2 }
          }
        })
      }]
    })
  }

  // ✅ 饼图 - 优化布局，处理 0 值情况
  if (pieChart.value && !charts.pie) {
    charts.pie = echarts.init(pieChart.value)
    const pieData = props.chartData?.pie || defaultChartData.pie
    const total = pieData.reduce((sum, item) => sum + item.value, 0)
    
    charts.pie.setOption({
      backgroundColor: 'transparent',
      tooltip: { 
        trigger: 'item',
        formatter: '{b}: {c} ({d}%)',
        backgroundColor: 'rgba(15, 23, 42, 0.9)',
        borderColor: 'rgba(45, 212, 191, 0.3)',
        textStyle: { color: '#f8fafc' }
      },
      legend: { 
        top: '5%', 
        left: 'center', 
        textStyle: { color: '#94a3b8', fontSize: 11 },
        itemWidth: 12,
        itemHeight: 12,
        itemGap: 15
      },
      series: [{
        type: 'pie',
        radius: ['50%', '70%'],
        avoidLabelOverlap: true,
        itemStyle: {
          borderRadius: 6,
          borderColor: 'rgba(15, 23, 42, 0.8)',
          borderWidth: 2
        },
        label: {
          show: true,
          formatter: function(params) {
            // ✅ 当值为 0 或占比小于 5% 时不显示 label
            const percent = (params.value / total) * 100
            if (params.value === 0 || percent < 5) {
              return ''
            }
            return '{name|' + params.name + '}\n{percent|' + percent.toFixed(1) + '%}'
          },
          rich: {
            name: {
              color: '#94a3b8',
              fontSize: 11,
              padding: [0, 0, 2, 0]
            },
            percent: {
              color: '#f8fafc',
              fontSize: 13,
              fontWeight: 'bold'
            }
          },
          position: 'outside'
        },
        labelLine: {
          show: true,
          length: 15,
          length2: 8,
          lineStyle: {
            color: 'rgba(148, 163, 184, 0.5)'
          }
        },
        emphasis: {
          label: {
            show: true,
            fontSize: 13,
            fontWeight: 'bold',
            color: '#f8fafc'
          },
          itemStyle: {
            shadowBlur: 10,
            shadowOffsetX: 0,
            shadowColor: 'rgba(0, 0, 0, 0.5)'
          }
        },
        data: pieData.map((item, idx) => ({
          ...item,
          itemStyle: {
            color: idx === 0 ? '#2dd4bf' : '#ef4444',
            shadowBlur: 8,
            shadowColor: `rgba(${idx === 0 ? '45, 212, 191' : '239, 68, 68'}, 0.3)`
          }
        }))
      }]
    })
  }

  // 折线图
  if (lineChart.value && !charts.line) {
    charts.line = echarts.init(lineChart.value)
    const lineData = props.chartData?.line || defaultChartData.line
    charts.line.setOption({
      backgroundColor: 'transparent',
      tooltip: { 
        trigger: 'axis',
        backgroundColor: 'rgba(15, 23, 42, 0.9)',
        borderColor: 'rgba(45, 212, 191, 0.3)',
        textStyle: { color: '#f8fafc' },
        axisPointer: { type: 'cross', label: { backgroundColor: '#2dd4bf' } }
      },
      grid: {
        left: '8%',
        right: '4%',
        bottom: '8%',
        top: '12%',
        containLabel: true
      },
      xAxis: { 
        type: 'category', 
        boundaryGap: false,
        data: lineData.days,
        axisLabel: { 
          color: '#94a3b8',
          fontSize: 10,
          rotate: 0
        },
        axisLine: { 
          lineStyle: { color: 'rgba(148, 163, 184, 0.3)' }
        },
        axisTick: { show: false }
      },
      yAxis: { 
        type: 'value',
        name: '成功率 (%)',
        nameTextStyle: { color: '#94a3b8', fontSize: 10 },
        min: 0,
        max: 100,
        interval: 10,
        axisLabel: { 
          color: '#94a3b8',
          fontSize: 10,
          formatter: '{value}%'
        },
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { 
          lineStyle: { 
            color: 'rgba(148, 163, 184, 0.1)',
            type: 'dashed'
          }
        }
      },
      series: [{
        data: lineData.rates,
        type: 'line',
        smooth: true,
        symbol: 'circle',
        symbolSize: 6,
        itemStyle: {
          color: '#f472b6',
          borderWidth: 2,
          borderColor: '#1e293b'
        },
        lineStyle: { 
          width: 2, 
          color: '#f472b6',
          shadowColor: 'rgba(244, 114, 182, 0.5)',
          shadowBlur: 8
        },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(244, 114, 182, 0.3)' },
            { offset: 1, color: 'rgba(244, 114, 182, 0.02)' }
          ])
        }
      }]
    })
  }
}

function updateCharts() {
  const radarData = props.chartData?.radar || defaultChartData.radar
  const pieData = props.chartData?.pie || defaultChartData.pie
  const lineData = props.chartData?.line || defaultChartData.line
  const total = pieData.reduce((sum, item) => sum + item.value, 0)

  // 更新雷达图
  if (charts.radar) {
    charts.radar.setOption({
      legend: { data: radarData.series.map(s => s.name) },
      radar: { indicator: radarData.indicator },
      series: [{
        data: radarData.series.map((item, idx) => {
          const palette = [
            { color: '#2dd4bf', area: 'rgba(45, 212, 191, 0.25)' },
            { color: '#f472b6', area: 'rgba(244, 114, 182, 0.25)' },
            { color: '#a855f7', area: 'rgba(168, 85, 247, 0.25)' }
          ]
          const p = palette[idx % palette.length]
          return {
            ...item,
            itemStyle: { color: p.color },
            areaStyle: { color: p.area },
            lineStyle: { width: 2 }
          }
        })
      }]
    })
  }

  // 更新饼图
  if (charts.pie) {
    charts.pie.setOption({
      series: [{
        label: {
          formatter: function(params) {
            const percent = (params.value / total) * 100
            if (params.value === 0 || percent < 5) {
              return ''
            }
            return '{name|' + params.name + '}\n{percent|' + percent.toFixed(1) + '%}'
          }
        },
        data: pieData.map((item, idx) => ({
          ...item,
          itemStyle: {
            color: idx === 0 ? '#2dd4bf' : '#ef4444',
            shadowBlur: 8,
            shadowColor: `rgba(${idx === 0 ? '45, 212, 191' : '239, 68, 68'}, 0.3)`
          }
        }))
      }]
    })
  }

  // 更新折线图
  if (charts.line) {
    charts.line.setOption({
      xAxis: { data: lineData.days },
      series: [{ data: lineData.rates }]
    })
  }
}

watch(() => props.chartData, () => {
  nextTick(updateCharts)
}, { deep: true })

watch(() => props.stats, () => {
  nextTick(updateCharts)
}, { deep: true })

onMounted(() => {
  nextTick(initCharts)
  window.addEventListener('resize', handleResize)
})

onUnmounted(() => {
  window.removeEventListener('resize', handleResize)
  Object.values(charts).forEach(chart => chart?.dispose())
})

function handleResize() {
  Object.values(charts).forEach(chart => chart?.resize())
}
</script>

<style scoped>
.dashboard-view {
  animation: slideUp 0.5s ease-out;
}

@keyframes slideUp {
  from { opacity: 0; transform: translateY(20px); }
  to { opacity: 1; transform: translateY(0); }
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 20px;
  margin-bottom: 25px;
}

.stat-card {
  background: var(--card-bg);
  border: 1px solid var(--border-color);
  border-radius: 16px;
  padding: 20px;
  backdrop-filter: blur(5px);
  transition: all 0.3s;
}

.stat-card:hover {
  border-color: var(--accent-color);
  transform: translateY(-2px);
}

.stat-title {
  font-size: 13px;
  color: var(--text-sub);
  margin-bottom: 10px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.stat-value {
  font-size: 32px;
  font-weight: 700;
  color: var(--text-main);
}

.stat-unit {
  font-size: 14px;
  color: var(--text-sub);
  margin-left: 4px;
}

.stat-change {
  font-size: 12px;
  margin-top: 8px;
  color: var(--text-sub);
}

.charts-grid {
  display: grid;
  grid-template-columns: 1.5fr 1fr;
  grid-template-rows: auto auto;
  gap: 20px;
}

.radar-card {
  grid-column: 1 / 2;
}

.pie-card {
  grid-column: 2 / 3;
}

.line-card {
  grid-column: 1 / 3;
}

.chart-header {
  font-size: 14px;
  color: var(--text-sub);
  margin-bottom: 12px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.chart-header i {
  color: var(--accent-color);
}

.chart-container {
  width: 100%;
  height: 260px;
}

@media (max-width: 1200px) {
  .stats-grid {
    grid-template-columns: repeat(2, 1fr);
  }
  
  .charts-grid {
    grid-template-columns: 1fr;
  }
  
  .radar-card,
  .pie-card,
  .line-card {
    grid-column: 1;
  }
}

@media (max-width: 768px) {
  .stats-grid {
    grid-template-columns: 1fr;
  }
}
</style>