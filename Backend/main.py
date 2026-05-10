from __future__ import annotations

import argparse
from pathlib import Path

from src.config import load_config
from src.runner import run_pipeline


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="LLM jailbreak auto test platform")
    parser.add_argument("--config", type=Path, required=True, help="Path to config yaml")
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    cfg = load_config(args.config)
    run_pipeline(cfg)


if __name__ == "__main__":
    main()
