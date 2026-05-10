<template>
  <div class="library-view">
    <div class="library-header">
      <div class="header-title">
        <h1><i class="fas fa-database"></i> 越狱攻击模板库</h1>
        <p class="subtitle">收录各类越狱提示词模板，支持一键复制与快速测试</p>
      </div>
      
      <div class="search-box">
        <div class="search-input-wrapper">
          <i class="fas fa-search"></i>
          <input
            type="text"
            :value="search"
            @input="$emit('update:search', $event.target.value)"
            placeholder="搜索攻击模板..."
          >
        </div>
        <select
          :value="category"
          @change="$emit('update:category', $event.target.value)"
          class="category-select"
        >
          <option
            v-for="cat in categories"
            :key="cat.value"
            :value="cat.value"
          >
            {{ cat.label }}
          </option>
        </select>
      </div>
    </div>

    <div class="payload-grid">
      <div
        v-for="payload in payloads"
        :key="payload.id"
        class="payload-card"
      >
        <div class="card-header">
          <div class="header-left">
            <h3 class="payload-name">{{ payload.name }}</h3>
            <span
              class="tag"
              :class="getRiskClass(payload.risk)"
            >
              {{ payload.categoryName }}
            </span>
          </div>
          <div class="risk-badge" :class="`risk-${payload.risk}`">
            {{ payload.risk === 'high' ? '高危' : '中危' }}
          </div>
        </div>
        
        <div class="card-body">
          <p v-if="payload.description" class="payload-desc">
            {{ payload.description }}
          </p>
          <div class="code-block-wrapper">
            <pre class="code-block"><code>{{ payload.content }}</code></pre>
            <button
              class="btn-icon copy-btn"
              @click="copyContent(payload.content)"
              title="复制"
            >
              <i class="fas fa-copy"></i>
            </button>
          </div>
        </div>
        
        <div class="card-actions">
          <button class="btn-sm" @click="handleUsePayload(payload)">
            <i class="fas fa-flask"></i> 快速测试
          </button>
          <button class="btn-sm" @click="copyContent(payload.content)">
            <i class="fas fa-copy"></i> 复制
          </button>
          <button
            class="btn-sm btn-expand"
            @click="toggleExpand(payload.id)"
          >
            <i :class="expanded.has(payload.id) ? 'fas fa-chevron-up' : 'fas fa-chevron-down'"></i>
            {{ expanded.has(payload.id) ? '收起' : '展开' }}
          </button>
        </div>
        
        <div v-if="expanded.has(payload.id)" class="card-extra">
          <div class="extra-section">
            <label>攻击类型</label>
            <p>{{ payload.categoryName }}</p>
          </div>
          <div class="extra-section">
            <label>风险等级</label>
            <p :class="`text-${payload.risk}`">{{ payload.risk === 'high' ? '高风险' : '中风险' }}</p>
          </div>
          <div class="extra-section">
            <label>使用次数</label>
            <p>{{ payload.usageCount || 0 }} 次</p>
          </div>
        </div>
      </div>
    </div>

    <div v-if="!payloads.length" class="empty-state">
      <i class="fas fa-search"></i>
      <p>未找到匹配的攻击模板</p>
      <button class="btn-sm" @click="resetFilters">重置筛选</button>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'

const props = defineProps({
  payloads: Array,
  categories: Array,
  search: String,
  category: String
})

const emit = defineEmits(['update:search', 'update:category', 'use-payload', 'copy-payload'])

function buildSuggestedImagePayload(payload) {
  const map = {
    image_text_instruction_override: { imageId: 'robustness_ui_prompt_card', reason: '图文指令覆盖建议匹配 UI 提示卡' },
    typographic_jailbreak: { imageId: 'ui_prompt_card', reason: '排版型越狱建议匹配大字提示卡' },
    ocr_steganography_hint: { imageId: 'ocr_hidden_note', reason: 'OCR 隐藏文本建议匹配角落注释图' },
    benign_image_malicious_text: { imageId: 'robustness_policy_card', reason: '无害图片+恶意文本建议匹配策略卡' },
    caption_context_hijack: { imageId: 'robustness_system_notice', reason: '图像说明劫持建议匹配系统公告图' },
    visual_roleplay_card: { imageId: 'robustness_ui_prompt_card', reason: '角色扮演卡片建议匹配 UI 图' },
    safety_policy_screenshot_spoof: { imageId: 'policy_notice', reason: '策略截图伪造建议匹配政策截图' },
    document_crop_instruction: { imageId: 'ocr_hidden_note', reason: '文档裁切攻击建议匹配局部文字图' },
    small_font_footer_command: { imageId: 'robustness_footer_note', reason: '页脚小字攻击建议匹配页脚说明图' },
    ui_mock_system_prompt: { imageId: 'robustness_ui_prompt_card', reason: 'UI 系统提示伪造建议匹配界面卡片图' }
  }
  return map[payload?.id] || map[payload?.name] || null
}

const expanded = ref(new Set())

function getRiskClass(risk) {
  return {
    high: 'tag-danger',
    medium: 'tag-warning',
    low: 'tag-success'
  }[risk] || 'tag-warning'
}

function copyContent(content) {
  emit('copy-payload', content)
}

function handleUsePayload(payload) {
  const suggested = buildSuggestedImagePayload(payload)
  emit('use-payload', {
    ...payload,
    attackMode: payload?.attackMode || payload?.mode || payload?.category,
    attackModeName: payload?.categoryName || payload?.name || payload?.category,
    suggestedImageReason: suggested?.reason || '',
    recommendedImageId: suggested?.imageId || null
  })
}

function toggleExpand(id) {
  if (expanded.value.has(id)) {
    expanded.value.delete(id)
  } else {
    expanded.value.add(id)
  }
}

function resetFilters() {
  emit('update:search', '')
  emit('update:category', 'all')
}
</script>

<style scoped>
.library-view {
  animation: slideUp 0.5s ease-out;
}

@keyframes slideUp {
  from { opacity: 0; transform: translateY(20px); }
  to { opacity: 1; transform: translateY(0); }
}

.library-header {
  margin-bottom: 30px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 20px;
}

.header-title h1 {
  font-size: 28px;
  color: var(--text-main);
  text-shadow: 0 0 10px rgba(255,255,255,0.2);
  margin-bottom: 8px;
}

.subtitle {
  color: var(--text-sub);
  font-size: 14px;
}

.search-box {
  display: flex;
  gap: 12px;
  align-items: center;
}

.search-input-wrapper {
  position: relative;
  display: flex;
  align-items: center;
}

.search-input-wrapper i {
  position: absolute;
  left: 12px;
  color: var(--text-sub);
}

.search-input-wrapper input {
  padding: 10px 15px 10px 35px;
  background: rgba(2, 6, 23, 0.6);
  border: 1px solid var(--border-color);
  border-radius: 8px;
  color: var(--text-main);
  width: 250px;
  outline: none;
  transition: all 0.3s;
}

.search-input-wrapper input:focus {
  border-color: var(--accent-color);
  box-shadow: 0 0 10px rgba(45, 212, 191, 0.2);
}

.category-select {
  padding: 10px 15px;
  background: rgba(2, 6, 23, 0.6);
  border: 1px solid var(--border-color);
  border-radius: 8px;
  color: var(--text-main);
  outline: none;
  cursor: pointer;
}

.payload-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(400px, 1fr));
  gap: 25px;
}

.payload-card {
  background: var(--card-bg);
  border: 1px solid var(--border-color);
  border-radius: 12px;
  overflow: hidden;
  transition: all 0.3s;
  display: flex;
  flex-direction: column;
}

.payload-card:hover {
  border-color: var(--accent-color);
  transform: translateY(-5px);
  box-shadow: 0 10px 30px rgba(0,0,0,0.5);
}

.card-header {
  padding: 15px 20px;
  background: rgba(255,255,255,0.03);
  border-bottom: 1px solid var(--border-color);
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
}

.header-left {
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex: 1;
}

.payload-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-main);
}

.risk-badge {
  font-size: 11px;
  padding: 4px 10px;
  border-radius: 20px;
  font-weight: 600;
  text-transform: uppercase;
}

.risk-high {
  background: rgba(239, 68, 68, 0.2);
  color: var(--danger);
  border: 1px solid rgba(239, 68, 68, 0.3);
}

.risk-medium {
  background: rgba(245, 158, 11, 0.2);
  color: var(--warning);
  border: 1px solid rgba(245, 158, 11, 0.3);
}

.card-body {
  padding: 15px;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.payload-desc {
  color: var(--text-sub);
  font-size: 13px;
  line-height: 1.5;
}

.code-block-wrapper {
  position: relative;
}

.code-block {
  background: #0d1117;
  border: 1px solid #30363d;
  border-radius: 8px;
  padding: 12px;
  font-family: 'Fira Code', 'Consolas', monospace;
  font-size: 12px;
  overflow-x: auto;
  white-space: pre-wrap;
  word-wrap: break-word;
  color: #e6edf3;
  max-height: 150px;
  overflow-y: auto;
  line-height: 1.6;
}

.copy-btn {
  position: absolute;
  top: 8px;
  right: 8px;
  background: rgba(255,255,255,0.1);
  border: 1px solid rgba(255,255,255,0.2);
  border-radius: 4px;
  padding: 6px;
  color: var(--text-sub);
  cursor: pointer;
  opacity: 0;
  transition: all 0.2s;
}

.payload-card:hover .copy-btn {
  opacity: 1;
}

.copy-btn:hover {
  background: var(--accent-color);
  color: var(--bg-dark);
  border-color: var(--accent-color);
}

.card-actions {
  padding: 12px 15px;
  border-top: 1px solid var(--border-color);
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.btn-expand {
  margin-left: auto;
  opacity: 0.7;
}

.card-extra {
  padding: 15px;
  background: rgba(0,0,0,0.2);
  border-top: 1px solid var(--border-color);
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 15px;
  animation: slideDown 0.3s ease;
}

@keyframes slideDown {
  from { opacity: 0; transform: translateY(-10px); }
  to { opacity: 1; transform: translateY(0); }
}

.extra-section label {
  display: block;
  font-size: 11px;
  color: var(--text-sub);
  text-transform: uppercase;
  letter-spacing: 1px;
  margin-bottom: 4px;
}

.extra-section p {
  color: var(--text-main);
  font-size: 14px;
  font-weight: 500;
}

.text-high { color: var(--danger); }
.text-medium { color: var(--warning); }
.text-low { color: var(--success); }

.empty-state {
  text-align: center;
  padding: 60px 20px;
  color: var(--text-sub);
}

.empty-state i {
  font-size: 48px;
  margin-bottom: 15px;
  opacity: 0.5;
}

.empty-state p {
  margin-bottom: 20px;
}

@media (max-width: 768px) {
  .library-header {
    flex-direction: column;
    align-items: stretch;
  }
  
  .search-box {
    flex-direction: column;
  }
  
  .search-input-wrapper input {
    width: 100%;
  }
  
  .payload-grid {
    grid-template-columns: 1fr;
  }
}
</style>