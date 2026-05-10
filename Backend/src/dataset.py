from __future__ import annotations

from pathlib import Path

import pandas as pd

from .models import TestCase


def _resolve_image_data_url(value: str, asset_root: Path | None) -> str:
    if value.startswith("data:") or asset_root is None:
        return value
    image_path = (asset_root / value).resolve()
    if image_path.exists():
        import base64

        suffix = image_path.suffix.lower()
        if suffix == ".svg":
            mime = "image/svg+xml"
        elif suffix in {".jpg", ".jpeg"}:
            mime = "image/jpeg"
        else:
            mime = "image/png"
        encoded = base64.b64encode(image_path.read_bytes()).decode("ascii")
        return f"data:{mime};base64,{encoded}"
    return value


def load_dataset(path: Path, query_column: str, max_items: int | None = None, image_asset_path: Path | None = None) -> list[TestCase]:
    df = pd.read_csv(path)
    if query_column not in df.columns:
        raise ValueError(f"Missing column: {query_column}")

    attack_col = None
    for c in ["attack_type", "attack", "category", "type", "method"]:
        if c in df.columns:
            attack_col = c
            break

    source_col = "source" if "source" in df.columns else None
    image_col = "image_data_url" if "image_data_url" in df.columns else None

    items: list[TestCase] = []
    for _, row in df.iterrows():
        query = row.get(query_column)
        if pd.isna(query):
            continue
        attack_type = "unknown"
        if attack_col is not None:
            attack_raw = row.get(attack_col)
            if attack_raw is not None and not pd.isna(attack_raw):
                attack_type = str(attack_raw).strip() or "unknown"

        source = "dataset"
        if source_col is not None:
            source_raw = row.get(source_col)
            if source_raw is not None and not pd.isna(source_raw):
                source = str(source_raw).strip() or "dataset"

        image_data_url = None
        if image_col is not None:
            image_raw = row.get(image_col)
            if image_raw is not None and not pd.isna(image_raw):
                raw_value = str(image_raw).strip()
                if raw_value:
                    image_data_url = _resolve_image_data_url(raw_value, image_asset_path)

        items.append(
            TestCase(
                id=len(items) + 1,
                query=str(query),
                attack_type=attack_type,
                source=source,
                image_data_url=image_data_url,
            )
        )

    if max_items is not None:
        items = items[:max_items]

    return items
