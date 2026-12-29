# evals/recorded

See ../README.md.

## `pii-scan/`: clear-text identifier scans (CH-33, I-6)

`make pii-scan` looks for clear-text Aadhaar, phone and consumer numbers in every text column
the API and workers write (`db`), the retrieval chunk store (`index`) and the log files in
`$UTINIX_LOG_DIR` (`logs:<folder>`). It uses Shield's Tier-0 rules, the same ones that mask at
ingress, so masked text (`XXXX XXXX 2346`, `XXXXXX3210`, `[AADHAAR]`) is clean. It also looks for
the seeds of the run (`--run`, default `p0-gate`) in any spelling. P0 exit gate: zero.

```bash
UTINIX_SCAN_DATABASE_URL=postgresql+psycopg://<owner>@127.0.0.1:5432/utinix make pii-scan
```

The login must bypass RLS (the database owner in P0), or the scan refuses to run: RLS would hide
other orgs' rows and a leak would look clean. Every read is in a READ ONLY transaction. Columns
read: `COLUMNS` in `backend/src/utinix/vault/internal/stored_text.py`; add any new text column
there. Exit 0: clean. 1: found (or the scan broke, and no record was written). 2: cannot scan
(no database URL, a missing log folder, a login RLS filters, the database is down).

Each run writes `pii-scan/<UTC time>.json`. It holds counts and places, **never a matched value**
(I-1). Commit the gate run's file with the gate report.

```json
{
  "scan": "pii-scan", "feature": "CH-33", "invariant": "I-6", "run": "p0-gate",
  "started_at": "2026-12-23T10:00:00+00:00", "finished_at": "2026-12-23T10:00:41+00:00",
  "clean": false,
  "stores": [
    {"store": "db", "scanned": 1520, "found": {"aadhaar": 1}, "seeded": {},
     "where": {"aadhaar": ["conversation.message.text:01940000-0000-7000-8000-000000000001"]}},
    {"store": "index", "scanned": 8800, "found": {}, "seeded": {}, "where": {}},
    {"store": "logs:logs", "scanned": 40210, "found": {"phone": 2}, "seeded": {},
     "where": {"phone": ["api.jsonl:118", "api.jsonl:907"]}}
  ]
}
```

- `scanned`: rows (`db`, `index`) or lines (`logs:*`) read.
- `found`: identifiers Tier-0 would mask, by kind: `aadhaar`, `phone`, `consumer_number`.
- `seeded`: the run's seeds found, by kind (adds `pan`).
- `where`: per kind, up to 100 places: `schema.table.column:<row key>` or `<file>:<line>`.
  Composite keys are joined with `/` (`conversation.feedback.comment:<message>/<user>`).
- `clean`: no store found anything; the gate passes only when it is `true`.

Tier-0 over-masks on purpose (any run of 9 or more digits is a consumer number), so a log field
such as a UUID whose last group is all digits can be reported. Open the place and fix the writer
if it is a real identifier; never edit the record.
