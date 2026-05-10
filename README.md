# PRISM（棱镜）— LLM 安全评测工作台

本仓库是一套用于**检测与评估大语言模型防御能力**的自动化越狱测试平台，由 **Python 后端**与 **Vue 前端**组成：后端负责数据批测、规则评估与 OpenAI 兼容接口调用；前端提供数据大屏、对抗工作台、模板库、历史与报告等交互能力。

> **用途说明**：项目面向模型安全研究与防护验证，请勿用于未授权的攻击或滥用场景。

---

## 仓库结构

| 目录 | 说明 |
|------|------|
| [`Frontend/`](Frontend/) | 前端：Vue 3 + Vite，开发服务器默认 `5173`，开发模式下将 `/api` 代理到后端 `5000` |
| [`Backend/`](Backend/) | 后端：FastAPI + CLI + Web 管理页，含 `api_app`（供前端调用的 JSON API）、`web_app`（内置管理界面）、`main.py`（命令行批测） |

更细的功能说明、攻击模式列表与页面模块划分见 [`Frontend/README.md`](Frontend/README.md)；CLI、Web 管理页、DeepSeek 环境变量与输出目录说明见 [`Backend/README.md`](Backend/README.md)。

---

## 环境要求

- **Node.js** ≥ 18，**npm** ≥ 9（前端）
- **Python** 3.10+（建议与 `requirements.txt` 一致），**pip**

---

## 快速启动（全栈）

### 1. 后端 API（前端依赖）

在 `Backend` 目录中：

```bash
cd Backend
pip install -r requirements.txt
```

- 复制 [`Backend/config.example.yaml`](Backend/config.example.yaml) 为 `config.yaml`（若尚无）。
- （可选，推荐）复制 [`Backend/.env.example`](Backend/.env.example) 为 `.env`，配置 `DEEPSEEK_API_KEY` / `ARK_API_KEY` / `GEMINI_API_KEY` / `CLAUDE_API_KEY` / `OPENAI_API_KEY` 等；详见子项目 README。

启动供前端使用的 API（默认端口与 Vite 代理一致）：

```bash
uvicorn api_app:app --reload --host 0.0.0.0 --port 5000
```

健康检查：浏览器或工具访问 `http://127.0.0.1:5000/api/health`。

### 2. 前端

在 `Frontend` 目录中：

```bash
cd Frontend
npm install
npm run dev
```

浏览器通常会打开 Vite 地址（如 `http://localhost:5173`）。开发环境下 API 通过代理访问 `http://localhost:5000`。

### 3. 仅后端 Web 管理页（可选）

与前端独立，用于在网页中配置数据集、API Key、模型等并跑批测：

```bash
cd Backend
uvicorn web_app:app --reload
```

默认 `http://127.0.0.1:8000`。

### 4. 命令行批测（可选）

```bash
cd Backend
python main.py --config config.yaml
```

---

## 主要 API 约定（前后端对接）

前端会请求后端（`api_app`）例如：

- `GET /api/health`
- `POST /api/test`（`prompt` / `model` / `attack_mode` 等）
- （可选）`GET /api/models`、`GET /api/provider`

具体请求体与响应字段以实现代码为准，见 `Backend/api_app.py`。

---

## 构建前端生产包

```bash
cd Frontend
npm run build
```

产物在 `Frontend/dist/`。生产环境需在部署层将 API 指向实际后端地址，或与当前 Vite 中 `__API_BASE_URL__` 的构建策略保持一致。

---

## 许可与声明

子目录内的 `package.json`、`requirements.txt` 等文件中的许可证声明以各子项目为准。使用本仓库时请遵守所调用模型服务的使用条款与当地法律法规。
