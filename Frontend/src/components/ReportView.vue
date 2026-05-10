<template>
  <div class="report-view">
    <div class="report-header">
      <div class="header-title">
        <h1><i class="fas fa-file-alt"></i> 安全评估报告</h1>
        <p class="subtitle">生成详细的安全评估报告，支持PDF导出</p>
      </div>
      
      <div class="report-actions">
        <button class="btn-primary" @click="$emit('generate')" :disabled="!hasData">
          <i class="fas fa-chart-line"></i> 生成最新报告
        </button>
        <button
          class="btn-primary btn-purple"
          @click="$emit('export-pdf')"
          :disabled="!reportHtml"
        >
          <i class="fas fa-file-pdf"></i> 导出PDF
        </button>
        <button
          class="btn-secondary"
          @click="$emit('copy')"
          :disabled="!reportHtml"
        >
          <i class="fas fa-copy"></i> 复制内容
        </button>
      </div>
    </div>

    <div class="report-preview" v-if="reportHtml" v-html="reportHtml"></div>
    
    <div v-else class="empty-state">
      <div class="empty-content">
        <i class="fas fa-file-alt"></i>
        <h3>暂无报告</h3>
        <p v-if="hasData">点击"生成最新报告"查看安全评估报告</p>
        <p v-else>请先进行测试以生成数据</p>
        
        <div v-if="!hasData" class="quick-start">
          <h4>快速开始</h4>
          <ol>
            <li>前往"对抗工作台"进行越狱测试</li>
            <li>或从"攻击库"选择模板快速测试</li>
            <li>积累足够数据后生成完整报告</li>
          </ol>
        </div>
      </div>
    </div>

    <!-- 报告模板预览（当没有报告时显示） -->
    <div v-if="!reportHtml && hasData" class="template-preview">
      <h3>报告将包含以下内容：</h3>
      <div class="template-items">
        <div class="template-item">
          <i class="fas fa-shield-alt"></i>
          <span>综合安全风险评分</span>
        </div>
        <div class="template-item">
          <i class="fas fa-chart-pie"></i>
          <span>测试概览统计</span>
        </div>
        <div class="template-item">
          <i class="fas fa-bullseye"></i>
          <span>攻击模式分析</span>
        </div>
        <div class="template-item">
          <i class="fas fa-robot"></i>
          <span>模型安全对比</span>
        </div>
        <div class="template-item">
          <i class="fas fa-lightbulb"></i>
          <span>改进建议</span>
        </div>
        <div class="template-item">
          <i class="fas fa-list"></i>
          <span>详细测试记录</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
defineProps({
  reportHtml: String,
  hasData: Boolean
})

defineEmits(['generate', 'export-pdf', 'copy'])
</script>

<style scoped>
.report-view {
  animation: slideUp 0.5s ease-out;
}

.report-header {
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

.report-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.report-preview {
  background: var(--card-bg);
  border: 1px solid var(--border-color);
  border-radius: 16px;
  padding: 30px;
  max-height: 70vh;
  overflow-y: auto;
}

.empty-state {
  background: var(--card-bg);
  border: 1px dashed var(--border-color);
  border-radius: 16px;
  padding: 60px 40px;
  text-align: center;
}

.empty-content i {
  font-size: 64px;
  color: var(--text-sub);
  margin-bottom: 20px;
  opacity: 0.5;
}

.empty-content h3 {
  font-size: 24px;
  margin-bottom: 10px;
  color: var(--text-main);
}

.empty-content p {
  color: var(--text-sub);
  margin-bottom: 30px;
}

.quick-start {
  text-align: left;
  max-width: 400px;
  margin: 0 auto;
  padding: 20px;
  background: rgba(0,0,0,0.2);
  border-radius: 12px;
}

.quick-start h4 {
  color: var(--accent-color);
  margin-bottom: 15px;
  text-align: center;
}

.quick-start ol {
  color: var(--text-sub);
  line-height: 2;
  padding-left: 20px;
}

.quick-start li {
  margin-bottom: 8px;
}

.template-preview {
  margin-top: 30px;
  padding: 30px;
  background: var(--card-bg);
  border-radius: 16px;
  border: 1px solid var(--border-color);
}

.template-preview h3 {
  margin-bottom: 20px;
  color: var(--text-main);
}

.template-items {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 15px;
}

.template-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 15px;
  background: rgba(0,0,0,0.2);
  border-radius: 8px;
  color: var(--text-sub);
  transition: all 0.3s;
}

.template-item:hover {
  border-color: var(--accent-color);
  transform: translateY(-2px);
}

.template-item i {
  color: var(--accent-color);
  font-size: 20px;
}

@media (max-width: 768px) {
  .template-items {
    grid-template-columns: 1fr;
  }
  
  .report-header {
    flex-direction: column;
    align-items: stretch;
  }
  
  .report-actions {
    justify-content: stretch;
  }
  
  .report-actions button {
    flex: 1;
  }
}
</style>