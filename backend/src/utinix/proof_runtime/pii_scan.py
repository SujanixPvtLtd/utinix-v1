"""`make pii-scan`: clear-text Aadhaar, phone and consumer numbers in the database, the retrieval
chunk store and the log files (CH-33, I-6; P0 exit gate "clear-text identifiers in stores: 0").

The detectors are Shield's Tier-0 rules, the same ones that mask at ingress, so the scan and the
masker cannot drift apart; masked text such as ``XXXX XXXX 2346`` is clean. The seeds of
``--run`` (``SeedSet``) are found in any spelling as well. The record holds counts and places
(row keys, ``file:line``), never a matched value (I-1); its format is in evals/recorded/README.md.

Run it with ``make pii-scan`` (start-up and options: ``utinix_server.pii_scan``).

Owner: Shield + Proof (Kartick).
"""

from __future__ import annotations

import json
import sys
from collections.abc import AsyncIterator, Sequence
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path

from utinix.shield.api import FileTarget, SeedSet, TargetReport, scan_for_identifiers
from utinix.shield.ports import IdentifierKind, ScanChunk, ScanTarget
from utinix.vault.ports import StoredTextReader, TextStore

KINDS = frozenset({IdentifierKind.AADHAAR, IdentifierKind.PHONE, IdentifierKind.CONSUMER_NUMBER})


@dataclass(frozen=True, slots=True)
class StoreTarget:
    """A Vault store as a Shield ``ScanTarget``."""

    name: TextStore
    reader: StoredTextReader

    async def chunks(self) -> AsyncIterator[ScanChunk]:
        async for row in self.reader.rows(self.name):
            yield ScanChunk(row.ref, row.text)


async def scan(reader: StoredTextReader, logs: Sequence[Path], run: str) -> list[TargetReport]:
    targets: list[ScanTarget] = [StoreTarget("db", reader), StoreTarget("index", reader)]
    targets += [FileTarget(f"logs:{folder.name}", folder) for folder in logs]
    return await scan_for_identifiers(targets, SeedSet.for_run(run), KINDS)


def record(reports: Sequence[TargetReport], run: str, started: datetime) -> dict[str, object]:
    return {
        "scan": "pii-scan",
        "feature": "CH-33",
        "invariant": "I-6",
        "run": run,
        "started_at": started.isoformat(timespec="seconds"),
        "finished_at": datetime.now(UTC).isoformat(timespec="seconds"),
        "clean": all(r.clean for r in reports),
        "stores": [
            {"store": r.target, "scanned": r.chunks, "found": dict(r.unmasked),
             "seeded": dict(r.seed_hits), "where": {k: list(v) for k, v in r.where.items()}}
            for r in reports
        ],
    }  # fmt: skip


def write(reports: Sequence[TargetReport], run: str, started: datetime, out: Path) -> bool:
    """Write the record to ``out`` and one line per store to stdout; True when all clean."""
    result = record(reports, run, started)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    for r in reports:
        counts = [*sorted(r.unmasked.items()), *((f"seed {k}", v) for k, v in r.seed_hits.items())]
        found = ", ".join(f"{k} {v}" for k, v in counts)
        status = f"FAIL {r.target}: {found}" if found else f"ok   {r.target}"
        sys.stdout.write(f"{status} ({r.chunks} scanned)\n")
    sys.stdout.write(f"record: {out}\n")
    return result["clean"] is True
