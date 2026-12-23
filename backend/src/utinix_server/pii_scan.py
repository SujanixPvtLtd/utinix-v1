"""Start-up for ``make pii-scan``: the clear-text identifier scan (CH-33, I-6).

    UTINIX_SCAN_DATABASE_URL=postgresql+psycopg://... \
      python -m utinix_server.pii_scan --logs DIR --out FILE [--run NAME]

The database login must bypass RLS (the owner in P0); every read is READ ONLY. Exit 0 clean,
1 found (or the scan broke, and no record was written), 2 cannot scan. What is scanned and the
record: ``utinix.proof_runtime.pii_scan``.

Owner: Shield + Proof (Kartick), wiring by Bedrock.
"""

from __future__ import annotations

import argparse
import asyncio
import os
import sys
from collections.abc import Sequence
from datetime import UTC, datetime
from pathlib import Path

from utinix.proof_runtime.pii_scan import scan, write
from utinix.shield.api import TargetReport
from utinix.vault import api as vault
from utinix.vault.ports import DatabaseConfigError

DATABASE_URL_ENV = "UTINIX_SCAN_DATABASE_URL"


async def _scan(url: str, logs: Sequence[Path], run: str) -> list[TargetReport]:
    engine = vault.create_engine(url)
    try:
        return await scan(vault.create_stored_text_reader(engine), logs, run)
    finally:
        await engine.dispose()


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="pii-scan", description="Clear-text identifier scan")
    parser.add_argument("--logs", type=Path, action="append", default=[], help="a log folder")
    parser.add_argument("--out", type=Path, required=True, help="the record file to write")
    parser.add_argument("--run", default="p0-gate", help="the run whose seeds to look for")
    args = parser.parse_args(argv)
    url, logs = os.environ.get(DATABASE_URL_ENV), list[Path](args.logs)
    if not url or not all(folder.is_dir() for folder in logs):
        sys.stderr.write(f"cannot scan: set {DATABASE_URL_ENV}; every --logs must be a folder\n")
        return 2
    started = datetime.now(UTC)
    try:
        reports = asyncio.run(_scan(url, logs, args.run), loop_factory=asyncio.SelectorEventLoop)
    except (PermissionError, ConnectionError, DatabaseConfigError) as exc:
        sys.stderr.write(f"cannot scan: {type(exc).__name__}: {exc}\n")
        return 2
    return 0 if write(reports, args.run, started, args.out) else 1


if __name__ == "__main__":
    sys.exit(main())
