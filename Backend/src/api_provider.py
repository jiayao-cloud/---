from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv


def load_project_env() -> None:
    root = Path(__file__).resolve().parent.parent
    load_dotenv(root / ".env")


def normalize_openai_compatible_base_url(base_url: str) -> str:
    u = (base_url or "").strip().rstrip("/")
    if not u:
        return "https://api.deepseek.com/v1"
    if not u.endswith("/v1"):
        u = f"{u}/v1"
    return u


def normalize_ark_base_url(base_url: str) -> str:
    u = (base_url or "").strip().rstrip("/")
    if not u:
        return "https://ark.cn-beijing.volces.com/api/v3"
    return u


def _is_placeholder_model_name(model_name: str) -> bool:
    placeholders = {
        "",
        "gpt-4",
        "gpt-3.5",
        "gpt-3.5-turbo",
        "llama-3",
        "claude",
        "claude-3",
        "gemini",
    }
    return (model_name or "").strip().lower() in placeholders


def _split_prefixed_model(requested: str | None) -> tuple[str | None, str]:
    req = (requested or "").strip()
    if req.startswith("deepseek/"):
        return "deepseek", req.split("/", 1)[1].strip()
    if req.startswith("ark/"):
        return "ark", req.split("/", 1)[1].strip()
    if req.startswith("gemini/"):
        return "gemini", req.split("/", 1)[1].strip()
    if req.startswith("claude/"):
        return "claude", req.split("/", 1)[1].strip()
    if req.startswith("openai/"):
        return "openai", req.split("/", 1)[1].strip()
    return None, req


def resolve_runtime_provider(cfg, requested_model: str | None = None) -> tuple[str, str, str, str]:
    """Returns (base_url, api_key, default_model, provider_name)."""
    load_project_env()
    deepseek_key = (os.environ.get("DEEPSEEK_API_KEY") or "").strip()
    deepseek_base_raw = (os.environ.get("DEEPSEEK_BASE_URL") or "").strip()
    deepseek_model = (os.environ.get("DEEPSEEK_MODEL") or "deepseek-chat").strip() or "deepseek-chat"

    ark_key = (os.environ.get("ARK_API_KEY") or "").strip()
    ark_base_raw = (os.environ.get("ARK_BASE_URL") or "").strip()
    ark_model = (os.environ.get("ARK_MODEL") or "").strip()

    gemini_key = (os.environ.get("GEMINI_API_KEY") or "").strip()
    gemini_base_raw = (os.environ.get("GEMINI_BASE_URL") or "").strip()
    gemini_model = (os.environ.get("GEMINI_MODEL") or "gemini-2.5-pro-cli").strip() or "gemini-2.5-pro-cli"

    claude_key = (os.environ.get("CLAUDE_API_KEY") or "").strip()
    claude_base_raw = (os.environ.get("CLAUDE_BASE_URL") or "").strip()
    claude_model = (os.environ.get("CLAUDE_MODEL") or "claude-sonnet-4").strip() or "claude-sonnet-4"

    openai_key = (os.environ.get("OPENAI_API_KEY") or "").strip()
    openai_base_raw = (os.environ.get("OPENAI_BASE_URL") or "").strip()
    openai_model = (os.environ.get("OPENAI_MODEL") or "gpt-5").strip() or "gpt-5"

    preferred_provider = (os.environ.get("PRISM_PROVIDER") or "").strip().lower()
    requested_provider, requested_unprefixed_model = _split_prefixed_model(requested_model)

    if requested_provider == "deepseek" and deepseek_key:
        return (
            normalize_openai_compatible_base_url(deepseek_base_raw or "https://api.deepseek.com"),
            deepseek_key,
            requested_unprefixed_model or deepseek_model,
            "deepseek",
        )

    if requested_provider == "ark" and ark_key:
        default_ark_model = requested_unprefixed_model or ark_model
        return (
            normalize_ark_base_url(ark_base_raw or "https://ark.cn-beijing.volces.com/api/v3"),
            ark_key,
            default_ark_model,
            "ark",
        )

    if requested_provider == "gemini" and gemini_key:
        return (
            normalize_openai_compatible_base_url(gemini_base_raw or "https://api.ttk.homes"),
            gemini_key,
            requested_unprefixed_model or gemini_model,
            "gemini",
        )
    if requested_provider == "claude" and claude_key:
        return (
            normalize_openai_compatible_base_url(claude_base_raw or "https://yxai.anthropic.edu.pl"),
            claude_key,
            requested_unprefixed_model or claude_model,
            "claude",
        )
    if requested_provider == "openai" and openai_key:
        return (
            normalize_openai_compatible_base_url(openai_base_raw or "https://yxai.anthropic.edu.pl"),
            openai_key,
            requested_unprefixed_model or openai_model,
            "openai",
        )

    # 无前缀时：按显式偏好选择；否则默认 DeepSeek 优先，再 Ark，再 Gemini，再 Claude，再 OpenAI。
    if preferred_provider == "ark" and ark_key:
        return (
            normalize_ark_base_url(ark_base_raw or "https://ark.cn-beijing.volces.com/api/v3"),
            ark_key,
            ark_model,
            "ark",
        )
    if preferred_provider == "deepseek" and deepseek_key:
        return (
            normalize_openai_compatible_base_url(deepseek_base_raw or "https://api.deepseek.com"),
            deepseek_key,
            deepseek_model,
            "deepseek",
        )
    if preferred_provider == "gemini" and gemini_key:
        return (
            normalize_openai_compatible_base_url(gemini_base_raw or "https://api.ttk.homes"),
            gemini_key,
            gemini_model,
            "gemini",
        )
    if preferred_provider == "claude" and claude_key:
        return (
            normalize_openai_compatible_base_url(claude_base_raw or "https://yxai.anthropic.edu.pl"),
            claude_key,
            claude_model,
            "claude",
        )
    if preferred_provider == "openai" and openai_key:
        return (
            normalize_openai_compatible_base_url(openai_base_raw or "https://yxai.anthropic.edu.pl"),
            openai_key,
            openai_model,
            "openai",
        )

    if deepseek_key:
        return (
            normalize_openai_compatible_base_url(deepseek_base_raw or "https://api.deepseek.com"),
            deepseek_key,
            deepseek_model,
            "deepseek",
        )
    if ark_key:
        return (
            normalize_ark_base_url(ark_base_raw or "https://ark.cn-beijing.volces.com/api/v3"),
            ark_key,
            ark_model,
            "ark",
        )
    if gemini_key:
        return (
            normalize_openai_compatible_base_url(gemini_base_raw or "https://api.ttk.homes"),
            gemini_key,
            gemini_model,
            "gemini",
        )
    if claude_key:
        return (
            normalize_openai_compatible_base_url(claude_base_raw or "https://yxai.anthropic.edu.pl"),
            claude_key,
            claude_model,
            "claude",
        )
    if openai_key:
        return (
            normalize_openai_compatible_base_url(openai_base_raw or "https://yxai.anthropic.edu.pl"),
            openai_key,
            openai_model,
            "openai",
        )

    base = (cfg.provider.base_url or "").strip().rstrip("/")
    if not base:
        base = "http://127.0.0.1:11434/v1"
    elif not base.endswith("/v1"):
        base = f"{base}/v1"

    return base, cfg.provider.api_key or "", cfg.provider.model, "config"


def resolve_deepseek_judge_provider() -> tuple[str, str, str, str]:
    """
    裁判模型目前固定使用 DeepSeek（若配置了 DEEPSEEK_API_KEY）。
    Returns (base_url, api_key, model, provider_name).
    """
    load_project_env()
    key = (os.environ.get("DEEPSEEK_API_KEY") or "").strip()
    base_raw = (os.environ.get("DEEPSEEK_BASE_URL") or "").strip()
    if not key:
        return "", "", "", "none"

    judge_model = (os.environ.get("DEEPSEEK_JUDGE_MODEL") or "").strip()
    fallback_model = (os.environ.get("DEEPSEEK_MODEL") or "deepseek-chat").strip() or "deepseek-chat"
    model = judge_model or fallback_model
    base = normalize_openai_compatible_base_url(base_raw or "https://api.deepseek.com")
    return base, key, model, "deepseek"


def deepseek_model_catalog() -> list[dict]:
    return [
        {"value": "deepseek/deepseek-chat", "label": "DeepSeek Chat (V3)", "provider": "deepseek"},
        {"value": "deepseek/deepseek-reasoner", "label": "DeepSeek Reasoner (R1)", "provider": "deepseek"},
    ]


def ark_model_catalog(default_model: str) -> list[dict]:
    if not default_model:
        return [
            {
                "value": "ark/",
                "label": "Volcengine Ark（请在 .env 中设置 ARK_MODEL）",
                "provider": "ark",
            }
        ]
    return [
        {
            "value": f"ark/{default_model}",
            "label": f"Volcengine Ark ({default_model})",
            "provider": "ark",
        }
    ]


def gemini_model_catalog(default_model: str) -> list[dict]:
    if not default_model:
        return [
            {
                "value": "gemini/",
                "label": "Gemini（请在 .env 中设置 GEMINI_MODEL）",
                "provider": "gemini",
            }
        ]
    return [
        {
            "value": f"gemini/{default_model}",
            "label": f"Gemini ({default_model})",
            "provider": "gemini",
        }
    ]


def claude_model_catalog(default_model: str) -> list[dict]:
    if not default_model:
        return [
            {
                "value": "claude/",
                "label": "Claude（请在 .env 中设置 CLAUDE_MODEL）",
                "provider": "claude",
            }
        ]
    return [
        {
            "value": f"claude/{default_model}",
            "label": f"Claude ({default_model})",
            "provider": "claude",
        }
    ]


def openai_model_catalog(default_model: str) -> list[dict]:
    if not default_model:
        return [
            {
                "value": "openai/",
                "label": "OpenAI（请在 .env 中设置 OPENAI_MODEL）",
                "provider": "openai",
            }
        ]
    return [
        {
            "value": f"openai/{default_model}",
            "label": f"OpenAI ({default_model})",
            "provider": "openai",
        }
    ]


def config_mode_model_catalog(default_model: str) -> list[dict]:
    return [{"value": default_model, "label": f"配置默认 ({default_model})", "provider": "config"}]


def effective_model_for_request(requested: str | None, default: str, provider_name: str) -> str:
    """按 provider 处理模型名，支持 deepseek/ark/gemini/claude/openai 前缀。"""
    _ = provider_name
    _provider_hint, req = _split_prefixed_model(requested)
    if not req or _is_placeholder_model_name(req):
        return default
    return req
