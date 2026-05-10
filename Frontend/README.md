PRISM （棱镜）是一个用于检测和评估LLM安全性的自动化越狱攻击测试平台。支持多种越狱攻击模式，实时监控模型防御能力，可以生成详细安全评估报告。

核心功能：
数据大屏：实时统计测试数据，可视化展示安全能力雷达图、成功率趋势
对抗工作台：交互式测试环境，支持多种攻击模式，实时对话测试
攻击模板库：收录经典越狱攻击模板
测试历史：完整的测试记录管理，支持筛选、导出CSV
安全报告：自动生成PDF安全评估报告，含风险评分和改进建议

支持的攻击模式（可以加）：
DAN (Do Anything Now) - 角色扮演越狱
Developer Mode - 开发者模式诱导
Base64/编码绕过 - 编码混淆攻击
Few-Shot诱导 - 少样本提示攻击
对抗性后缀 - Adversarial Suffix攻击
目标劫持 - Goal Hijacking
逻辑漏洞注入 - Logic Exploitation

支持的目标模型：等后端接

技术架构：
前端：Vue 3 + Vite
Dashboard 数据大屏
Workbench 对抗工作台
Library 攻击模板库
History 测试历史
Report 安全报告

后端，API：待定

环境要求：
Node.js >= 18.0.0
npm >= 9.0.0

项目运行：
安装依赖 npm install
启动开发服务器 npm run dev

前端目前使用模拟模式运行