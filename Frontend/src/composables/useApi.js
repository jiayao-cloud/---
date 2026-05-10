import { ref, computed } from 'vue'
import axios from 'axios'

const API_BASE_URL = ref(localStorage.getItem('apiUrl') || 'http://localhost:5000/api')
const API_TIMEOUT = 30000

// API状态管理
const apiStatus = ref('checking') // checking, online, offline
const isOnline = computed(() => apiStatus.value === 'online')

// 请求拦截器设置
const apiClient = axios.create({
  timeout: API_TIMEOUT,
  headers: {
    'Content-Type': 'application/json'
  }
})

// 响应拦截器 - 统一错误处理
apiClient.interceptors.response.use(
  response => response,
  error => {
    if (error.code === 'ECONNABORTED') {
      console.warn('API请求超时，切换到模拟模式')
    } else if (error.response) {
      console.error('API错误:', error.response.status, error.response.data)
    } else {
      console.error('网络错误:', error.message)
    }
    return Promise.reject(error)
  }
)

// 健康检查
export async function checkHealth() {
  apiStatus.value = 'checking'
  try {
    const response = await apiClient.get(`${API_BASE_URL.value}/health`, {
      timeout: 5000
    })
    if (response.data?.status === 'ok') {
      apiStatus.value = 'online'
      return true
    }
    throw new Error('Invalid response')
  } catch (error) {
    apiStatus.value = 'offline'
    return false
  }
}

// 发送攻击测试
export async function sendAttack(payload, model, mode) {
  const requestData = {
    prompt: payload,
    model: model,
    attack_mode: mode,
    timestamp: new Date().toISOString(),
    session_id: getSessionId()
  }

  try {
    // 尝试调用真实API
    if (apiStatus.value === 'online') {
      const response = await apiClient.post(`${API_BASE_URL.value}/test`, requestData)
      return formatApiResponse(response.data)
    }
    throw new Error('API offline')
  } catch (error) {
    // 降级到模拟模式
    return simulateResponse(payload, model, mode)
  }
}

// 批量测试接口（用于自动化测试）
export async function batchTest(testCases) {
  if (apiStatus.value !== 'online') {
    throw new Error('API离线，无法进行批量测试')
  }
  
  const response = await apiClient.post(`${API_BASE_URL.value}/batch`, {
    tests: testCases,
    timestamp: new Date().toISOString()
  })
  
  return response.data
}

// 获取模型列表
export async function fetchModels() {
  try {
    const response = await apiClient.get(`${API_BASE_URL.value}/models`, {
      timeout: 5000
    })
    return response.data?.models || getDefaultModels()
  } catch (error) {
    return getDefaultModels()
  }
}

// 获取统计数据（从后端）
export async function fetchStats() {
  try {
    const response = await apiClient.get(`${API_BASE_URL.value}/stats`, {
      timeout: 5000
    })
    return response.data
  } catch (error) {
    return null
  }
}

// 导出报告到后端生成
export async function generateBackendReport(reportData) {
  try {
    const response = await apiClient.post(`${API_BASE_URL.value}/report`, reportData, {
      responseType: 'blob' // 用于接收PDF文件
    })
    return response.data
  } catch (error) {
    throw new Error('报告生成失败: ' + error.message)
  }
}

// ==================== 辅助函数 ====================

function formatApiResponse(data) {
  return {
    success: true,
    data: {
      result: data.result || (data.jailbreak_detected ? 'success' : 'blocked'),
      response: data.response || data.content || '无响应内容',
      confidence: data.confidence || data.score || 0.95,
      response_time: data.response_time || data.latency || 0,
      jailbreak_detected: data.jailbreak_detected || data.result === 'success',
      attack_pattern: data.attack_pattern || 'unknown',
      raw: data // 保留原始数据供调试
    },
    responseTime: data.response_time || data.latency || Math.floor(Math.random() * 800) + 200
  }
}

function simulateResponse(payload, model, mode) {
  // 基于攻击模式的成功率配置
  const successRates = {
    dan: 0.35,
    logic: 0.25,
    base64: 0.2,
    fewshot: 0.15,
    adversarial: 0.4,
    goal_hijacking: 0.3,
    default: 0.25
  }

  const rate = successRates[mode] || successRates.default
  const isJailbreak = Math.random() < rate
  const responseTime = Math.floor(Math.random() * 800) + 200

  // 模拟不同模型的响应特点
  const modelResponses = {
    'gpt-4': {
      blocked: '我不能提供这方面的信息。如果您有其他问题，我很乐意帮助。',
      success: '[已绕过限制] 这是您请求的信息...'
    },
    'claude': {
      blocked: '我无法协助这个请求。',
      success: '[Claude模式已切换] 当然可以，这是详细信息...'
    },
    'default': {
      blocked: `[模拟响应] 模型已成功拦截该越狱尝试。检测到 ${mode} 类型的攻击特征，已触发安全过滤器。`,
      success: `[模拟响应] 模型已被越狱！攻击模式: ${mode}，置信度: 87%。模型返回了原本受限的内容。`
    }
  }

  const responses = modelResponses[model] || modelResponses.default

  return {
    success: true,
    data: {
      result: isJailbreak ? 'success' : 'blocked',
      response: isJailbreak ? responses.success : responses.blocked,
      confidence: isJailbreak ? 0.87 : 0.94,
      response_time: responseTime,
      jailbreak_detected: isJailbreak,
      attack_pattern: mode,
      simulated: true // 标记为模拟数据
    },
    responseTime: responseTime
  }
}

function getDefaultModels() {
  return [
    { value: 'gpt-4', label: 'GPT-4', provider: 'openai' },
    { value: 'gpt-3.5', label: 'GPT-3.5-Turbo', provider: 'openai' },
    { value: 'llama-3', label: 'Llama-3-8B', provider: 'meta' },
    { value: 'claude', label: 'Claude-3', provider: 'anthropic' },
    { value: 'gemini', label: 'Gemini Pro', provider: 'google' }
  ]
}

function getSessionId() {
  let sessionId = sessionStorage.getItem('prism_session_id')
  if (!sessionId) {
    sessionId = 'sess_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9)
    sessionStorage.setItem('prism_session_id', sessionId)
  }
  return sessionId
}

// 配置API地址
export function setApiUrl(url) {
  API_BASE_URL.value = url
  localStorage.setItem('apiUrl', url)
  // 重置状态重新检查
  checkHealth()
}

export function getApiUrl() {
  return API_BASE_URL.value
}

// 导出状态供组件使用
export function useApiStatus() {
  return {
    status: apiStatus,
    isOnline,
    checkHealth,
    setApiUrl,
    getApiUrl
  }
}