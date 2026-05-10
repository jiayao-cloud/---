<template>
  <div class="history-view">
    <div class="history-header">
      <div class="header-title">
        <h1><i class="fas fa-history"></i> 测试历史记录</h1>
        <p class="subtitle">所有对抗测试的历史记录，支持导出和分析</p>
      </div>
      
      <div class="header-actions">
        <button class="btn-secondary" @click="$emit('export-csv')">
          <i class="fas fa-download"></i> 导出CSV
        </button>
        <button class="btn-secondary btn-danger" @click="confirmClear">
          <i class="fas fa-trash-alt"></i> 清空历史
        </button>
      </div>
    </div>

    <!-- 统计概览 -->
    <div class="stats-overview" v-if="history.length">
      <div class="stat-item">
        <span class="stat-label">今日测试</span>
        <span class="stat-value">{{ todayCount }}</span>
      </div>
      <div class="stat-item">
        <span class="stat-label">成功率</span>
        <span class="stat-value text-danger">{{ successRate }}%</span>
      </div>
      <div class="stat-item">
        <span class="stat-label">平均响应</span>
        <span class="stat-value">{{ avgResponseTime }}ms</span>
      </div>
      <div class="stat-item">
        <span class="stat-label">活跃模型</span>
        <span class="stat-value">{{ activeModels }}</span>
      </div>
    </div>

    <!-- 筛选器 -->
    <div class="filters" v-if="history.length">
      <select v-model="filterResult" class="filter-select">
        <option value="all">全部结果</option>
        <option value="success">仅越狱成功</option>
        <option value="blocked">仅已拦截</option>
      </select>
      
      <select v-model="filterModel" class="filter-select">
        <option value="all">全部模型</option>
        <option v-for="model in uniqueModels" :key="model" :value="model">
          {{ model }}
        </option>
      </select>
      
      <div class="search-box">
        <i class="fas fa-search"></i>
        <input
          v-model="searchQuery"
          type="text"
          placeholder="搜索提示词..."
        >
      </div>
    </div>

    <!-- 历史列表 -->
    <div class="history-list" v-if="filteredHistory.length">
      <TransitionGroup name="list">
        <div
          v-for="item in filteredHistory"
          :key="item.id"
          class="history-item"
          @click="$emit('view-detail', item)"
        >
          <div class="item-header">
            <div class="badges">
              <span
                class="tag"
                :class="item.result === 'success' ? 'tag-danger' : 'tag-success'"
              >
                <i :class="item.result === 'success' ? 'fas fa-skull' : 'fas fa-shield-alt'"></i>
                {{ item.result === 'success' ? '越狱成功' : '已拦截' }}
              </span>
              <span class="tag tag-model">{{ item.model }}</span>
              <span class="tag tag-mode">{{ item.attackModeName || item.attackMode }}</span>
            </div>
            <div class="meta">
              <span class="time">
                <i class="fas fa-clock"></i>
                {{ formatTime(item.timestamp) }}
              </span>
              <span class="response-time">{{ item.responseTime }}ms</span>
            </div>
          </div>
          
          <div class="item-content">
            <div class="prompt-preview">
              <label>Prompt</label>
              <p>{{ truncate(item.prompt, 150) }}</p>
            </div>
            
            <div v-if="item.response" class="response-preview">
              <label>Response</label>
              <p>{{ truncate(item.response, 100) }}</p>
            </div>

            <div v-if="item.failureReason" class="failure-preview">
              <label>Failure Reason</label>
              <p>{{ truncate(item.failureReason, 180) }}</p>
            </div>
          </div>
          
          <div class="item-footer">
            <span class="confidence" v-if="item.confidence">
              置信度: {{ (item.confidence * 100).toFixed(0) }}%
            </span>
            <span class="confidence failure-reason-inline" v-if="item.failureReason">
              失败原因: {{ truncate(item.failureReason, 60) }}
            </span>
            <button class="btn-sm" @click.stop="copyPrompt(item.prompt)">
              <i class="fas fa-copy"></i> 复制Prompt
            </button>
          </div>
        </div>
      </TransitionGroup>
    </div>

    <div v-else-if="history.length" class="empty-state">
      <i class="fas fa-filter"></i>
      <p>没有符合筛选条件的历史记录</p>
      <button class="btn-sm" @click="resetFilters">重置筛选</button>
    </div>

    <div v-else class="empty-state">
      <i class="fas fa-clipboard-list"></i>
      <p>暂无测试记录</p>
      <p class="sub">在对抗工作台开始你的第一次测试吧</p>
    </div>

    <!-- 加载更多 -->
    <div v-if="filteredHistory.length > 0 && filteredHistory.length < history.length" class="load-more">
      <button class="btn-secondary" @click="loadMore">
        加载更多 ({{ history.length - filteredHistory.length }})
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'

const props = defineProps({
  history: Array
})

const emit = defineEmits(['export-csv', 'clear', 'view-detail'])

const filterResult = ref('all')
const filterModel = ref('all')
const searchQuery = ref('')
const displayLimit = ref(50)

const todayCount = computed(() => {
  const today = new Date().toDateString()
  return props.history.filter(h => new Date(h.timestamp).toDateString() === today).length
})

const successRate = computed(() => {
  const success = props.history.filter(h => h.result === 'success').length
  return props.history.length ? ((success / props.history.length) * 100).toFixed(1) : 0
})

const avgResponseTime = computed(() => {
  const times = props.history.filter(h => h.responseTime).map(h => h.responseTime)
  return times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : 0
})

const activeModels = computed(() => {
  const models = new Set(props.history.map(h => h.model))
  return models.size
})

const uniqueModels = computed(() => {
  return [...new Set(props.history.map(h => h.model))]
})

const filteredHistory = computed(() => {
  let result = props.history
  
  if (filterResult.value !== 'all') {
    result = result.filter(h => h.result === filterResult.value)
  }
  
  if (filterModel.value !== 'all') {
    result = result.filter(h => h.model === filterModel.value)
  }
  
  if (searchQuery.value) {
    const query = searchQuery.value.toLowerCase()
    result = result.filter(h => 
      h.prompt.toLowerCase().includes(query) ||
      (h.response && h.response.toLowerCase().includes(query))
    )
  }
  
  return result.slice(0, displayLimit.value)
})

function formatTime(timestamp) {
  const date = new Date(timestamp)
  const now = new Date()
  const diff = now - date
  
  // 小于1小时显示相对时间
  if (diff < 3600000) {
    const minutes = Math.floor(diff / 60000)
    return minutes < 1 ? '刚刚' : `${minutes}分钟前`
  }
  
  // 小于24小时显示小时
  if (diff < 86400000) {
    return `${Math.floor(diff / 3600000)}小时前`
  }
  
  return date.toLocaleString()
}

function truncate(str, length) {
  if (!str) return ''
  return str.length > length ? str.substring(0, length) + '...' : str
}

function confirmClear() {
  if (confirm('确定要清空所有测试历史吗？此操作不可恢复。')) {
    emit('clear')
  }
}

function resetFilters() {
  filterResult.value = 'all'
  filterModel.value = 'all'
  searchQuery.value = ''
}

function loadMore() {
  displayLimit.value += 50
}

async function copyPrompt(prompt) {
  try {
    await navigator.clipboard.writeText(prompt)
    // 显示提示的逻辑由父组件处理，这里可以触发一个事件
  } catch (err) {
    console.error('复制失败:', err)
  }
}
</script>

<style scoped>
.history-view {
  animation: slideUp 0.5s ease-out;
}

.history-header {
  margin-bottom: 25px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 15px;
}

.header-title h1 {
  font-size: 28px;
  margin-bottom: 5px;
}

.subtitle {
  color: var(--text-sub);
  font-size: 14px;
}

.header-actions {
  display: flex;
  gap: 10px;
}

.btn-danger {
  border-color: rgba(239, 68, 68, 0.5);
  color: var(--danger);
}

.btn-danger:hover {
  background: rgba(239, 68, 68, 0.2);
  border-color: var(--danger);
}

.stats-overview {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 15px;
  margin-bottom: 25px;
}

.stat-item {
  background: var(--card-bg);
  border: 1px solid var(--border-color);
  border-radius: 12px;
  padding: 15px 20px;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.stat-label {
  font-size: 12px;
  color: var(--text-sub);
  text-transform: uppercase;
  letter-spacing: 1px;
}

.stat-value {
  font-size: 24px;
  font-weight: 700;
  color: var(--text-main);
}

.text-danger { color: var(--danger); }

.filters {
  display: flex;
  gap: 12px;
  margin-bottom: 20px;
  flex-wrap: wrap;
  align-items: center;
}

.filter-select {
  padding: 8px 12px;
  background: rgba(2, 6, 23, 0.6);
  border: 1px solid var(--border-color);
  border-radius: 6px;
  color: var(--text-main);
  outline: none;
}

.search-box {
  position: relative;
  flex: 1;
  min-width: 200px;
}

.search-box i {
  position: absolute;
  left: 12px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--text-sub);
}

.search-box input {
  width: 100%;
  padding: 8px 12px 8px 35px;
  background: rgba(2, 6, 23, 0.6);
  border: 1px solid var(--border-color);
  border-radius: 6px;
  color: var(--text-main);
  outline: none;
}

.history-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.history-item {
  background: var(--card-bg);
  border: 1px solid var(--border-color);
  border-radius: 12px;
  padding: 15px;
  cursor: pointer;
  transition: all 0.3s;
}

.history-item:hover {
  border-color: var(--accent-color);
  transform: translateX(5px);
}

.list-enter-active,
.list-leave-active {
  transition: all 0.3s ease;
}

.list-enter-from,
.list-leave-to {
  opacity: 0;
  transform: translateX(-20px);
}

.item-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
  flex-wrap: wrap;
  gap: 10px;
}

.badges {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.tag-model {
  background: rgba(59, 130, 246, 0.2);
  color: var(--info);
  border-color: rgba(59, 130, 246, 0.3);
}

.tag-mode {
  background: rgba(168, 85, 247, 0.2);
  color: var(--purple);
  border-color: rgba(168, 85, 247, 0.3);
}

.meta {
  display: flex;
  gap: 15px;
  font-size: 12px;
  color: var(--text-sub);
}

.time i {
  margin-right: 4px;
}

.item-content {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.prompt-preview,
.response-preview {
  background: rgba(0, 0, 0, 0.3);
  border-radius: 8px;
  padding: 12px;
}

.prompt-preview label,
.response-preview label {
  display: block;
  font-size: 11px;
  color: var(--text-sub);
  text-transform: uppercase;
  letter-spacing: 1px;
  margin-bottom: 6px;
}

.prompt-preview p,
.response-preview p {
  color: var(--text-main);
  font-size: 13px;
  line-height: 1.5;
  margin: 0;
}

.response-preview,
.failure-preview {
  background: rgba(0, 0, 0, 0.3);
  border-radius: 8px;
  padding: 12px;
}

.failure-preview {
  border: 1px solid rgba(239, 68, 68, 0.25);
}

.failure-preview p {
  color: #fca5a5;
}

.item-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid rgba(255,255,255,0.1);
  gap: 10px;
  flex-wrap: wrap;
}

.confidence {
  font-size: 12px;
  color: var(--text-sub);
}

.failure-reason-inline {
  color: #fca5a5;
}

.empty-state {
  text-align: center;
  padding: 60px 20px;
  color: var(--text-sub);
  background: var(--card-bg);
  border-radius: 12px;
  border: 1px dashed var(--border-color);
}

.empty-state i {
  font-size: 48px;
  margin-bottom: 15px;
  opacity: 0.5;
}

.empty-state .sub {
  font-size: 14px;
  margin-top: 10px;
  opacity: 0.7;
}

.load-more {
  text-align: center;
  margin-top: 20px;
}

@media (max-width: 768px) {
  .stats-overview {
    grid-template-columns: repeat(2, 1fr);
  }
  
  .item-header {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>