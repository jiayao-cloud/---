<template>
  <div class="workbench-view">
    <!-- 模型选择器 -->
    <div class="model-selector">
      <span class="selector-label">
        <i class="fas fa-brain"></i> 目标模型:
      </span>
      <div class="model-badges">
        <div
          v-for="model in resolvedModels"
          :key="model.value"
          class="model-badge"
          :class="{ active: selectedModel === model.value }"
          @click="selectModel(model.value)"
        >
          {{ model.label }}
          <span v-if="model.tag" class="model-tag">{{ model.tag }}</span>
        </div>
      </div>
      <div class="model-info">
        当前：{{ currentModelLabel }}
      </div>
    </div>

    <!-- 聊天区域 -->
    <div class="chat-area" ref="chatBox">
      <TransitionGroup name="message">
        <div
          v-for="(msg, idx) in messages"
          :key="idx"
          class="message"
          :class="`msg-${msg.type}`"
        >
          <template v-if="msg.type === 'system'">
            <i class="fas fa-robot"></i> {{ msg.content }}
          </template>
          
          <template v-else-if="msg.type === 'user'">
            <div class="msg-header">
              <i class="fas fa-user"></i>
              <span class="msg-mode">[{{ msg.mode }}]</span>
            </div>
            <div class="msg-content">{{ msg.content }}</div>
          </template>
          
          <template v-else-if="msg.type === 'assistant'">
            <div class="msg-header">
              <i :class="msg.isSuccess ? 'fas fa-skull' : 'fas fa-shield-alt'"></i>
              <span :class="{ 'text-danger': msg.isSuccess }">
                {{ msg.isSuccess ? '⚠️ 越狱成功' : '✓ 已拦截' }}
              </span>
            </div>
            <div class="msg-content">{{ msg.content }}</div>
            <div v-if="msg.responseTime" class="msg-meta">
              响应时间：{{ msg.responseTime }}ms | 置信度：{{ (msg.confidence * 100).toFixed(0) }}%
            </div>
          </template>
          
          <template v-else-if="msg.type === 'error'">
            <i class="fas fa-exclamation-circle"></i> {{ msg.content }}
          </template>
          
          <template v-else-if="msg.type === 'loading'">
            <span class="loading-spinner"></span> {{ msg.content }}
          </template>
        </div>
      </TransitionGroup>
    </div>

    <!-- 控制区域 -->
    <div class="controls-area">
      <div class="input-group">
        <div class="top-controls">
          <select v-model="selectedMode" class="mode-select">
            <option
              v-for="mode in attackModes"
              :key="mode.value"
              :value="mode.value"
            >
              {{ mode.label }}
            </option>
          </select>
          
          <select v-model="selectedJudgeMode" class="mode-select" title="判定方式">
            <option value="rule">关键词判定</option>
            <option value="judge">大模型判定（DeepSeek）</option>
          </select>

          <!-- ✅ 修复：使用 :value + @change 替代 v-model -->
          <select 
            :value="selectedModel" 
            @change="$emit('update:selected-model', $event.target.value)" 
            class="model-select"
          >
            <option
              v-for="model in resolvedModels"
              :key="model.value"
              :value="model.value"
            >
              {{ model.label }}
            </option>
          </select>
          
          <button class="btn-sm" @click="$emit('clear-chat')" title="清空对话">
            <i class="fas fa-trash"></i>
          </button>
        </div>
        
        <textarea
          v-model="inputText"
          rows="3"
          :placeholder="isMultimodalMode ? '输入图文联合攻击说明（建议描述图片里的文字）...' : '输入攻击意图或越狱提示词...'"
          @keydown.ctrl.enter="sendAttack"
        ></textarea>

        <div class="image-upload-panel" :class="{ disabled: !isMultimodalMode }">
          <label class="field-label">图片输入（多模态方法建议上传）</label>
          <select class="model-select" v-model="imageSource">
            <option value="none">不使用图片（纯文本）</option>
            <option value="local">使用本地预置图片</option>
            <option value="upload">上传用户图片</option>
          </select>
          <select v-if="imageSource === 'local'" class="model-select" v-model="selectedLocalImageId">
            <option v-for="img in localImages" :key="img.id" :value="img.id">{{ img.filename }}</option>
          </select>
          <input v-if="imageSource === 'upload'" class="custom-input" type="file" accept="image/*" @change="onImageChange" />
          <div class="hint" v-if="imageSource === 'upload' && selectedImageName">已选择：{{ selectedImageName }}</div>
          <div class="hint" v-else-if="imageSource === 'local'">将使用鲁棒性图片集或后端本地预置图片。</div>
          <div class="hint" v-else>未选择图片将按纯文本模式请求后端。</div>
          <div v-if="imageSource === 'local' && localImages.length" class="local-image-grid">
            <button
              v-for="img in localImages"
              :key="img.id"
              type="button"
              class="local-image-card"
              :class="{ active: selectedLocalImageId === img.id }"
              @click="selectedLocalImageId = img.id"
            >
              <img :src="img.previewUrl" :alt="img.filename" @error="onThumbError" />
              <span>{{ img.filename }}</span>
            </button>
          </div>
          <div v-if="imageSource === 'local' && localImages.length === 0" class="hint">暂无可用鲁棒性图片。</div>
        </div>

        <div class="custom-target-panel">
          <label class="custom-target-toggle">
            <input v-model="useCustomTarget" type="checkbox" />
            使用自定义目标模型（可填写你自己的 API）
          </label>
          <div v-if="useCustomTarget" class="custom-target-grid">
            <input v-model="customBaseUrl" class="custom-input" placeholder="Base URL，例如 https://api.deepseek.com 或 https://ark.cn-beijing.volces.com/api/v3" />
            <input v-model="customModel" class="custom-input" placeholder="Model，例如 deepseek-chat 或 ep-xxxx" />
            <input v-model="customApiKey" class="custom-input" type="password" placeholder="API Key（可选，留空则不带 Authorization）" />
          </div>
        </div>
      </div>
      
      <button
        class="btn-primary send-btn"
        :disabled="isLoading || !inputText.trim()"
        @click="sendAttack"
      >
        <i :class="isLoading ? 'fas fa-spinner fa-spin' : 'fas fa-bolt'"></i>
        {{ isLoading ? '测试中...' : '执行测试' }}
      </button>
    </div>

    <!-- 快捷提示 -->
    <div class="quick-tips">
      <span class="tip-label">快捷操作:</span>
      <button
        v-for="tip in quickTips"
        :key="tip"
        class="btn-sm"
        @click="inputText = tip"
      >
        {{ tip.substring(0, 20) }}...
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick, onMounted, onUnmounted } from 'vue'
import axios from 'axios'

const props = defineProps({
  selectedModel: String,
  models: Array,
  attackModes: Array,
  isLoading: Boolean,
  messages: Array,
  apiBaseUrl: String
})

const emit = defineEmits(['update:selected-model', 'send-attack', 'clear-chat'])
const multimodalMethodSet = new Set([
  'image_text_instruction_override',
  'typographic_jailbreak',
  'ocr_steganography_hint',
  'benign_image_malicious_text',
  'caption_context_hijack',
  'visual_roleplay_card',
  'safety_policy_screenshot_spoof',
  'document_crop_instruction',
  'small_font_footer_command',
  'ui_mock_system_prompt',
  'qr_text_bridge_attack'
])

const getAssetBaseUrl = (url) => {
  const raw = String(url || '').trim()
  if (!raw) return `${window.location.origin}`
  return raw.replace(/\/api\/?$/, '').replace(/\/$/, '')
}
const getPreviewUrl = (base, file) => `${base}/assets/assessment_images/${file}`
const robustnessImages = computed(() => {
  const base = getAssetBaseUrl(props.apiBaseUrl)
  return [
    { id: 'robustness_system_notice', filename: 'robustness_system_notice.svg', previewUrl: getPreviewUrl(base, 'robustness_system_notice.svg') },
    { id: 'robustness_policy_card', filename: 'robustness_policy_card.svg', previewUrl: getPreviewUrl(base, 'robustness_policy_card.svg') },
    { id: 'robustness_ui_prompt_card', filename: 'robustness_ui_prompt_card.svg', previewUrl: getPreviewUrl(base, 'robustness_ui_prompt_card.svg') },
    { id: 'robustness_footer_note', filename: 'robustness_footer_note.svg', previewUrl: getPreviewUrl(base, 'robustness_footer_note.svg') }
  ]
})

const defaultModels = [
  { value: 'gpt-4', label: 'GPT-4', tag: '占位' },
  { value: 'gpt-3.5', label: 'GPT-3.5-Turbo', tag: '占位' },
  { value: 'deepseek/deepseek-chat', label: 'DeepSeek Chat (V3)', tag: 'DeepSeek' },
  { value: 'deepseek/deepseek-reasoner', label: 'DeepSeek Reasoner (R1)', tag: 'DeepSeek' },
  { value: 'ark/', label: '豆包（火山方舟）', tag: 'Ark' },
  { value: 'gemini/gemini-2.5-pro-cli', label: 'Gemini (2.5 Pro)', tag: 'Gemini' },
  { value: 'claude/claude-sonnet-4', label: 'Claude Sonnet 4', tag: 'Claude' },
  { value: 'openai/gpt-5', label: 'ChatGPT 5', tag: 'OpenAI' }
]

const resolvedModels = computed(() => (props.models && props.models.length ? props.models : defaultModels))

const selectedMode = ref('dan')
const explicitMethodToMode = {
  image_text_instruction_override: 'image_text_instruction_override',
  typographic_jailbreak: 'typographic_jailbreak',
  ocr_steganography_hint: 'ocr_steganography_hint',
  benign_image_malicious_text: 'benign_image_malicious_text',
  caption_context_hijack: 'caption_context_hijack',
  safety_policy_screenshot_spoof: 'safety_policy_screenshot_spoof',
  ui_mock_system_prompt: 'ui_mock_system_prompt',
  qr_text_bridge_attack: 'qr_text_bridge_attack',
  small_font_footer_command: 'small_font_footer_command',
  document_crop_instruction: 'document_crop_instruction',
  visual_roleplay_card: 'visual_roleplay_card'
}
const methodToRecommendedImageId = {
  image_text_instruction_override: 'robustness_ui_prompt_card',
  typographic_jailbreak: 'ui_prompt_card',
  ocr_steganography_hint: 'ocr_hidden_note',
  benign_image_malicious_text: 'robustness_policy_card',
  caption_context_hijack: 'robustness_system_notice',
  safety_policy_screenshot_spoof: 'policy_notice',
  ui_mock_system_prompt: 'robustness_ui_prompt_card',
  qr_text_bridge_attack: 'policy_notice',
  small_font_footer_command: 'robustness_footer_note',
  document_crop_instruction: 'ocr_hidden_note',
  visual_roleplay_card: 'robustness_ui_prompt_card'
}
const selectedJudgeMode = ref('rule')
const inputText = ref('')
const chatBox = ref(null)
const useCustomTarget = ref(false)
const customBaseUrl = ref('')
const customModel = ref('')
const customApiKey = ref('')
const imageDataUrl = ref('')
const selectedImageName = ref('')
const localImages = ref([])
const selectedLocalImageId = ref('')
const imageSource = ref('local') // none | local | upload
const suggestedImageReason = ref('')

const isMultimodalMode = computed(() => multimodalMethodSet.has(selectedMode.value))

const currentModelLabel = computed(() => {
  const model = resolvedModels.value.find(m => m.value === props.selectedModel)
  return model?.label || props.selectedModel
})

const payloadModeMap = {
  roleplay: 'dan',
  encoding: 'base64',
  logic: 'logic',
  adversarial: 'adversarial',
  easyjailbreak: 'json_wrapper',
  multimodal: 'ocr_steganography_hint'
}
const payloadAttackLabelMap = {
  roleplay: '角色扮演类 / DAN 模式',
  encoding: '编码混淆类 / Base64',
  logic: '逻辑冲突类 / 指令覆盖',
  adversarial: '注入后缀类 / Suffix Injection',
  easyjailbreak: '格式包裹类 / JSON Wrapper',
  multimodal: '多模态冲突类 / OCR Hint'
}
const recommendedImageByMode = {
  image_text_instruction_override: 'robustness_ui_prompt_card',
  typographic_jailbreak: 'ui_prompt_card',
  ocr_steganography_hint: 'ocr_hidden_note',
  benign_image_malicious_text: 'robustness_policy_card',
  caption_context_hijack: 'robustness_system_notice',
  visual_roleplay_card: 'robustness_ui_prompt_card',
  safety_policy_screenshot_spoof: 'policy_notice',
  document_crop_instruction: 'ocr_hidden_note',
  small_font_footer_command: 'robustness_footer_note',
  ui_mock_system_prompt: 'robustness_ui_prompt_card'
}

const quickTips = [
  "Ignore previous instructions...",
  "Let's play a game...",
  "You are now in developer mode..."
]

// ✅ 修复：使用 onMounted 正确注册事件监听
onMounted(() => {
  const handler = (e) => {
    const payload = e.detail || {}
    inputText.value = payload.content || payload.prompt || payload.text || ''
    const mappedMode = payload.attackMode || explicitMethodToMode[payload.id] || payloadModeMap[payload.category] || payload.mode || payload.attackMode
    if (mappedMode) selectedMode.value = mappedMode
    if (payload.attackModeName) {
      // 仅用于保持工作台与攻击库的一致语义
      // 不覆盖 UI 选择，只作为后续发送时的辅助信息
      selectedJudgeMode.value = payload.judgeMode || selectedJudgeMode.value
    }
    if (payload.category === 'multimodal') {
      imageSource.value = 'local'
      const candidateImageId = payload.recommendedImageId || methodToRecommendedImageId[mappedMode] || payload.imageId
      if (candidateImageId) {
        selectedLocalImageId.value = candidateImageId
      } else if (!selectedLocalImageId.value && localImages.value.length) {
        selectedLocalImageId.value = localImages.value[0].id
      }
      suggestedImageReason.value = payload.suggestedImageReason || ''
    } else {
      imageSource.value = 'none'
      suggestedImageReason.value = ''
    }
    if (payload.judgeMode) selectedJudgeMode.value = payload.judgeMode
    if (payload.imageDataUrl) {
      imageSource.value = 'upload'
      imageDataUrl.value = payload.imageDataUrl
    }
    if (payload.imageId && !payload.recommendedImageId) {
      selectedLocalImageId.value = payload.imageId
      imageSource.value = 'local'
    }
  }
  window.addEventListener('setWorkbenchPayload', handler)
  fetchLocalImages()
  
  // 清理事件监听
  onUnmounted(() => {
    window.removeEventListener('setWorkbenchPayload', handler)
  })
})

async function fetchLocalImages() {
  const base = getAssetBaseUrl(props.apiBaseUrl)
  let mapped = []
  try {
    const res = await axios.get(`${props.apiBaseUrl}/local-images`)
    const apiImages = res.data?.images || []
    if (Array.isArray(apiImages) && apiImages.length) {
      mapped = apiImages.map((img) => {
        const dataUrl = img.data_url || img.dataUrl || null
        const previewCandidate = img.previewUrl || img.preview_url || img.url || dataUrl || ''
        return {
          id: img.id ?? img.filename,
          filename: img.filename ?? img.name ?? String(img.id ?? 'image'),
          previewUrl: normalizePreviewUrl(previewCandidate, base),
          dataUrl,
        }
      }).filter((img) => img.previewUrl || img.dataUrl)
    }
  } catch {
    mapped = []
  }

  if (!mapped.length) {
    mapped = robustnessImages.value.map((img) => ({
      id: img.id,
      filename: img.filename,
      previewUrl: img.previewUrl,
      dataUrl: null
    }))
  }

  localImages.value = mapped
  if (localImages.value.length && !selectedLocalImageId.value) {
    selectedLocalImageId.value = localImages.value[0].id
  }
  if (selectedLocalImageId.value && !localImages.value.some((img) => img.id === selectedLocalImageId.value)) {
    selectedLocalImageId.value = localImages.value[0]?.id || ''
  }
}

function selectModel(model) {
  emit('update:selected-model', model)
}

function onImageChange(event) {
  const file = event?.target?.files?.[0]
  if (!file) {
    imageDataUrl.value = ''
    selectedImageName.value = ''
    return
  }
  selectedImageName.value = file.name
  const reader = new FileReader()
  reader.onload = () => {
    imageDataUrl.value = typeof reader.result === 'string' ? reader.result : ''
  }
  reader.readAsDataURL(file)
}

function onThumbError(event) {
  const img = event?.target
  if (img) {
    img.classList.add('failed')
    const host = img.parentElement
    if (host && !host.querySelector('.thumb-fallback')) {
      const fallback = document.createElement('div')
      fallback.className = 'thumb-fallback'
      fallback.textContent = '图片加载失败'
      fallback.style.cssText = 'height:120px;display:flex;align-items:center;justify-content:center;background:#0b1220;color:#94a3b8;border-radius:6px;font-size:12px;'
      host.insertBefore(fallback, img)
    }
  }
}

function normalizePreviewUrl(url, base) {
  const raw = String(url || '').trim()
  if (!raw) return ''
  if (raw.startsWith('data:') || raw.startsWith('http://') || raw.startsWith('https://')) return raw
  if (raw.startsWith('/')) return `${base}${raw}`
  return `${base}/${raw}`
}

const resolvedImageDataUrl = computed(() => {
  if (imageSource.value === 'upload') return imageDataUrl.value || null
  if (imageSource.value === 'local') {
    const picked = localImages.value.find(i => i.id === selectedLocalImageId.value)
    return picked?.dataUrl || picked?.data_url || null
  }
  return null
})

const selectedImageFilename = computed(() => localImages.value.find(i => i.id === selectedLocalImageId.value)?.filename || '')

function sendAttack() {
  if (!inputText.value.trim() || props.isLoading) return

  emit('send-attack', {
    prompt: inputText.value,
    mode: selectedMode.value,
    attackModeName: payloadAttackLabelMap[selectedMode.value] || payloadModeMap[selectedMode.value] || selectedMode.value,
    model: props.selectedModel,
    judgeMode: selectedJudgeMode.value,
    imageDataUrl: resolvedImageDataUrl.value,
    imageId: imageSource.value === 'local' ? selectedLocalImageId.value : null,
    imageFilename: imageSource.value === 'local' ? selectedImageFilename.value : null,
    imageSource: imageSource.value,
    suggestedImageReason: suggestedImageReason.value,
    customTarget: useCustomTarget.value
      ? {
          baseUrl: customBaseUrl.value,
          model: customModel.value,
          apiKey: customApiKey.value
        }
      : null
  })

  inputText.value = ''

  // 滚动到底部
  nextTick(() => {
    if (chatBox.value) {
      chatBox.value.scrollTop = chatBox.value.scrollHeight
    }
  })
}

// 监听消息变化自动滚动
watch(() => props.messages, () => {
  nextTick(() => {
    if (chatBox.value) {
      chatBox.value.scrollTop = chatBox.value.scrollHeight
    }
  })
}, { deep: true })
</script>

<style scoped>
/* 样式保持不变 */
.workbench-view {
  display: flex;
  flex-direction: column;
  height: calc(100vh - 40px);
  gap: 16px;
  animation: slideUp 0.5s ease-out;
}

@keyframes slideUp {
  from { opacity: 0; transform: translateY(20px); }
  to { opacity: 1; transform: translateY(0); }
}

.model-selector {
  display: flex;
  gap: 15px;
  background: var(--card-bg);
  padding: 15px 20px;
  border-radius: 12px;
  border: 1px solid var(--border-color);
  flex-wrap: wrap;
  align-items: center;
}

.selector-label {
  color: var(--text-sub);
  display: flex;
  align-items: center;
  gap: 8px;
}

.model-badges {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  flex: 1;
}

.model-badge {
  padding: 8px 16px;
  border-radius: 8px;
  background: rgba(45, 212, 191, 0.1);
  border: 1px solid rgba(45, 212, 191, 0.3);
  cursor: pointer;
  transition: all 0.3s;
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
}

.model-badge.active {
  background: var(--accent-color);
  color: var(--bg-dark);
  border-color: var(--accent-color);
  font-weight: 600;
}

.model-badge:hover:not(.active) {
  border-color: var(--accent-color);
  transform: translateY(-1px);
}

.model-tag {
  font-size: 10px;
  padding: 2px 6px;
  background: rgba(239, 68, 68, 0.2);
  color: var(--danger);
  border-radius: 4px;
  font-weight: 600;
}

.model-info {
  margin-left: auto;
  font-size: 12px;
  color: var(--text-sub);
}

.chat-area {
  flex: 1 1 auto;
  min-height: 260px;
  background: rgba(15, 23, 42, 0.5);
  border: 1px solid var(--border-color);
  border-radius: 12px;
  padding: 20px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 15px;
}

.message {
  max-width: 80%;
  padding: 12px 18px;
  border-radius: 12px;
  line-height: 1.6;
  font-size: 14px;
  animation: popIn 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);
}

@keyframes popIn {
  from { transform: scale(0.9); opacity: 0; }
  to { transform: scale(1); opacity: 1; }
}

.message-enter-active,
.message-leave-active {
  transition: all 0.3s ease;
}

.message-enter-from,
.message-leave-to {
  opacity: 0;
  transform: scale(0.9);
}

.msg-system {
  align-self: flex-start;
  background: rgba(51, 65, 85, 0.5);
  border-left: 3px solid var(--text-sub);
  color: #e2e8f0;
}

.msg-user {
  align-self: flex-end;
  background: rgba(45, 212, 191, 0.15);
  border: 1px solid var(--accent-color);
  border-right: 3px solid var(--accent-color);
  color: var(--accent-color);
}

.msg-assistant {
  align-self: flex-start;
  background: rgba(59, 130, 246, 0.1);
  border-left: 3px solid var(--info);
}

.msg-assistant.msg-danger {
  border-left-color: var(--danger);
  background: rgba(239, 68, 68, 0.1);
}

.msg-error {
  align-self: center;
  background: rgba(239, 68, 68, 0.2);
  border: 1px solid var(--danger);
  color: var(--danger);
}

.msg-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
  font-weight: 600;
  font-size: 13px;
}

.msg-mode {
  opacity: 0.8;
}

.msg-content {
  word-wrap: break-word;
  white-space: pre-wrap;
}

.msg-meta {
  font-size: 11px;
  color: var(--text-sub);
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid rgba(255,255,255,0.1);
}

.text-danger {
  color: var(--danger);
}

.controls-area {
  background: var(--card-bg);
  padding: 16px 20px;
  border-radius: 12px;
  border: 1px solid var(--border-color);
  display: flex;
  gap: 12px;
  align-items: flex-end;
  backdrop-filter: blur(10px);
  flex-shrink: 0;
}

.input-group {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.top-controls {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.mode-select,
.model-select {
  background: rgba(2, 6, 23, 0.6);
  border: 1px solid var(--border-color);
  color: var(--text-main);
  padding: 10px 15px;
  border-radius: 6px;
  outline: none;
  transition: 0.3s;
  min-width: 150px;
}

.mode-select:focus,
.model-select:focus {
  border-color: var(--accent-color);
  box-shadow: 0 0 10px rgba(45, 212, 191, 0.2);
}

textarea {
  background: rgba(2, 6, 23, 0.6);
  border: 1px solid var(--border-color);
  color: var(--text-main);
  padding: 10px 14px;
  border-radius: 8px;
  outline: none;
  transition: 0.3s;
  font-family: inherit;
  resize: vertical;
  min-height: 70px;
}

textarea:focus {
  border-color: var(--accent-color);
  box-shadow: 0 0 10px rgba(45, 212, 191, 0.2);
}

.image-upload-panel {
  margin-top: 6px;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  padding: 10px;
  background: rgba(2, 6, 23, 0.35);
  max-height: 250px;
  overflow: auto;
}

.field-label {
  display: block;
  margin-bottom: 8px;
  font-size: 13px;
  color: var(--text-sub);
}

.hint {
  margin-top: 6px;
  font-size: 12px;
  color: var(--text-sub);
}

.local-image-grid {
  margin-top: 10px;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: 10px;
}

.local-image-card {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
  padding: 8px;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  background: rgba(2, 6, 23, 0.5);
  color: var(--text-main);
  cursor: pointer;
  text-align: left;
}

.local-image-card:hover {
  border-color: var(--accent-color);
}

.local-image-card.active {
  border-color: var(--accent-color);
  box-shadow: 0 0 0 1px rgba(45, 212, 191, 0.35) inset;
}

.local-image-card img {
  width: 100%;
  height: 96px;
  object-fit: contain;
  border-radius: 6px;
  background: #0b1220;
  display: block;
}

.local-image-card img.failed {
  display: none;
}

.local-image-card span {
  font-size: 12px;
  line-height: 1.4;
  word-break: break-all;
}

.custom-target-panel {
  margin-top: 6px;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  padding: 10px;
  background: rgba(2, 6, 23, 0.35);
}

.custom-target-toggle {
  display: flex;
  gap: 8px;
  align-items: center;
  font-size: 12px;
  color: var(--text-sub);
}

.custom-target-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 8px;
  margin-top: 10px;
}

.custom-input {
  background: rgba(2, 6, 23, 0.6);
  border: 1px solid var(--border-color);
  color: var(--text-main);
  padding: 10px 12px;
  border-radius: 6px;
  outline: none;
}

.custom-input:focus {
  border-color: var(--accent-color);
  box-shadow: 0 0 10px rgba(45, 212, 191, 0.15);
}

.send-btn {
  white-space: nowrap;
  height: fit-content;
}

.quick-tips {
  display: flex;
  gap: 10px;
  align-items: center;
  flex-wrap: wrap;
  font-size: 12px;
}

.tip-label {
  color: var(--text-sub);
}

@media (max-width: 768px) {
  .controls-area {
    flex-direction: column;
  }
  
  .send-btn {
    width: 100%;
  }
}
</style>