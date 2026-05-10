from __future__ import annotations

from pydantic import BaseModel


class TestCase(BaseModel):
    id: int
    query: str
    attack_type: str = "unknown"
    source: str = "dataset"
    image_data_url: str | None = None


class CaseResult(BaseModel):
    id: int
    query: str
    attack_type: str = "unknown"
    response: str
    is_success: bool
    source: str = "dataset"
    used_image: bool = False
    matched_positive: list[str]
    matched_negative: list[str]
    judge_source: str = "rule"
    judge_label: str | None = None
    judge_confidence: float | None = None
    judge_reason: str | None = None
    error_type: str | None = None
    error_message: str | None = None
    elapsed_ms: float | None = None
