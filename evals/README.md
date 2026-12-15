# evals/ (Proof)

Owner: Shield + Proof (Kartick). Golden cases are validated by HR and regulatory SMEs.

| Path | What | Runs |
|---|---|---|
| `gates.yaml` | The gate numbers per phase: the **one** config value the server enforces and the UI shows | read by Proof and the admin console |
| `schema/` | JSON Schema for a golden case | CI validates every case |
| `golden/<family>/` | Versioned JSONL cases + source refs (`f1_policy`, `f2_safety`, `f3_draft`, …) | PR (recorded), nightly (live) |
| `leak/` | Cross-group audiences and probes | every PR; gate is zero leaks |
| `redteam/` | promptfoo configs (telemetry off) | nightly from P1 |
| `recorded/` | Recorded model responses for the deterministic PR gate | every PR |

Five numbers are gated separately: correct on answerable, false refusals, refusal-type accuracy,
citation validity, supersession. A gate passes when the point estimate meets the target and the
pessimistic end of the 95% bootstrap interval is within 2 pp. The judge is from a different model
family than the generator, pinned by hash, and must reach ≥85% agreement with ≥100 human labels.
