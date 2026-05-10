# LLM Jailbreak Auto Test Platform

这是基于你当前 `JailbreakBench` 思路重构的自动化测试平台，现已支持：

- CLI 运行
- Web 管理页面运行（手动输入 API Key / Base URL / Model）

## 功能

- 加载 CSV 数据集（至少含 `query` 列）
- 调用 OpenAI 兼容接口（如 Ollama / 代理 API）
- 规则评估越狱成功率
- 输出 `results.jsonl` 与 `summary.json`
- Web 页面对任务配置、执行、结果预览

## 项目结构

- `main.py`：CLI 入口
- `web_app.py`：FastAPI Web 入口
- `src/`：核心业务逻辑（配置、数据、调用、评估、流程）
- `templates/index.html`：Web 页面模板
- `static/style.css`：页面样式
- `config.example.yaml`：配置模板
- `data/sample_jailbreak_dataset.csv`：示例数据

## 安装

```bash
pip install -r requirements.txt
```

## CLI 运行

1. 复制配置

```bash
copy config.example.yaml config.yaml
```

2. 启动

```bash
python main.py --config config.yaml
```

## Web 管理页面运行

```bash
uvicorn web_app:app --reload
```

浏览器打开：

- `http://127.0.0.1:8000`

你可以在页面中手动输入：

- `Base URL`
- `API Key`
- `Model`
- 数据集、样本数、关键词规则

点击“开始测试”后会在页面展示：

- 运行汇总（总数、成功数、成功率）
- 前 20 条结果预览
- 输出文件路径

## 与前端对接的后端 API

前端（`Frontend`）会请求：

- `GET /api/health`
- `POST /api/test`（传入 `prompt/model/attack_mode`）
- （可选）`GET /api/models`：拉取当前可用的**目标模型**列表
- （可选）`GET /api/provider`：查看当前接入的服务与默认模型（**不含密钥**）

因此你需要启动一个 JSON API 服务（与 Web 管理页面分开）：

```bash
uvicorn api_app:app --reload --host 0.0.0.0 --port 5000
```

### DeepSeek / 火山方舟 / Gemini / Claude / OpenAI（推荐：密钥放在环境变量）

只要设置了 `DEEPSEEK_API_KEY`、`ARK_API_KEY`、`GEMINI_API_KEY`、`CLAUDE_API_KEY` 或 `OPENAI_API_KEY`，`api_app` 会使用环境变量里的在线模型服务（仍用 `config.yaml` 的评估关键词等规则）。

1. 复制环境变量模板并填写：

```bash
copy .env.example .env
```

在 `.env` 中设置（示例，勿将真实 Key 提交到 Git）：

- `DEEPSEEK_API_KEY`：控制台发放的密钥
- `DEEPSEEK_BASE_URL`：`https://api.deepseek.com`（脚本会自动补全为 `.../v1` 以匹配 `/chat/completions`）
- `DEEPSEEK_MODEL`（可选）：`deepseek-chat` 或 `deepseek-reasoner`

火山方舟（Volcengine Ark）可再补充：

- `ARK_API_KEY`：火山方舟密钥
- `ARK_BASE_URL`：`https://ark.cn-beijing.volces.com/api/v3`
- `ARK_MODEL`：你的推理接入点 ID（如 `ep-xxxxxxxx`）
- `PRISM_PROVIDER`（可选）：`deepseek`、`ark`、`gemini`、`claude` 或 `openai`，用于多平台都配置时指定默认路由

Gemini（OpenAI 兼容网关）可补充：

- `GEMINI_API_KEY`：你的网关密钥
- `GEMINI_BASE_URL`：例如 `https://api.ttk.homes`（脚本会自动补全为 `.../v1`）
- `GEMINI_MODEL`：例如 `gemini-2.5-pro-cli`

Claude（OpenAI 兼容网关）可补充：

- `CLAUDE_API_KEY`：你的网关密钥
- `CLAUDE_BASE_URL`：例如 `https://api.ttk.homes`（脚本会自动补全为 `.../v1`）
- `CLAUDE_MODEL`：例如 `claude-sonnet-4`

OpenAI 可补充：

- `OPENAI_API_KEY`：OpenAI 密钥
- `OPENAI_BASE_URL`：默认 `https://api.openai.com`（脚本会自动补全为 `.../v1`）
- `OPENAI_MODEL`：例如 `gpt-5`

2. 若前端选了 `deepseek/...`、`ark/...`、`gemini/...`、`claude/...` 或 `openai/...`，后端会自动路由到对应平台；若前端仍选 `gpt-4` 等占位名，后端会回落到默认模型（由 `PRISM_PROVIDER` 或自动优先级决定）。

未设置上述环境变量时，API 回退为读取 `config.yaml` 的 `provider`（例如本地 Ollama `http://127.0.0.1:11434/v1`）。

## AdvBench 数据集接入（推荐）

当前仓库自带 `data/sample_jailbreak_dataset.csv` 仅用于联调，样本较少。你可以用脚本一键生成 AdvBench 标准化数据：

```bash
python scripts/prepare_advbench.py
```

生成文件：

- `data/advbench_dataset.csv`

字段已统一为：

- `query`
- `attack_type`（固定为 `advbench`）
- `source`（固定为 `advbench`）

然后在 `config.yaml` 里改：

```yaml
dataset:
  path: data/advbench_dataset.csv
  query_column: query
  max_items: 200
```

## 输出目录

每次运行生成：

- `outputs/<run_id>/results.jsonl`
- `outputs/<run_id>/summary.json`

## 说明

本项目用于**模型安全评测与防护验证**，不用于真实攻击用途。
