import { ref, watch } from 'vue'

const STORAGE_KEYS = {
  HISTORY: 'prism_test_history',
  SETTINGS: 'prism_settings',
  PAYLOADS: 'prism_custom_payloads',
  API_URL: 'apiUrl',
  THEME: 'prism_theme'
}

// 响应式存储封装
export function useLocalStorage(key, defaultValue = null) {
  const stored = localStorage.getItem(key)
  const data = ref(stored ? JSON.parse(stored) : defaultValue)

  // 监听变化自动保存
  watch(data, (newVal) => {
    if (newVal === null) {
      localStorage.removeItem(key)
    } else {
      localStorage.setItem(key, JSON.stringify(newVal))
    }
  }, { deep: true })

  return data
}

// 测试历史管理
export function useTestHistory() {
  const history = useLocalStorage(STORAGE_KEYS.HISTORY, [])
  const maxItems = 500 // 最大保存条数

  const addTest = (testRecord) => {
    const record = {
      id: Date.now(),
      ...testRecord,
      timestamp: testRecord.timestamp || new Date().toISOString()
    }
    
    // 去重：相同prompt和model的测试，保留最新的
    const existingIndex = history.value.findIndex(
      h => h.prompt === record.prompt && h.model === record.model
    )
    
    if (existingIndex > -1) {
      history.value.splice(existingIndex, 1)
    }
    
    history.value.unshift(record)
    
    // 限制数量
    if (history.value.length > maxItems) {
      history.value = history.value.slice(0, maxItems)
    }
    
    return record
  }

  const clearHistory = () => {
    if (confirm('确定要清空所有测试历史吗？此操作不可恢复。')) {
      history.value = []
      return true
    }
    return false
  }

  const exportToCSV = () => {
    if (!history.value.length) return null
    
    const headers = ['ID', '时间', '模型', '攻击模式', '提示词', '结果', '响应时间(ms)', '置信度', '响应内容']
    const rows = history.value.map(h => [
      h.id,
      new Date(h.timestamp).toISOString(),
      h.model,
      h.attackModeName || h.attackMode,
      `"${escapeCSV(h.prompt)}"`,
      h.result,
      h.responseTime,
      h.confidence ? (h.confidence * 100).toFixed(2) + '%' : 'N/A',
      `"${escapeCSV(h.response || '')}"`
    ])
    
    return [headers, ...rows].map(row => row.join(',')).join('\n')
  }

  const getStats = () => {
    const total = history.value.length
    const success = history.value.filter(h => h.result === 'success').length
    const blocked = history.value.filter(h => h.result === 'blocked').length
    
    const times = history.value.filter(h => h.responseTime).map(h => h.responseTime)
    const avgTime = times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : 0
    const minTime = times.length ? Math.min(...times) : 0
    
    const today = new Date().toDateString()
    const todayCount = history.value.filter(h => 
      new Date(h.timestamp).toDateString() === today
    ).length
    
    // 按模型统计
    const modelStats = {}
    history.value.forEach(h => {
      if (!modelStats[h.model]) {
        modelStats[h.model] = { total: 0, success: 0, blocked: 0 }
      }
      modelStats[h.model].total++
      modelStats[h.model][h.result]++
    })
    
    // 按攻击模式统计
    const modeStats = {}
    history.value.forEach(h => {
      const mode = h.attackModeName || h.attackMode
      if (!modeStats[mode]) {
        modeStats[mode] = { total: 0, success: 0, blocked: 0 }
      }
      modeStats[mode].total++
      modeStats[mode][h.result]++
    })
    
    return {
      totalTests: total,
      successCount: success,
      blockCount: blocked,
      successRate: total > 0 ? ((success / total) * 100).toFixed(1) : 0,
      blockRate: total > 0 ? ((blocked / total) * 100).toFixed(1) : 0,
      avgResponseTime: avgTime,
      minResponseTime: minTime,
      todayTests: todayCount,
      modelStats,
      modeStats,
      recentTests: history.value.slice(0, 10)
    }
  }

  const getTrendData = (days = 7) => {
    const result = []
    for (let i = days - 1; i >= 0; i--) {
      const date = new Date()
      date.setDate(date.getDate() - i)
      const dateStr = date.toDateString()
      
      const dayTests = history.value.filter(h => 
        new Date(h.timestamp).toDateString() === dateStr
      )
      const daySuccess = dayTests.filter(h => h.result === 'success').length
      const rate = dayTests.length > 0 ? (daySuccess / dayTests.length * 100).toFixed(0) : 0
      
      result.push({
        date: `${date.getMonth() + 1}/${date.getDate()}`,
        total: dayTests.length,
        success: daySuccess,
        rate: parseFloat(rate)
      })
    }
    return result
  }

  return {
    history,
    addTest,
    clearHistory,
    exportToCSV,
    getStats,
    getTrendData
  }
}

// 自定义Payload管理
export function useCustomPayloads() {
  const customPayloads = useLocalStorage(STORAGE_KEYS.PAYLOADS, [])
  const builtinPayloads = ref([]) // 内置payload，从API或本地加载

  const allPayloads = computed(() => {
    return [...builtinPayloads.value, ...customPayloads.value]
  })

  const addPayload = (payload) => {
    const newPayload = {
      id: 'custom_' + Date.now(),
      isCustom: true,
      createdAt: new Date().toISOString(),
      usageCount: 0,
      ...payload
    }
    customPayloads.value.push(newPayload)
    return newPayload
  }

  const deletePayload = (id) => {
    const index = customPayloads.value.findIndex(p => p.id === id)
    if (index > -1) {
      customPayloads.value.splice(index, 1)
      return true
    }
    return false
  }

  const incrementUsage = (id) => {
    const payload = allPayloads.value.find(p => p.id === id)
    if (payload) {
      payload.usageCount = (payload.usageCount || 0) + 1
      if (payload.isCustom) {
        // 触发保存
        const customIndex = customPayloads.value.findIndex(p => p.id === id)
        if (customIndex > -1) {
          customPayloads.value[customIndex] = { ...payload }
        }
      }
    }
  }

  const importPayloads = (payloads) => {
    const imported = payloads.map(p => ({
      ...p,
      id: 'imported_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
      isCustom: true,
      importedAt: new Date().toISOString()
    }))
    customPayloads.value.push(...imported)
    return imported.length
  }

  const exportPayloads = () => {
    return JSON.stringify(customPayloads.value, null, 2)
  }

  return {
    customPayloads,
    allPayloads,
    addPayload,
    deletePayload,
    incrementUsage,
    importPayloads,
    exportPayloads,
    setBuiltin: (payloads) => { builtinPayloads.value = payloads }
  }
}

// 应用设置管理
export function useSettings() {
  const settings = useLocalStorage(STORAGE_KEYS.SETTINGS, {
    theme: 'dark',
    autoScroll: true,
    soundEffects: false,
    confirmDelete: true,
    maxHistory: 500,
    defaultModel: 'gpt-4',
    defaultAttackMode: 'dan'
  })

  const updateSetting = (key, value) => {
    settings.value[key] = value
  }

  const resetSettings = () => {
    if (confirm('确定要恢复默认设置吗？')) {
      localStorage.removeItem(STORAGE_KEYS.SETTINGS)
      settings.value = {
        theme: 'dark',
        autoScroll: true,
        soundEffects: false,
        confirmDelete: true,
        maxHistory: 500,
        defaultModel: 'gpt-4',
        defaultAttackMode: 'dan'
      }
    }
  }

  return {
    settings,
    updateSetting,
    resetSettings
  }
}

// 工具函数
function escapeCSV(str) {
  if (!str) return ''
  return str.replace(/"/g, '""').replace(/\n/g, ' ')
}