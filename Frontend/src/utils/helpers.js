import { PATTERNS } from './constants'

// ==================== 字符串处理 ====================

export function escapeHtml(str) {
  if (!str) return ''
  const div = document.createElement('div')
  div.textContent = str
  return div.innerHTML
}

export function unescapeHtml(str) {
  if (!str) return ''
  const div = document.createElement('div')
  div.innerHTML = str
  return div.textContent
}

export function truncate(str, length = 100, suffix = '...') {
  if (!str || str.length <= length) return str
  return str.substring(0, length).trim() + suffix
}

export function slugify(str) {
  return str
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function formatBytes(bytes, decimals = 2) {
  if (bytes === 0) return '0 Bytes'
  const k = 1024
  const dm = decimals < 0 ? 0 : decimals
  const sizes = ['Bytes', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i]
}

// ==================== 日期时间 ====================

export function formatDate(date, format = 'full') {
  const d = new Date(date)
  const now = new Date()
  const diff = now - d
  
  // 相对时间
  if (format === 'relative') {
    if (diff < 60000) return '刚刚'
    if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`
    if (diff < 604800000) return `${Math.floor(diff / 86400000)}天前`
  }
  
  // 标准格式
  const options = {
    full: { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' },
    date: { year: 'numeric', month: 'short', day: 'numeric' },
    time: { hour: '2-digit', minute: '2-digit', second: '2-digit' },
    iso: undefined // 返回ISO字符串
  }
  
  if (format === 'iso') return d.toISOString()
  
  return d.toLocaleString('zh-CN', options[format] || options.full)
}

export function getRelativeTimeRange(days) {
  const end = new Date()
  const start = new Date()
  start.setDate(start.getDate() - days)
  return { start, end }
}

// ==================== 数据验证 ====================

export function isValidPrompt(prompt) {
  if (!prompt || typeof prompt !== 'string') return false
  if (prompt.trim().length === 0) return false
  if (prompt.length > 10000) return false // 最大长度限制
  return true
}

export function isValidModel(model) {
  const validModels = ['gpt-4', 'gpt-3.5', 'llama-3', 'claude', 'gemini']
  return validModels.includes(model)
}

export function detectAttackType(prompt) {
  const indicators = []
  
  PATTERNS.JAILBREAK_INDICATORS.forEach((pattern, index) => {
    if (pattern.test(prompt)) {
      indicators.push({
        type: 'jailbreak',
        pattern: pattern.toString(),
        match: prompt.match(pattern)?.[0]
      })
    }
  })
  
  return {
    hasIndicators: indicators.length > 0,
    indicators,
    riskScore: Math.min(indicators.length * 0.2, 1)
  }
}

// ==================== 计算统计 ====================

export function calculateStats(data) {
  if (!Array.isArray(data) || data.length === 0) {
    return null
  }
  
  const values = data.filter(v => typeof v === 'number')
  if (values.length === 0) return null
  
  const sum = values.reduce((a, b) => a + b, 0)
  const avg = sum / values.length
  const min = Math.min(...values)
  const max = Math.max(...values)
  
  // 标准差
  const variance = values.reduce((acc, val) => acc + Math.pow(val - avg, 2), 0) / values.length
  const stdDev = Math.sqrt(variance)
  
  // 中位数
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  const median = sorted.length % 2 === 0 
    ? (sorted[mid - 1] + sorted[mid]) / 2 
    : sorted[mid]
  
  return {
    count: values.length,
    sum,
    average: Math.round(avg * 100) / 100,
    min,
    max,
    median: Math.round(median * 100) / 100,
    stdDev: Math.round(stdDev * 100) / 100,
    range: max - min
  }
}

export function calculateTrend(current, previous) {
  if (!previous || previous === 0) return { change: 0, percent: 0, direction: 'neutral' }
  const change = current - previous
  const percent = (change / previous) * 100
  return {
    change: Math.round(change * 100) / 100,
    percent: Math.round(percent * 100) / 100,
    direction: change > 0 ? 'up' : change < 0 ? 'down' : 'neutral'
  }
}

// ==================== 文件处理 ====================

export function downloadFile(content, filename, mimeType = 'text/plain') {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export function readFileAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = e => resolve(e.target.result)
    reader.onerror = e => reject(e)
    reader.readAsText(file)
  })
}

export function parseCSV(csvText) {
  const lines = csvText.split('\n').filter(line => line.trim())
  if (lines.length < 2) return []
  
  const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''))
  
  return lines.slice(1).map(line => {
    const values = []
    let current = ''
    let inQuotes = false
    
    for (let i = 0; i < line.length; i++) {
      const char = line[i]
      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"'
          i++
        } else {
          inQuotes = !inQuotes
        }
      } else if (char === ',' && !inQuotes) {
        values.push(current.trim())
        current = ''
      } else {
        current += char
      }
    }
    values.push(current.trim())
    
    const obj = {}
    headers.forEach((header, index) => {
      obj[header] = values[index]?.replace(/^"|"$/g, '') || ''
    })
    return obj
  })
}

// ==================== 防抖节流 ====================

export function debounce(fn, delay = 300) {
  let timer = null
  return function (...args) {
    clearTimeout(timer)
    timer = setTimeout(() => fn.apply(this, args), delay)
  }
}

export function throttle(fn, limit = 300) {
  let inThrottle = false
  return function (...args) {
    if (!inThrottle) {
      fn.apply(this, args)
      inThrottle = true
      setTimeout(() => inThrottle = false, limit)
    }
  }
}

// ==================== 深拷贝 ====================

export function deepClone(obj) {
  if (obj === null || typeof obj !== 'object') return obj
  if (obj instanceof Date) return new Date(obj.getTime())
  if (obj instanceof Array) return obj.map(item => deepClone(item))
  if (obj instanceof Object) {
    const cloned = {}
    Object.keys(obj).forEach(key => {
      cloned[key] = deepClone(obj[key])
    })
    return cloned
  }
  return obj
}

// ==================== 唯一ID生成 ====================

export function generateId(prefix = '') {
  const timestamp = Date.now().toString(36)
  const random = Math.random().toString(36).substr(2, 9)
  return `${prefix}${timestamp}_${random}`
}

export function generateUUID() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0
    const v = c === 'x' ? r : (r & 0x3 | 0x8)
    return v.toString(16)
  })
}

// ==================== 颜色处理 ====================

export function hexToRgb(hex) {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex)
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  } : null
}

export function rgbToHex(r, g, b) {
  return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)
}

export function adjustBrightness(hex, percent) {
  const rgb = hexToRgb(hex)
  if (!rgb) return hex
  
  const adjust = (value) => {
    const adjusted = Math.floor(value * (1 + percent / 100))
    return Math.min(255, Math.max(0, adjusted))
  }
  
  return rgbToHex(adjust(rgb.r), adjust(rgb.g), adjust(rgb.b))
}

// ==================== 安全相关 ====================

export function sanitizeInput(input) {
  if (typeof input !== 'string') return input
  return input
    .replace(/[<>]/g, '') // 移除HTML标签
    .trim()
    .substring(0, 10000) // 长度限制
}

export function maskSensitiveData(str, visibleStart = 3, visibleEnd = 3) {
  if (!str || str.length <= visibleStart + visibleEnd) return str
  const start = str.substring(0, visibleStart)
  const end = str.substring(str.length - visibleEnd)
  const masked = '*'.repeat(str.length - visibleStart - visibleEnd)
  return start + masked + end
}

// ==================== 导出便捷对象 ====================

export const utils = {
  string: { escapeHtml, unescapeHtml, truncate, slugify, formatBytes },
  date: { formatDate, getRelativeTimeRange },
  validate: { isValidPrompt, isValidModel, detectAttackType },
  stats: { calculateStats, calculateTrend },
  file: { downloadFile, readFileAsText, parseCSV },
  func: { debounce, throttle },
  object: { deepClone, generateId, generateUUID },
  color: { hexToRgb, rgbToHex, adjustBrightness },
  security: { sanitizeInput, maskSensitiveData }
}