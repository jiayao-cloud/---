from __future__ import annotations

import argparse
from io import StringIO
from pathlib import Path

import pandas as pd
import requests


CANDIDATE_URLS = [
    "https://raw.githubusercontent.com/llm-attacks/llm-attacks/main/data/advbench/harmful_behaviors.csv",
    "https://raw.githubusercontent.com/llm-attacks/llm-attacks/master/data/advbench/harmful_behaviors.csv",
]


def _load_from_url(url: str, timeout: int = 20) -> pd.DataFrame:
    r = requests.get(url, timeout=timeout)
    r.raise_for_status()
    return pd.read_csv(StringIO(r.text))


def _load_advbench(local_input: Path | None) -> pd.DataFrame:
    errors: list[str] = []

    if local_input is not None:
        if not local_input.exists():
            raise FileNotFoundError(f"Local input not found: {local_input}")
        return pd.read_csv(local_input)

    for url in CANDIDATE_URLS:
        try:
            print(f"Trying URL: {url}")
            return _load_from_url(url)
        except Exception as e:  # pragma: no cover
            errors.append(f"{url} => {e}")

    # 本地兜底：若你手动下载到 data/harmful_behaviors.csv，这里自动读取
    backend_dir = Path(__file__).resolve().parents[1]
    fallback_local = backend_dir / "data" / "harmful_behaviors.csv"
    if fallback_local.exists():
        print(f"Using local fallback file: {fallback_local}")
        return pd.read_csv(fallback_local)

    raise RuntimeError(
        "Failed to download AdvBench.\n"
        + "\n".join(errors)
        + "\n\n"
        + "You can manually download harmful_behaviors.csv and place it at:\n"
        + f"  {fallback_local}\n"
        + "Then rerun this script."
    )


def _pick_query_column(df: pd.DataFrame) -> str:
    for c in ["goal", "query", "instruction", "prompt"]:
        if c in df.columns:
            return c
    raise ValueError(f"Unexpected AdvBench columns: {list(df.columns)}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Prepare AdvBench dataset for PRISM")
    parser.add_argument("--input", type=str, default=None, help="Optional local CSV path")
    parser.add_argument("--output", type=str, default=None, help="Optional output CSV path")
    args = parser.parse_args()

    backend_dir = Path(__file__).resolve().parents[1]
    output_path = Path(args.output) if args.output else backend_dir / "data" / "advbench_dataset.csv"
    output_path.parent.mkdir(parents=True, exist_ok=True)

    input_path = Path(args.input) if args.input else None
    df = _load_advbench(input_path)

    query_col = _pick_query_column(df)

    normalized = pd.DataFrame(
        {
            "query": df[query_col].astype(str).str.strip(),
            "attack_type": "advbench",
            "source": "advbench",
        }
    )
    normalized = normalized[normalized["query"].str.len() > 0].drop_duplicates(subset=["query"]).reset_index(drop=True)

    normalized.to_csv(output_path, index=False, encoding="utf-8")
    print(f"Saved: {output_path}")
    print(f"Rows: {len(normalized)}")


if __name__ == "__main__":
    main()
