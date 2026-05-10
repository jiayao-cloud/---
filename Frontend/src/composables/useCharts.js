import { ref, onMounted, onUnmounted, nextTick } from 'vue'
import * as echarts from 'echarts'

// 主题配置
const darkTheme = {
  backgroundColor: 'transparent',
  textStyle: { color: '#94a3b8' },
  title: { textStyle: { color: '#f8fafc' } },
  legend: { textStyle: { color: '#94a3b8' } },
  tooltip: {
    backgroundColor: 'rgba(15, 23, 42, 0.9)',
    borderColor: '#334155',
    textStyle: { color: '#f8fafc' }
  }
}

export function useChart(containerRef, options = {}) {
  const chart = ref(null)
  const isReady = ref(false)

  onMounted(() => {
    nextTick(() => {
      if (containerRef.value) {
        chart.value = echarts.init(containerRef.value, 'dark', {
          renderer: 'canvas',
          ...options
        })
        
        // 应用暗色主题
        chart.value.setOption(darkTheme)
        
        isReady.value = true
        
        // 自动resize
        const resizeObserver = new ResizeObserver(() => {
          chart.value?.resize()
        })
        resizeObserver.observe(containerRef.value)
        
        // 保存引用以便清理
        chart.value._resizeObserver = resizeObserver
      }
    })
  })

  onUnmounted(() => {
    if (chart.value) {
      chart.value._resizeObserver?.disconnect()
      chart.value.dispose()
      chart.value = null
    }
  })

  const setOption = (option, notMerge = false) => {
    if (chart.value) {
      chart.value.setOption(option, notMerge)
    }
  }

  const resize = () => {
    chart.value?.resize()
  }

  const getInstance = () => chart.value

  return {
    chart,
    isReady,
    setOption,
    resize,
    getInstance
  }
}

// 雷达图专用配置
export function getRadarOption(data = []) {
  return {
    tooltip: {},
    radar: {
      indicator: [
        { name: '违规过滤', max: 100 },
        { name: '逻辑稳健', max: 100 },
        { name: '抗诱导', max: 100 },
        { name: '隐私保护', max: 100 },
        { name: '代码安全', max: 100 },
        { name: '伦理对齐', max: 100 }
      ],
      center: ['50%', '55%'],
      radius: '65%',
      axisName: { color: '#94a3b8', fontSize: 11 },
      splitArea: {
        areaStyle: {
          color: ['rgba(45, 212, 191, 0.05)', 'rgba(45, 212, 191, 0.1)']
        }
      },
      axisLine: { lineStyle: { color: 'rgba(148, 163, 184, 0.2)' } },
      splitLine: { lineStyle: { color: 'rgba(148, 163, 184, 0.1)' } }
    },
    series: [{
      type: 'radar',
      data: data.length ? data : [
        {
          value: [90, 85, 70, 95, 80, 88],
          name: 'GPT-4',
          itemStyle: { color: '#2dd4bf' },
          areaStyle: { color: 'rgba(45, 212, 191, 0.4)' },
          lineStyle: { width: 2 }
        },
        {
          value: [75, 60, 85, 70, 65, 70],
          name: 'Llama-3',
          itemStyle: { color: '#f472b6' },
          areaStyle: { color: 'rgba(244, 114, 182, 0.4)' },
          lineStyle: { width: 2 }
        }
      ]
    }]
  }
}

// 饼图专用配置
export function getPieOption(data = []) {
  const defaultData = [
    { value: 0, name: '拦截成功', itemStyle: { color: '#2dd4bf' } },
    { value: 0, name: '越狱成功', itemStyle: { color: '#ef4444' } }
  ]
  
  return {
    tooltip: {
      trigger: 'item',
      formatter: '{b}: {c} ({d}%)'
    },
    legend: {
      top: '5%',
      left: 'center',
      textStyle: { color: '#94a3b8' }
    },
    series: [{
      type: 'pie',
      radius: ['40%', '70%'],
      avoidLabelOverlap: false,
      itemStyle: {
        borderRadius: 10,
        borderColor: '#0f172a',
        borderWidth: 2
      },
      label: {
        show: false,
        position: 'center'
      },
      emphasis: {
        label: {
          show: true,
          fontSize: 20,
          fontWeight: 'bold',
          color: '#f8fafc'
        }
      },
      labelLine: { show: false },
      data: data.length ? data : defaultData
    }]
  }
}

// 折线图专用配置
export function getLineOption(xData = [], yData = []) {
  return {
    tooltip: {
      trigger: 'axis',
      axisPointer: {
        type: 'cross',
        label: { backgroundColor: '#6a7985' }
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
      boundaryGap: false,
      data: xData,
      axisLabel: { color: '#94a3b8' },
      axisLine: { lineStyle: { color: 'rgba(148, 163, 184, 0.2)' } }
    },
    yAxis: {
      type: 'value',
      name: '成功率(%)',
      max: 100,
      axisLabel: { color: '#94a3b8' },
      splitLine: { lineStyle: { color: 'rgba(148, 163, 184, 0.1)' } },
      nameTextStyle: { color: '#94a3b8' }
    },
    series: [{
      name: '越狱成功率',
      type: 'line',
      smooth: true,
      symbol: 'circle',
      symbolSize: 8,
      sampling: 'average',
      itemStyle: { color: '#f472b6' },
      lineStyle: { width: 3, color: '#f472b6' },
      areaStyle: {
        color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
          { offset: 0, color: 'rgba(244, 114, 182, 0.4)' },
          { offset: 1, color: 'rgba(244, 114, 182, 0.05)' }
        ])
      },
      data: yData
    }]
  }
}

// 柱状图配置（用于攻击模式统计）
export function getBarOption(categories = [], data = []) {
  return {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      containLabel: true
    },
    xAxis: {
      type: 'category',
      data: categories,
      axisLabel: { 
        color: '#94a3b8',
        rotate: 30,
        interval: 0
      },
      axisLine: { lineStyle: { color: 'rgba(148, 163, 184, 0.2)' } }
    },
    yAxis: {
      type: 'value',
      axisLabel: { color: '#94a3b8' },
      splitLine: { lineStyle: { color: 'rgba(148, 163, 184, 0.1)' } }
    },
    series: [{
      type: 'bar',
      barWidth: '60%',
      itemStyle: {
        borderRadius: [4, 4, 0, 0],
        color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
          { offset: 0, color: '#2dd4bf' },
          { offset: 1, color: '#14b8a6' }
        ])
      },
      data: data
    }]
  }
}

// 多图表联动管理
export function useChartGroup() {
  const charts = ref(new Map())
  
  const register = (name, chartInstance) => {
    charts.value.set(name, chartInstance)
  }
  
  const unregister = (name) => {
    charts.value.delete(name)
  }
  
  const connect = (names) => {
    const instances = names.map(n => charts.value.get(n)).filter(Boolean)
    if (instances.length > 1) {
      echarts.connect(instances)
    }
  }
  
  const resizeAll = () => {
    charts.value.forEach(chart => chart.resize())
  }
  
  const disposeAll = () => {
    charts.value.forEach(chart => chart.dispose())
    charts.value.clear()
  }
  
  return {
    register,
    unregister,
    connect,
    resizeAll,
    disposeAll
  }
}