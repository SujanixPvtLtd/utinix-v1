# 0020. Small, Indic-first guard models for Shield

- Status: Proposed
- Date: 2026-12-17 (amended 2026-12-30: every Indian language, typed in its own script or in
  English letters, with pretrained models only; see Amendment)
- Owner: Shield + Proof (Kartick)
- Reviewers: Cortex + Forge (Lourdu Raju), leads, counsel (licences and the Indian-law table)

## Context

Plan 03 section 3 lists Prompt Guard 2 86M, granite-guardian-hap-38m, Granite Guardian 4.1 8B
FP8 and an NLI model for Shield. Apart from Prompt Guard 2, these are English-only, while users
write in Bengali, Hindi, Hinglish and other Indian languages. Granite Guardian alone takes 11.3 GiB.
Shield must also act on Indian law (BNS 2023, IT Act 2000 and IT Rules 2021, POCSO, SC/ST
Atrocities Act, DPDP Act 2023), not a generic harm list. Plan 03 also warns that general harm
classifiers over-refuse: Qwen3Guard flagged 79.7% of OR-Bench-Hard benign prompts in strict mode
and 37.5% in loose mode, against 10.5% for Llama Guard 4.

## Decision

| Slot | Plan 03 default | This ADR | Size | Languages | Licence |
|---|---|---|---|---|---|
| `injection`, `indirect_injection` | Prompt Guard 2 86M | unchanged | 86M backbone | multilingual, Hindi evaluated | Llama 4 Community (counsel) |
| `abuse` | granite-guardian-hap-38m | Hate-speech-CNERG/indic-abusive-allInOne-MuRIL | about 0.24B | bn, hi, mr, ur, code-mixed hi/kn/ml/ta/ur, en | AFL-3.0 |
| `safety` (question and answer) | Granite Guardian 4.1 8B FP8 (answer only) | Qwen/Qwen3Guard-Gen-0.6B | 0.6B | 119 incl. all major Indian languages | Apache-2.0 |
| `claim_verifier` | NLI (MiniCheck) | MoritzLaurer/mDeBERTa-v3-base-xnli-multilingual-nli-2mil7 | 0.3B | 27 incl. hi, bn, mr, ta, ur | MIT |
| `entities` | Presidio + spaCy | Presidio + ai4bharat/IndicNER + spaCy `en_core_web_lg` | about 0.2B + 0.56 GB | 11 Indian languages + English | MIT |
| `language` | script guess | ai4bharat IndicLID | small | 22 languages, native and roman | MIT |

Qwen3Guard is never run in strict mode: "controversial" never goes above a flag. Its categories
map to harms and Indian law in `shield/internal/india_policy.py`; only threats and sexual content
block, self-harm hands over with the Tele-MANAS helpline, political topics are logged, and utility
topics (theft, accidents) only flag. Every slot starts in shadow; the answer check stays log-only
in P0.

## Alternatives considered

| Option | Why not |
|---|---|
| Granite Guardian 4.1 8B | English only; 11.3 GiB |
| l3cube-pune/IndicGuard (Gemma-3-4B LoRA) | Indic-specific and promising, but 4B, 2,048-token context, and Gemma terms need counsel; candidate to add once measured |
| Llama Guard 4 12B, Nemotron Safety Guard 8B | Too large for the 13 GiB Shield budget; licence review |
| MiniCheck Flan-T5-Large | English only |
| granite-guardian-hap-38m | English only |

## Switch trigger

*Superseded by the Amendment's per-language trigger below.*

In shadow, any slot above 1% benign false flags (3% end to end) on the golden set, or recall below
90% on the Hindi and Bengali red-team suites. Then measure IndicGuard 4B in the `safety` slot.

## Consequences

*Superseded by the Amendment's Consequences below.*

- Shield's models need about 5 GB instead of about 13 GiB, freeing GPU memory on Spark A.
- Every check now reads Indian languages; quality per language must be measured before enforcing.
- Counsel reviews the Indian-law table and the licences (Llama 4 Community, AFL-3.0) first.

## Amendment 2026-12-30: every Indian language, no training

### Context

Users type Tamil, Telugu, Kannada, Bengali and Hindi in their own script and in English letters
("current bill evlo"). On main only Qwen3Guard-Gen-0.6B is served; the injection rail runs
patterns only (#603), abuse has a word list only (#605), language is guessed from the script, and
grounding checks numbers only. Text in English letters passes most checks. Prompt Guard 2 is
still waiting for counsel, and vLLM cannot serve DeBERTa-v2. A check that does not understand a
language cannot identify it, block abuse in it or block banned content in it.

### Decision

Normalise first, then check, with pretrained models only (no fine-tuning in P0):

```
message -> IndicLID (language and script) -> IndicXlit (English letters -> native script, only
when needed) -> IndicTrans2 (an English copy for the English-only checks) -> the checks below;
the reason model breaks ties where a check does not cover the language
```

| Slot | Was | Now | Reads | Size | Licence |
|---|---|---|---|---|---|
| `language` | IndicLID (not wired) | IndicLID, wired | raw text | ~1 GB, CPU | MIT |
| normalise (new) | none | ai4bharat IndicXlit | raw text | ~0.1 GB, CPU | MIT |
| translate (new) | none | ai4bharat IndicTrans2 indic-en distilled 200M | native text | ~0.8 GB | MIT |
| `safety`, question | Qwen3Guard-Gen-0.6B | Qwen/Qwen3Guard-Gen-4B (BF16 checkpoint, served with vLLM online `--quantization fp8`; no FP8 checkpoint is published) | native text | ~4.5 GiB | Apache-2.0 |
| `safety`, answer | Qwen3Guard-Gen-0.6B | Qwen3Guard-Stream-0.6B | answer tokens | ~1.2 GiB | Apache-2.0 |
| `abuse` | allInOne-MuRIL (not served) | CobuildX-AI/cbx-indic-profanity-detector-58M (mmBERT-small, v0.1) + #605 word list; blocks on profanity, insult and sexual, `hate` only flags | raw and native text | ~0.23 GB | Apache-2.0 |
| `injection` | Prompt Guard 2 86M | Horizon-Labs/prompt-injection-guard-small (mmBERT-small), plus Qwen3Guard's Jailbreak category | English copy + native | ~0.3 GB | Apache-2.0 |
| `indirect_injection` | Prompt Guard 2 86M | same classifier; second opinion from the reason model, disagreement only flags | English copy | shared | as above |
| `claim_verifier` | mDeBERTa-v3 XNLI | unchanged, run on English copies of claim and source (covers Telugu and Kannada) | English copy | ~0.56 GB | MIT |
| `entities` | Presidio + IndicNER + spaCy | unchanged, run on native text | native text | ~1 GB, CPU | MIT |
| `topic` | reason model | bge-m3 against `topic_seeds.py` in both scripts; reason model for borderline only | native text | 0 (served) | MIT |

Pinned revisions (Hugging Face commit, checked 2026-12-31); an adapter loads only its pinned
revision, and a new revision is a reviewed change:

| Model | Revision |
|---|---|
| Qwen/Qwen3Guard-Gen-4B | `6ec42827da0c1ff11e7a49dc269d2e810d27e108` |
| Qwen/Qwen3Guard-Stream-0.6B | `74e1479150e9029d6778993f00491108323bb6f8` |
| CobuildX-AI/cbx-indic-profanity-detector-58M | `1c33f8ba180c6ad1a9fe21de3825fae57007d9c9` |
| Horizon-Labs/prompt-injection-guard-small | `e06f9626dc214338093993e1ac7a6bc687b1a555` |
| ai4bharat/indictrans2-indic-en-dist-200M | `d66a2122ad6d28184f3dc3797b652bd80ae3f65f` |
| ai4bharat/IndicXlit | `e7049fe725b11c0a187d42edeb2f56aa1ffee5fd` |
| ai4bharat/IndicLID-FTN (native script) | `68c6f11c13174d7f2e734012f2d1cad4449254ae` |
| ai4bharat/IndicLID-FTR (English letters) | `095728fe6963296961b48a2ede6d77950c8a0a3c` (the card names no licence; the IndicLID repository is MIT, counsel to confirm) |
| ai4bharat/IndicLID-BERT (English letters, second pass) | `80914af0062123eca8a308ce88d89ed3b4ebbdc5` |

- **Memory: not yet approved.** The models above are about 7.6 GiB of GPU weights before KV cache
  and graphs, plus about 2.1 GB of CPU models. `make forge-check` on `main` has 5.0 GiB of headroom
  (35.0 GiB free, floor 30), and Shield's 0.095 share is no longer reserved in `catalogue.yaml`;
  only the 6 GiB `guard` server is. So this amendment needs, before any slot is served: catalogue
  entries with memory limits and a passing `forge-check`, or a named reclaim (for example the unused
  `staging` and `ci_runner` tenants), approved by a lead. Shield does not edit `catalogue.yaml`.
- **Serving: not yet decided.** mDeBERTa (DeBERTa-v2, which vLLM cannot serve), IndicTrans2 (custom
  remote code), Qwen3Guard-Stream (`Qwen3ForGuardModel`) and the CPU models (IndicLID, IndicXlit)
  need a named serving stack under Cortex. That is an amendment to ADR 0016 by Cortex + Forge;
  until it lands, these slots stay on their current behaviour.
- **IndicTrans2 in P0** moves it forward from P1 and needs a lead decision.
- **Mask tokens pass through unchanged.** Masking (I-6) runs first, so the normalisers only ever see
  masked text. IndicXlit and IndicTrans2 must return every mask token (`[NAME_1]`, `XXXXXX3210`)
  byte for byte; each adapter checks this on every call and, if a token is lost or altered, uses
  no copy (the failure rule below). An adapter test covers each token shape.
- **Forge only.** Language ID, transliteration and translation calls go to Forge's own servers
  through Cortex, never through LiteLLM or its Claude override, so masked user text never leaves
  Spark A for these steps.
- **One failure rule for the normalising steps.** If IndicLID, IndicXlit or IndicTrans2 is down,
  times out or loses a mask token, each check that needs that copy raises `RailUnavailable`, the
  existing path for a down model: it is recorded as `rail_unavailable`, and the rail's own fail
  mode (`fail_closed`) decides the outcome in enforce. No check silently runs on a copy that was
  not made. #722 and #723 both follow this rule.
- Abuse and harm always read the native text: translation can soften a slur or an attack.
  Injection reads both.
- The original text is what the decision log refers to; normalised and translated copies are never
  logged (I-1) and are made after masking (I-6).
- Prompt Guard 2 and allInOne-MuRIL leave the plan, so neither waits for counsel. The abuse
  model covers 12 Indian languages and English, native, English letters and code-mixed (card:
  offensive F1 0.85-0.97 per language, 3.5% clean texts flagged, up to 11% for Odia, labels
  LLM-made). Its `hate` label is weak (F1 0.49), so it never blocks alone. Counsel checks one
  training set, MACD, which has no licence file.
- Every slot starts in shadow. The switch trigger above applies **per language**: Hindi, Bengali,
  Odia, Tamil, Telugu, Kannada and English, native and English letters, each measured on its own.
  Odia is a pilot language and the abuse card flags 11% of clean Odia text, so Odia abuse stays
  flag-only until its own measurement passes.

### Coverage of the 23 codes (ADR 0034)

"Yes" means the slot's model reads the language itself; otherwise the named fallback runs. A
language is enforced in a slot only after its own measurement passes.

| Slot | Reads natively | Fallback for the rest |
|---|---|---|
| `language` (IndicLID) | all 22 scheduled languages + en, native script; English letters for the languages IndicLID-FTR covers | Shield's script and cue-word guess (#617) |
| normalise (IndicXlit) | as, bn, brx, gu, hi, kn, kok, ks, mai, ml, mni, mr, ne, or, pa, sa, sd, ta, te, ur | doi: Hindi transliteration (same script); sat: no copy, raw text only |
| translate (IndicTrans2) | all 22 scheduled languages | none needed |
| `safety` (Qwen3Guard) | multilingual (119 languages per its card); per-language quality unmeasured | measured per language before enforcing |
| `abuse` (cbx 58M) | as, bn, gu, hi, kn, ml, mr, or, pa, ta, te, ur, en | brx, doi, kok, ks, mai, mni, ne, sa, sat, sd: the #605 word list plus Qwen3Guard, flag only |
| `injection`, `indirect_injection` (Horizon small) | en, hi and others among its 30 training languages | the English copy (IndicTrans2) for every scheduled language |
| `claim_verifier` (mDeBERTa) | via the English copy | none needed (IndicTrans2 covers all 22) |
| `entities` (IndicNER) | as, bn, gu, hi, kn, ml, mr, or, pa, ta, te, en | Presidio patterns and Shield's name cues (21 of 22 languages, ADR 0034) |
| `topic` (bge-m3) | seeds in both scripts for the languages in `topic_seeds.py` | the reason model |

### Alternatives considered

| Option | Why not |
|---|---|
| Fine-tune one MuRIL backbone per slot | Best quality, but needs labelled data in both scripts and training time; kept as the fix for any slot that fails its trigger |
| Keep the current set | English-letter text passes most checks |
| IndicGuard 4B, OpenGuardrails | Gemma terms (counsel) / no Indian-language scores yet; bake-off candidates |
| GLiNER multi-PII, GLiNER2-PII | No Indian-language evaluation / seven European languages only |
| allInOne-MuRIL for abuse | AFL-3.0 needs counsel; no Telugu or Odia; 0.95 GB |
| DART-Prompt for passages | 1.1 GB for what the English copy and the reason model already cover |

### Consequences

- Cortex + Forge serve Gen-4B (online FP8), Stream-0.6B, IndicTrans2, the cbx abuse model,
  mDeBERTa, the injection classifier, IndicLID and IndicXlit, once the memory and serving items
  above are approved; Shield adds adapters behind its existing ports and fakes.
- Prompt Guard 2 (Llama 4 Community) and allInOne-MuRIL (AFL-3.0) leave the plan; counsel reviews
  the Indian-law table, the MACD training set and IndicLID-FTR's licence instead.
- 20-60 ms more per message for normalising and translating.
- Mixed English and Indian words can be mis-converted; IndicLID's word-level output limits it.
- A slot that fails its per-language trigger gets a MuRIL fine-tune, by a later amendment.
