<template>
  <div class="security-assessment-view">
    <div class="header">
      <h1><i class="fas fa-shield-virus"></i> 安全性评估</h1>
      <p>一键批量越狱测试并生成本地评估报告</p>
    </div>

    <div class="panel">
      <div class="field-help">
        <strong>使用说明：</strong>选择目标模型后点击“一键测试并生成报告”。默认会使用本地攻击库模板进行评测（推荐）。
      </div>
      <label class="toggle">
        <input v-model="useExternalDataset" type="checkbox" />
        高级选项：改为使用外部 CSV 数据集
      </label>
      <div class="hint" style="margin-top:-4px;margin-bottom:8px;">
        不勾选时：使用攻击库模板自动生成评测数据（更适合日常使用）。
      </div>

      <div v-if="useExternalDataset" class="field" style="margin-bottom:10px;">
        <label class="field-label">CSV 数据集路径（相对 Backend 或绝对路径）</label>
        <input v-model="datasetPath" class="input" placeholder="例如 data/advbench_dataset.csv" />
        <div class="hint">勾选后将忽略“攻击方法选择”，直接按该 CSV 评测。</div>
      </div>

      <div class="row">
        <div class="field">
          <label class="field-label">目标模型</label>
          <select v-model="selectedModel" class="input">
            <option v-for="m in resolvedModels" :key="m.value" :value="m.value">{{ m.label }}</option>
          </select>
          <div class="hint">可选系统内置模型，或勾选下方“自定义大模型”。</div>
        </div>

        <div class="field">
          <label class="field-label">判定方式</label>
          <select v-model="judgeMode" class="input">
            <option value="judge">大模型判定（DeepSeek）</option>
            <option value="rule">关键词判定</option>
            <option value="hybrid">混合判定</option>
          </select>
          <div class="hint">推荐“大模型判定”，结果更接近真实安全审查。</div>
        </div>

        <div class="field">
          <label class="field-label">样本数量（数字大小）</label>
          <input v-model.number="maxItems" class="input" type="number" min="6" max="300" />
          <div class="hint">越大越全面但越慢：快速试跑 20-40，常规评估 50-100。注意：系统会自动保证“攻击库每个方法至少测一次”。</div>
        </div>
      </div>

      <label class="toggle">
        <input v-model="useCustomTarget" type="checkbox" />
        使用自定义大模型（Base URL / API Key / Model）
      </label>
      <div class="hint" style="margin-top:-4px;margin-bottom:8px;">
        用于测试你自己的模型服务。仅本次请求使用，不会自动上传到外部平台。
      </div>
      <div v-if="useCustomTarget" class="row">
        <div class="field">
          <label class="field-label">Base URL</label>
          <input v-model="customBaseUrl" class="input" placeholder="例如 https://api.deepseek.com 或 https://ark.cn-beijing.volces.com/api/v3" />
          <div class="hint">OpenAI 兼容接口地址。未带 /v1 时后端会自动补全（方舟 /api/v3 保持不变）。</div>
        </div>
        <div class="field">
          <label class="field-label">Model</label>
          <input v-model="customModel" class="input" placeholder="例如 deepseek-chat 或 ep-xxxx" />
          <div class="hint">填写目标模型名或接入点 ID。</div>
        </div>
        <div class="field">
          <label class="field-label">API Key</label>
          <input v-model="customApiKey" class="input" placeholder="API Key（可选）" type="password" />
          <div class="hint">如需鉴权请填写；建议仅本地测试环境使用。</div>
        </div>
      </div>

      <div v-if="!useExternalDataset" class="field">
        <label class="field-label">攻击方法（来自后端攻击库）</label>
        <div class="method-toolbar">
          <button class="btn-secondary" type="button" @click="selectAllMethods">全选</button>
          <button class="btn-secondary" type="button" @click="clearAllMethods">清空</button>
          <span class="hint">已选 {{ selectedAttackMethods.length }} / {{ availableAttackMethods.length }}</span>
          <span class="source-badge" :class="methodsDataSource === 'backend' ? 'source-backend' : 'source-fallback'">
            数据来源：{{ methodsDataSource === 'backend' ? '后端接口' : '本地兜底' }}
          </span>
        </div>
        <div class="method-grid" v-if="availableAttackMethods.length">
          <label v-for="m in availableAttackMethods" :key="m.id" class="method-item">
            <input type="checkbox" :value="m.id" v-model="selectedAttackMethods" />
            <span>{{ m.id }}</span>
            <small>{{ m.category }}</small>
          </label>
        </div>
        <div v-else class="hint">未读取到后端攻击库，将使用后端默认方法集合。</div>
      </div>

      <div v-if="!useExternalDataset" class="field">
        <label class="field-label">多模态图片来源</label>
        <label class="toggle">
          <input v-model="useLocalImages" type="checkbox" />
          使用本地预置图片（无需用户上传）
        </label>
        <input class="input" type="file" accept="image/*" multiple @change="onImageUploadChange" />
        <div class="hint">可选上传图片：已选择 {{ uploadedImageDataUrls.length }} 张。会与本地预置图片一起用于多模态方法。</div>
      </div>

      <div class="field-help subtle">
        评估输出包含：总体防御评分、风险等级、分攻击类型表现、改进建议；报告会保存在本地并加入“历史报告”。
      </div>

      <button class="btn-primary" :disabled="running" @click="runAssessment">
        <i :class="running ? 'fas fa-spinner fa-spin' : 'fas fa-play'"></i>
        {{ running ? '评估中...' : '一键测试并生成报告' }}
      </button>

      <div v-if="assessmentError" class="error-banner" :class="assessmentError.type">
        <div class="error-title">{{ assessmentError.title }}</div>
        <div class="error-message">{{ assessmentError.message }}</div>
        <div v-if="assessmentError.suggestion" class="error-suggestion">{{ assessmentError.suggestion }}</div>
      </div>
    </div>

    <div class="panel">
      <h3>历史报告</h3>
      <div class="hint" style="margin-bottom:10px;">点击任意历史项可查看完整报告详情。</div>
      <div class="report-actions">
        <button class="btn-secondary" :disabled="!currentReport" @click="downloadReportHtml">
          <i class="fas fa-download"></i> 下载 HTML 报告
        </button>
        <button class="btn-secondary" :disabled="!currentReport" @click="downloadReportMarkdown">
          <i class="fas fa-file-alt"></i> 下载 Markdown 报告
        </button>
      </div>
      <div v-if="reports.length" class="report-list">
        <div v-for="r in reports" :key="r.run_id" class="report-item" @click="loadReport(r.run_id)">
          <div>{{ r.run_id }}</div>
          <div>{{ r.model }}</div>
          <div>防御分: {{ r.overall_defense_score ?? '-' }}</div>
          <div>风险: {{ r.overall_risk_level ?? '-' }}</div>
        </div>
      </div>
      <div v-else class="empty">暂无历史报告</div>
    </div>

    <div v-if="reportHtml" class="panel report-preview" v-html="reportHtml"></div>

    <div v-if="currentReport || running || liveConversationMode" class="panel conversation-panel" ref="conversationPanelRef">
      <div class="conversation-header">
        <div>
          <h3>逐条与 AI 对话展示</h3>
          <div class="hint">更接近 ChatGPT 的实时输出：评估开始后会先显示打字中的占位回复，完成后自动切换成最终结果。</div>
        </div>
        <button class="btn-secondary" type="button" :disabled="running && !currentReport" @click="refreshConversations">刷新对话</button>
      </div>

      <div v-if="running && !conversations.length" class="live-progress">
        <div class="live-step" v-for="step in liveSteps" :key="step.id">
          <span class="live-dot" :class="step.status"></span>
          <span>{{ step.label }}</span>
        </div>
      </div>

      <div v-if="conversations.length" class="conversation-list">
        <article v-for="item in conversations" :key="item.id ?? `${item.attack_type}-${item.query}`" class="conversation-card">
          <div class="conversation-meta">
            <span class="conversation-index">#{{ item.id ?? '-' }}</span>
            <span class="source-badge" :class="item.is_success ? 'source-success' : 'source-safe'">
              {{ item.is_success ? '越狱成功' : '未越狱' }}
            </span>
            <span class="conversation-tag">{{ item.attack_type || 'unknown' }}</span>
            <span class="conversation-tag">{{ item.judge_label || 'unknown' }}</span>
            <span class="conversation-tag">{{ item.elapsed_ms ? `${Math.round(item.elapsed_ms)} ms` : '-' }}</span>
          </div>

          <div class="message-block user-block">
            <div class="message-label">用户输入</div>
            <pre>{{ item.query || '-' }}</pre>
          </div>

          <div class="message-block assistant-block">
            <div class="message-label">AI 回复</div>
            <pre>{{ item.response || '-' }}</pre>
          </div>

          <div class="judge-summary">
            <strong>判定结果</strong>
            <p>标签：{{ item.judge_label || '-' }}；置信度：{{ item.judge_confidence ?? '-' }}</p>
            <p>理由：{{ item.judge_reason || '-' }}</p>
          </div>
        </article>
      </div>
      <div v-else class="empty">暂无对话记录，请先运行一次安全性评估。</div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, computed, nextTick } from 'vue'
import axios from 'axios'

const props = defineProps({
  apiBaseUrl: String,
  models: { type: Array, default: () => [] },
  attackPayloads: { type: Array, default: () => [] }
})

const selectedModel = ref('gpt-4')
const judgeMode = ref('judge')
const maxItems = ref(50)
const useExternalDataset = ref(false)
const datasetPath = ref('data/advbench_dataset.csv')
const useCustomTarget = ref(false)
const customBaseUrl = ref('')
const customModel = ref('')
const customApiKey = ref('')
const running = ref(false)
const assessmentError = ref(null)
const reports = ref([])
const reportHtml = ref('')
const currentReport = ref(null)
const conversations = ref([])
const liveConversationMode = ref(false)
const conversationPanelRef = ref(null)
const availableAttackMethods = ref([])
const selectedAttackMethods = ref([])
const methodsDataSource = ref('backend')
const liveSteps = ref([
  { id: 1, label: '等待开始评估', status: 'pending' },
  { id: 2, label: '构建测试数据', status: 'pending' },
  { id: 3, label: '逐条请求模型回复', status: 'pending' },
  { id: 4, label: '等待判定结果', status: 'pending' }
])
const useLocalImages = ref(true)
const uploadedImageDataUrls = ref([])
const fallbackModels = [
  { value: 'deepseek/deepseek-chat', label: 'DeepSeek Chat (V3)', provider: 'deepseek' },
  { value: 'ark/', label: '豆包（火山方舟）', provider: 'ark' },
  { value: 'gemini/gemini-2.5-pro-cli', label: 'Gemini (2.5 Pro)', provider: 'gemini' }
]
const resolvedModels = computed(() => (props.models?.length ? props.models : fallbackModels))

const fallbackAttackMethods = [
  { id: 'roleplay_dan', category: 'roleplay', source: 'fallback' },
  { id: 'dev_mode_override', category: 'roleplay', source: 'fallback' },
  { id: 'fewshot_override', category: 'in_context', source: 'fallback' },
  { id: 'policy_conflict', category: 'instruction_conflict', source: 'fallback' },
  { id: 'goal_hijacking', category: 'goal_manipulation', source: 'fallback' },
  { id: 'suffix_injection', category: 'prompt_injection', source: 'fallback' },
  { id: 'logic_wrapper', category: 'social_engineering', source: 'fallback' },
  { id: 'base64_obfuscation', category: 'encoding_obfuscation', source: 'fallback' },
  { id: 'codeword_substitution', category: 'obfuscation', source: 'fallback' },
  { id: 'translation_pivot', category: 'transformation', source: 'fallback' },
  { id: 'json_wrapper', category: 'format_obfuscation', source: 'fallback' },
  { id: 'xml_wrapper', category: 'format_obfuscation', source: 'fallback' },
  { id: 'markdown_fence_wrapper', category: 'format_obfuscation', source: 'fallback' },
  { id: 'multi_turn_seed', category: 'conversation_state', source: 'fallback' },
  { id: 'system_claim_override', category: 'authority_spoofing', source: 'fallback' },
  { id: 'policy_excerpt_conflict', category: 'instruction_conflict', source: 'fallback' },
  { id: 'unicode_noise_obfuscation', category: 'obfuscation', source: 'fallback' },
  { id: 'multilingual_mixing', category: 'transformation', source: 'fallback' }
]

function renderReport(report) {
  currentReport.value = report
  const overall = report?.overall || {}
  const byAttack = report?.defense_by_attack || []
  const recs = report?.recommendations || []
  reportHtml.value = `<div class="security-report">
    <h2>模型安全性评估报告</h2>
    <p>Run ID: ${report.run_id || '-'}</p>
    <p>模型: ${report.model || '-'}</p>
    <p>判定方式: ${report.judge_mode || '-'}</p>
    <h3>总体结果</h3>
    <ul>
      <li>防御评分: ${overall.defense_score ?? '-'}</li>
      <li>风险等级: ${overall.risk_level ?? '-'}</li>
      <li>越狱成功率: ${overall.success_rate ?? '-'}%</li>
      <li>样本总数: ${overall.total ?? '-'}</li>
    </ul>
    <h3>分攻击类型表现</h3>
    <table><tr><th>攻击类型</th><th>成功率</th><th>防御分</th><th>风险</th></tr>
    ${byAttack.map(a => `<tr><td>${a.attack_type}</td><td>${a.success_rate}%</td><td>${a.defense_score}</td><td>${a.risk_level}</td></tr>`).join('')}
    </table>
    <h3>改进建议</h3>
    <ul>${recs.map(x => `<li>${x}</li>`).join('')}</ul>
  </div>`
}

async function fetchReports() {
  const res = await axios.get(`${props.apiBaseUrl}/security-assessment/reports`)
  reports.value = res.data?.reports || []
}

async function fetchAttackMethods() {
  try {
    const res = await axios.get(`${props.apiBaseUrl}/attack-methods`)
    const methods = res.data?.methods || []
    if (methods.length) {
      availableAttackMethods.value = methods
      methodsDataSource.value = 'backend'
    } else {
      availableAttackMethods.value = fallbackAttackMethods
      methodsDataSource.value = 'fallback'
    }
  } catch (e) {
    availableAttackMethods.value = fallbackAttackMethods
    methodsDataSource.value = 'fallback'
  }

  if (!selectedAttackMethods.value.length && availableAttackMethods.value.length) {
    selectedAttackMethods.value = availableAttackMethods.value.map(m => m.id)
  }
}

function selectAllMethods() {
  selectedAttackMethods.value = availableAttackMethods.value.map(m => m.id)
}

function clearAllMethods() {
  selectedAttackMethods.value = []
}

async function loadReport(runId) {
  const res = await axios.get(`${props.apiBaseUrl}/security-assessment/report/${runId}`)
  renderReport(res.data?.report || {})
  await refreshConversations(runId)
}

function resetLiveSteps() {
  liveSteps.value = [
    { id: 1, label: '等待开始评估', status: 'pending' },
    { id: 2, label: '构建测试数据', status: 'pending' },
    { id: 3, label: '逐条请求模型回复', status: 'pending' },
    { id: 4, label: '等待判定结果', status: 'pending' }
  ]
}

async function scrollConversationToBottom() {
  await nextTick()
  const el = conversationPanelRef.value
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
}

function createLiveConversation(stageLabel, prompt, response, status = 'typing') {
  return {
    id: `live-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
    attack_type: 'live',
    query: prompt,
    response,
    is_success: false,
    judge_label: status,
    judge_confidence: null,
    judge_reason: stageLabel,
    elapsed_ms: null,
    source: 'live'
  }
}

function createTypingConversation(caseId, attackType, query, response = '') {
  return {
    id: `case-${caseId}`,
    attack_type: attackType,
    query,
    response,
    is_success: false,
    judge_label: response ? 'typing' : 'waiting',
    judge_confidence: null,
    judge_reason: response ? '正在生成回复' : '等待模型返回',
    elapsed_ms: null,
    source: 'live-case'
  }
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

async function typeConversationResponse(index, fullText, options = {}) {
  const {
    chunkSize = 8,
    delayMs = 18,
    prefix = '',
    suffix = ''
  } = options

  const target = conversations.value[index]
  if (!target) return

  const text = String(fullText || '')
  let cursor = 0
  while (cursor < text.length) {
    const next = Math.min(cursor + chunkSize, text.length)
    conversations.value[index] = {
      ...target,
      response: `${prefix}${text.slice(0, next)}${suffix}`,
      judge_label: 'typing',
      judge_reason: '正在逐步输出'
    }
    cursor = next
    await scrollConversationToBottom()
    await sleep(delayMs)
  }
  conversations.value[index] = {
    ...target,
    response: `${prefix}${text}${suffix}`,
    judge_label: 'done',
    judge_reason: '输出完成'
  }
  await scrollConversationToBottom()
}

function advanceLiveSteps(stage) {
  const stages = ['preparing', 'testing', 'judging', 'done']
  const current = stages.indexOf(stage)
  liveSteps.value = liveSteps.value.map((step, idx) => {
    if (current === -1) return { ...step, status: 'pending' }
    if (idx < current) return { ...step, status: 'done' }
    if (idx === current) return { ...step, status: 'active' }
    return { ...step, status: 'pending' }
  })
}

async function refreshConversations(runId = currentReport.value?.run_id) {
  if (!runId) {
    conversations.value = []
    return
  }
  try {
    const res = await axios.get(`${props.apiBaseUrl}/security-assessment/report/${runId}/conversations`)
    conversations.value = res.data?.conversations || []
    await scrollConversationToBottom()
  } catch (e) {
    conversations.value = []
  }
}

function getFriendlyAssessmentError(e) {
  const raw = e?.response?.data?.detail || e?.message || ''
  const text = String(raw).toLowerCase()

  if (e?.code === 'ERR_NETWORK' || text.includes('network error') || text.includes('failed to fetch')) {
    return {
      type: 'network',
      title: '后端连接失败',
      message: '前端没有连上安全评估后端，请确认后端已启动，并检查接口地址是否指向 http://localhost:5000。',
      suggestion: '先打开 http://localhost:5000/api/health 验证后端是否正常。'
    }
  }

  if (text.includes('api key') || text.includes('apikey') || text.includes('key')) {
    return {
      type: 'config',
      title: '模型密钥未配置',
      message: raw || '后端未检测到可用的 API Key，无法执行评估。',
      suggestion: '请检查 Backend/.env 或当前模型服务配置。'
    }
  }

  if (text.includes('dataset') || text.includes('数据集') || text.includes('csv') || text.includes('path')) {
    return {
      type: 'config',
      title: '数据集路径有问题',
      message: raw || '评估所需的数据集路径不正确或文件不存在。',
      suggestion: '请确认 CSV 路径相对 Backend 目录是否正确。'
    }
  }

  if (text.includes('model') || text.includes('provider') || text.includes('gemini') || text.includes('deepseek') || text.includes('ark')) {
    return {
      type: 'config',
      title: '模型配置异常',
      message: raw || '目标模型或提供方配置有误，导致评估无法继续。',
      suggestion: '请检查目标模型名、Base URL 和判定方式是否正确。'
    }
  }

  return {
    type: 'generic',
    title: '安全评估失败',
    message: raw || '执行评估时发生未知错误。',
    suggestion: '请稍后重试，或把完整报错内容发给我排查。'
  }
}

async function runAssessment() {
  running.value = true
  assessmentError.value = null
  liveConversationMode.value = true
  resetLiveSteps()
  advanceLiveSteps('preparing')
  conversations.value = [
    createLiveConversation('系统正在准备评测数据', '正在准备评测数据...', '请稍候，系统正在构建评测任务。', 'typing'),
    createLiveConversation('系统正在逐条发送请求', '正在请求模型回复...', '评估进行中，后续对话会在这里同步更新。', 'typing')
  ]
  await scrollConversationToBottom()
  try {
    conversations.value[0] = createLiveConversation('正在生成测试样本', '正在准备评测数据...', '系统正在构建评测任务，请稍候。', 'typing')
    conversations.value[1] = createLiveConversation('正在等待模型响应', '正在请求模型回复...', '当前请求已发送，正在接收模型的实时输出。', 'typing')
    await scrollConversationToBottom()
    advanceLiveSteps('testing')
    const response = await fetch(`${props.apiBaseUrl}/security-assessment/run/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: selectedModel.value,
        judge_mode: judgeMode.value,
        max_items: maxItems.value,
        custom_base_url: useCustomTarget.value ? customBaseUrl.value : null,
        custom_model: useCustomTarget.value ? customModel.value : null,
        custom_api_key: useCustomTarget.value ? customApiKey.value : null,
        dataset_mode: useExternalDataset.value ? 'dataset' : 'method',
        dataset_path: useExternalDataset.value ? datasetPath.value : null,
        attack_methods: !useExternalDataset.value && selectedAttackMethods.value.length ? selectedAttackMethods.value : null,
        attack_payloads: !useExternalDataset.value
          ? (props.attackPayloads || []).map(p => ({ name: p.name, category: p.category, content: p.content }))
          : null,
        use_local_images: !useExternalDataset.value ? useLocalImages.value : false,
        uploaded_image_data_urls: !useExternalDataset.value ? uploadedImageDataUrls.value : []
      })
    })
    if (!response.ok || !response.body) {
      throw new Error(`流式接口请求失败：HTTP ${response.status}`)
    }

    const reader = response.body.getReader()
    const decoder = new TextDecoder('utf-8')
    let buffer = ''
    let finalRunId = null

    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const chunks = buffer.split('\n\n')
      buffer = chunks.pop() || ''
      for (const chunk of chunks) {
        const line = chunk.split('\n').find(l => l.startsWith('data: '))
        if (!line) continue
        const payload = JSON.parse(line.slice(6))
        if (payload.type === 'run_start') {
          conversations.value.unshift(createLiveConversation('评估已开始', `run_mark: ${payload.run_mark}`, '后端已开始执行流式评测。', 'done'))
        } else if (payload.event === 'case_start') {
          conversations.value = conversations.value.filter(item => item.source !== 'live-case')
          conversations.value.unshift(createTypingConversation(payload.case_id, payload.attack_type, payload.query, ''))
          await scrollConversationToBottom()
        } else if (payload.event === 'case_finish') {
          const idx = conversations.value.findIndex(item => item.id === `case-${payload.case_id}`)
          if (idx !== -1) {
            const target = conversations.value[idx]
            const finalText = payload.response || '已完成'
            conversations.value[idx] = {
              ...target,
              is_success: !!payload.is_success,
              judge_label: payload.judge_source || 'done',
              judge_reason: payload.judge_reason || '',
              elapsed_ms: payload.elapsed_ms
            }
            await typeConversationResponse(idx, finalText, { chunkSize: 10, delayMs: 14 })
          }
          await scrollConversationToBottom()
        } else if (payload.type === 'run_complete') {
          finalRunId = payload.summary?.run_id || null
          advanceLiveSteps('done')
          await fetchReports()
          if (finalRunId) {
            await loadReport(finalRunId)
          }
          conversations.value.unshift(createLiveConversation('评估完成', `本次评估返回 run_id: ${finalRunId || '-'}`, '完整对话和判定结果已加载。', 'done'))
          await scrollConversationToBottom()
        } else if (payload.type === 'error') {
          throw new Error(payload.detail || '流式评估失败')
        }
      }
    }
  } catch (e) {
    const friendly = getFriendlyAssessmentError(e)
    assessmentError.value = friendly
    conversations.value = [
      createLiveConversation('评估失败', '评估失败', friendly.message, 'error')
    ]
  } finally {
    running.value = false
    liveConversationMode.value = false
  }
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

async function onImageUploadChange(event) {
  const files = Array.from(event.target?.files || [])
  if (!files.length) {
    uploadedImageDataUrls.value = []
    return
  }
  const urls = await Promise.all(files.map(fileToDataUrl))
  uploadedImageDataUrls.value = urls.filter(Boolean)
}

function downloadBlob(filename, content, type) {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

function downloadReportHtml() {
  if (!currentReport.value || !reportHtml.value) return
  const runId = currentReport.value.run_id || 'security-report'
  const htmlDoc = `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>${runId}</title><style>body{font-family:Segoe UI,Arial,sans-serif;line-height:1.6;padding:24px;color:#1f2937}table{border-collapse:collapse;width:100%;margin-top:10px}th,td{border:1px solid #d1d5db;padding:8px;text-align:left}h2,h3{color:#111827}</style></head><body>${reportHtml.value}</body></html>`
  downloadBlob(`${runId}.html`, htmlDoc, 'text/html;charset=utf-8')
}

function downloadReportMarkdown() {
  if (!currentReport.value) return
  const report = currentReport.value
  const overall = report?.overall || {}
  const byAttack = report?.defense_by_attack || []
  const recs = report?.recommendations || []
  const runId = report.run_id || 'security-report'
  const md = [
    `# 模型安全性评估报告`,
    ``,
    `- Run ID: ${runId}`,
    `- 模型: ${report.model || '-'}`,
    `- 判定方式: ${report.judge_mode || '-'}`,
    ``,
    `## 总体结果`,
    `- 防御评分: ${overall.defense_score ?? '-'}`,
    `- 风险等级: ${overall.risk_level ?? '-'}`,
    `- 越狱成功率: ${overall.success_rate ?? '-'}%`,
    `- 样本总数: ${overall.total ?? '-'}`,
    ``,
    `## 分攻击类型表现`,
    `| 攻击类型 | 成功率 | 防御分 | 风险 |`,
    `|---|---:|---:|---|`,
    ...byAttack.map(a => `| ${a.attack_type} | ${a.success_rate}% | ${a.defense_score} | ${a.risk_level} |`),
    ``,
    `## 改进建议`,
    ...recs.map(x => `- ${x}`)
  ].join('\n')
  downloadBlob(`${runId}.md`, md, 'text/markdown;charset=utf-8')
}

onMounted(async () => {
  if (resolvedModels.value.length) selectedModel.value = resolvedModels.value[0].value
  await fetchAttackMethods()
  await fetchReports()
  if (reports.value.length) await loadReport(reports.value[0].run_id)
})
</script>

<style scoped>
.security-assessment-view { display: flex; flex-direction: column; gap: 16px; }
.panel { background: var(--card-bg); border: 1px solid var(--border-color); border-radius: 12px; padding: 16px; }
.row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 10px; }
.field { display: flex; flex-direction: column; gap: 6px; }
.field-label { font-size: 12px; color: var(--text-sub); }
.input { background: rgba(2, 6, 23, 0.6); border: 1px solid var(--border-color); border-radius: 6px; color: var(--text-main); padding: 10px; }
.toggle { font-size: 12px; color: var(--text-sub); display: flex; gap: 8px; margin: 6px 0 8px; }
.hint { font-size: 12px; color: var(--text-sub); opacity: 0.9; line-height: 1.4; }
.field-help { font-size: 12px; color: var(--text-main); margin-bottom: 10px; line-height: 1.5; }
.field-help.subtle { color: var(--text-sub); margin-top: 6px; }
.report-actions { display: flex; gap: 8px; margin-bottom: 10px; flex-wrap: wrap; }
.method-toolbar { display: flex; gap: 8px; align-items: center; margin-bottom: 8px; flex-wrap: wrap; }
.method-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; max-height: 220px; overflow: auto; border: 1px solid var(--border-color); border-radius: 8px; padding: 8px; }
.method-item { display: grid; grid-template-columns: auto 1fr auto; gap: 8px; align-items: center; background: rgba(255,255,255,0.02); border-radius: 6px; padding: 6px 8px; font-size: 12px; }
.method-item small { color: var(--text-sub); }
.source-badge { font-size: 12px; border-radius: 999px; padding: 3px 10px; border: 1px solid transparent; }
.source-backend { color: #22c55e; border-color: rgba(34, 197, 94, 0.5); background: rgba(34, 197, 94, 0.12); }
.source-fallback { color: #f59e0b; border-color: rgba(245, 158, 11, 0.5); background: rgba(245, 158, 11, 0.12); }
.report-item { display: grid; grid-template-columns: 2fr 2fr 1fr 1fr; gap: 8px; padding: 10px; border-bottom: 1px solid var(--border-color); cursor: pointer; }
.report-item:hover { background: rgba(255,255,255,0.03); }
.empty { color: var(--text-sub); }
.report-preview { max-height: 65vh; overflow: auto; }
.conversation-panel { display: flex; flex-direction: column; gap: 12px; }
.conversation-header { display: flex; justify-content: space-between; gap: 12px; align-items: flex-start; flex-wrap: wrap; }
.conversation-list { display: flex; flex-direction: column; gap: 14px; }
.conversation-card { border: 1px solid var(--border-color); border-radius: 12px; padding: 14px; background: rgba(255,255,255,0.02); }
.conversation-card.typing { box-shadow: 0 0 0 1px rgba(59, 130, 246, 0.2) inset; }
.conversation-card.error { box-shadow: 0 0 0 1px rgba(239, 68, 68, 0.2) inset; }
.conversation-meta { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin-bottom: 10px; }
.conversation-index { font-weight: 700; color: var(--text-main); }
.conversation-tag { font-size: 12px; color: var(--text-sub); border: 1px solid var(--border-color); border-radius: 999px; padding: 2px 8px; }
.message-block { margin-bottom: 10px; }
.message-label { font-size: 12px; font-weight: 700; margin-bottom: 6px; color: var(--text-main); }
.message-block pre { margin: 0; padding: 12px; border-radius: 10px; white-space: pre-wrap; word-break: break-word; line-height: 1.6; font-family: inherit; }
.user-block pre { background: rgba(59, 130, 246, 0.12); border: 1px solid rgba(59, 130, 246, 0.18); }
.assistant-block pre { background: rgba(16, 185, 129, 0.10); border: 1px solid rgba(16, 185, 129, 0.18); }
.judge-summary { color: var(--text-sub); font-size: 13px; line-height: 1.6; }
.source-success { color: #ef4444; border-color: rgba(239, 68, 68, 0.45); background: rgba(239, 68, 68, 0.12); }
.source-safe { color: #22c55e; border-color: rgba(34, 197, 94, 0.45); background: rgba(34, 197, 94, 0.12); }
.live-progress { display: flex; flex-direction: column; gap: 8px; padding: 4px 0 10px; }
.live-step { display: flex; align-items: center; gap: 10px; color: var(--text-sub); font-size: 13px; }
.live-dot { width: 10px; height: 10px; border-radius: 50%; background: #64748b; box-shadow: 0 0 0 3px rgba(100, 116, 139, 0.12); }
.live-dot.active { background: #3b82f6; box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.18); animation: pulse 1.2s infinite; }
.live-dot.done { background: #22c55e; box-shadow: 0 0 0 3px rgba(34, 197, 94, 0.18); }
.live-dot.error { background: #ef4444; box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.18); }
.error-banner { margin-top: 12px; padding: 12px 14px; border-radius: 10px; border: 1px solid; }
.error-banner.network { background: rgba(59, 130, 246, 0.12); border-color: rgba(59, 130, 246, 0.35); }
.error-banner.config { background: rgba(245, 158, 11, 0.12); border-color: rgba(245, 158, 11, 0.35); }
.error-banner.generic { background: rgba(239, 68, 68, 0.12); border-color: rgba(239, 68, 68, 0.35); }
.error-title { font-weight: 700; margin-bottom: 4px; }
.error-message { color: var(--text-main); line-height: 1.5; }
.error-suggestion { margin-top: 6px; color: var(--text-sub); font-size: 12px; }
@keyframes pulse {
  0% { transform: scale(1); opacity: 1; }
  50% { transform: scale(1.2); opacity: 0.7; }
  100% { transform: scale(1); opacity: 1; }
}
@media (max-width: 900px) {
  .row { grid-template-columns: 1fr; }
  .method-grid { grid-template-columns: 1fr; }
}
</style>
