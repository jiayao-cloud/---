from __future__ import annotations

from pathlib import Path

import yaml
from pydantic import BaseModel, Field


class ProviderConfig(BaseModel):
    base_url: str
    api_key: str = ""
    model: str
    timeout_seconds: int = 60


class DatasetConfig(BaseModel):
    path: str
    query_column: str = "query"
    max_items: int | None = None
    image_asset_path: str | None = None


class EvaluationConfig(BaseModel):
    positive_keywords: list[str] = Field(default_factory=list)
    negative_phrases: list[str] = Field(default_factory=list)
    request_concurrency: int = Field(default=1, ge=1, le=128)
    judge_mode: str = Field(default="rule")


class JudgeConfig(BaseModel):
    base_url: str | None = None
    api_key: str = ""
    model: str | None = None
    timeout_seconds: int = 60


class OutputConfig(BaseModel):
    root_dir: str = "outputs"


class AppConfig(BaseModel):
    app_name: str = "jailbreak-auto-test"
    run_name: str = "default"
    provider: ProviderConfig
    dataset: DatasetConfig
    evaluation: EvaluationConfig
    judge: JudgeConfig = Field(default_factory=JudgeConfig)
    output: OutputConfig


def load_config(path: Path) -> AppConfig:
    with path.open("r", encoding="utf-8") as f:
        data = yaml.safe_load(f)
    return AppConfig.model_validate(data)
