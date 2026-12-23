# ADR 0026 — Structured answers: Converse mockup is the target block set

Status: Accepted
Date: 2026-12-23
Decider: Madhan (project lead, 2026-12-23) — accepting the full Converse mockup
block set as the target for Weave
Owner: Weave (Madhan); Converse chat: Ajith
Issue: [#488](https://github.com/SujanixPvtLtd/utinix-v1/issues/488)
Invariants touched: **I-4** (verify every quote before text reaches the wire),
**I-6** (mask PII at every text field), **MR-37** (never render model-supplied HTML).

## Context

The chat mockup ("Compare leave types" on the demo at
`https://utinix-chat.d1zlpgcwo4q6sg.amplifyapp.com/#/chat/e2`) renders answers
as paragraph + heading + 5-column **table** with inline bold, a **callout** and
up to three **follow-up chips**, plus a step-trace disclosure. The real
backend on `main` (`16b7c20`) sends one plain-text string via `text.delta`.
The SPA already understands `block` events — `BlockRenderer` dispatches 29
block types, `TableBlock` even has a CSV download — so the gap is server-side
and in contracts.

Three questions block the implementation PR:

1. **Which blocks count as P0?** `contracts/blocks/catalogue.md` lists
   11 (paragraph, list, heading, table, code, callout, source-chips, notice,
   status-line, action, followups). `contracts/blocks/README.md` lists only
   5 (paragraph, list, source chips, notice, status line). Every schema in
   the directory matches catalogue.md, not README.md.
2. **Does the model get to use inline emphasis?** `paragraph.schema.json`
   today treats the paragraph text as opaque — no trusted markdown. The
   mockup renders `**bold**` and inline `` `code` ``.
3. **How do we roll this out safely?** Changing `answer: string` to
   `blocks: array` in the grounded-answer JSON schema is a cross-layer
   change. The FSM, Shield output rails, Proof golden set and the SPA all
   move at once unless there is a flag.

Separate hygiene item: **ADR 0025 is used twice on `main`** —
`0025-connector-token-storage.md` and `0025-share-chat-via-hashed-token.md`,
both Proposed. A lead should pick one to renumber; this ADR skips to 0026.

## Decision

### 1. Block set is the whole Converse mockup

The Converse SPA's `BlockRenderer.tsx` already dispatches **30 block types** by
reading `block.type`. The target state is: **every block the SPA renders has a
schema on disk, and Weave can emit it when the per-layer data flow for that
block exists**. Blocks ship in three tiers; tier order is for staging only —
all three are accepted contracts.

**Tier 1 — on disk today, used by the grounded-answer lane.** No schema work,
just emitter wiring in follow-up PRs.

| Block | Schema | Used by |
|---|---|---|
| `paragraph` | `paragraph.schema.json` | Every grounded answer body line |
| `list` | `list.schema.json` | Bullet / numbered enumerations |
| `heading` | `heading.schema.json` | Section marker within one answer |
| `table` | `table.schema.json` | Row / column data with Copy and CSV |
| `code` | `code.schema.json` | Verbatim snippet, monospace, no highlight at P0 |
| `callout` | `callout.schema.json` | A boxed one-line fact (not a notice) |
| `source-chips` | `source-chips.schema.json` | Citation strip under an answer |
| `notice` | `notice.schema.json` | Shield's `guard` / `info` / `error` (FSM emits this today) |
| `status-line` | `status-line.schema.json` | "Answered · 2 quotes" |
| `action` | `action.schema.json` | I-8 approval prompts; grey-box in P0, wired when #229 lands |
| `followups` | `followups.schema.json` | Up to 3 chips at the end of an answer |

**Tier 2 — structured answer blocks that already have SPA renderers and
sample data in `refConversations.ts`, waiting on schemas.** These come next
because every one of them is reachable from the existing grounded-retrieval
path — the data is in Vault/Lens today, the shape is what's missing.

| Block | SPA renderer | Expected shape |
|---|---|---|
| `kv` | `KvBlock.tsx` | Key-value pairs for bid/compare and consumer-number scenarios |
| `compare` | `BlockRenderer:72` → compare table | Side-by-side column view (two or more offers, policies, tariffs) |
| `quote` | quote-block path | A verified pull-quote with cite |
| `details` | disclosure block | `<summary>` + collapsed content, used for "Steps I took" |
| `timeline` | timeline block | Ordered milestones, used for incident rails and project plans |
| `flow` | flow block | Light sequential step list (not a free diagram) |
| `diff` | diff block | Before/after text view |
| `trans` | `TransBlock.tsx` | Translation pair (source + target) |
| `email` | email-draft block | Pre-filled subject/body, Approve-to-send |
| `math` | math block | KaTeX-rendered expression, verified against source |
| `file` | file block | A link into Vault — filename, size, open/download |
| `art` | `ArtBlock.tsx` | SVG/vector mark the model never writes directly |
| `photo` | photo block | Image reference (Vault blob), caption, cite |
| `draft` | draft block | A rewriteable text draft the user can edit |

**Tier 3 — orchestration-shaped blocks tied to layers that don't yet exist in
P0.** These are accepted as targets, but their schemas land alongside the
layers they depend on, not before.

| Block | Depends on | Phase |
|---|---|---|
| `chart` | Pulse metrics reader or a Lens aggregation path | P1 — needs #488 step 6 |
| `kpis` | Same aggregation path as `chart` | P1 |
| `agentplan` | Agent orchestration lane (Weave Research mode) | P2 |
| `run` | Tool-run streaming path | P2 |
| `ask` | Interactive clarify loop in Converse | P2 |
| `check` | `check.schema.json` form path (ActionRequest companion) | P1, behind #229 |

**Rejected earlier, now reversed.** The prior version of this ADR rejected
"add every mockup block at P0" on the grounds that the data flows don't exist
yet. The lead ruling is that the contracts matter more than the delivery
date: writing the schema first lets Shield, Proof and the SPA stay in step
and keeps us honest about which lanes still have no data source. The schemas
in Tier 3 are allowed to describe shapes that no backend lane fills today.

`README.md`'s outdated one-liner is fixed in this PR. The existing 11 schemas
are not changed. New schemas for Tier 2 land in a follow-up PR
(`feat/contracts-488-tier2-schemas`); Tier 3 lands with its driving layer.

### 2. Inline emphasis in text fields: only `**bold**` and `` `code` ``

- `paragraph.text`, `list.items[].text`, `table.cells[].text`,
  `callout.text`, `heading.text` and `followups.items[].text` may contain
  `**…**` (bold) and `` `…` `` (inline code).
- No other markdown: no headings inside paragraphs (`#`), no links
  (`[]()`), no images, no raw HTML, no `<script>`, no `>` blockquotes, no
  horizontal rules.
- Parsed in the SPA by a hand-written parser (`web/chat/src/lib/inlineMarks.ts`,
  new in step 5 of #488), not by a markdown library. The parser emits a
  React tree of `<strong>` and `<code>` nodes only. **No code path renders
  HTML from the model** (MR-37 invariant).
- JSON schema change (step 2 of #488) adds a `pattern`-free `string` for
  these fields but updates the schema's `description` to document the
  grammar. Characters `*` and `` ` `` are allowed; the parser handles
  escapes (`\*`, `` \` ``).

### 3. Capability flag: `VITE_RICH_ANSWERS`

- Add `richAnswers = import.meta.env.VITE_RICH_ANSWERS === "1"` to
  `web/chat/src/config.ts`.
- When **off** (the default, until we roll forward): the SPA renders
  `text.delta` as today and ignores every `block` event whose
  `block_type` is not `notice`. `notice` keeps working for Shield's
  helpline (`#419` fix in `#478`) so distress replies are unaffected.
- When **on**: the SPA renders `block` events through `BlockRenderer`
  and treats `text.delta` as the one-release fallback (step 2 of #488).
- The flag is set alongside `VITE_REAL_CHAT` in the environment file; no
  code path reads it unless it is explicitly `"1"`.
- Flag is removed in the release after Proof goldens pass on the
  structured path (owner: me, deadline: one release after merge of the
  FSM change).

### 4. I-4 and I-6 move per-field, not per-string

- `QuoteVerifier` scans **every text field in every block**: paragraph
  text, heading text, list items, table cells, callout text and the
  followups chips. A `[N]` reference in any of them must point to a
  verified quote. A block that makes an uncited claim refuses the whole
  answer with `invalid_citation`, same as today.
- `Shield.check_response` and `Shield.mask_answer` run per-field. The
  existing joined-string pre-check is dropped. Shield's masked text
  replaces the field's text in the block before it leaves the FSM
  (keeps the `GateVerdict.text` path from `#478`).
- Nothing new on the wire **before** verify: blocks are buffered after
  parse, verified together, then emitted as `block` events, in order.

### 5. SSE event order inside one answer

After `message.started` and before `message.completed`, the FSM emits:

1. Any `thinking.delta` (if `showThinking`), as today.
2. `research.step` events as the FSM transitions (step 3 of #488):
   `"Searched HR rules and circulars"`, `"Checked latest version"`,
   `"Verified 2 quotes"`.
3. One `text.delta` of the concatenated text (the one-release fallback).
4. `block` events in reading order (paragraphs, then a table, then a
   callout, etc.).
5. `citation` events as today, one per verified quote.
6. `source-chips` block.
7. `followups` block, if any.
8. `message.completed`.

`text.delta` is removed in the release after.

## Consequences

- **Grounded-answer JSON schema (`backend/src/utinix/api/wiring.py`,
  `_answer_schema`)** grows from `answer: string` to `blocks: array` plus
  `followups: array[≤3]`. Each block is a discriminated union keyed on
  `type`. xgrammar still constrains the model.
- **Weave FSM (`weave/internal/fsm.py`)** buffers blocks and verifies them
  before any `text.delta` or `block` reaches the wire (I-4 unchanged).
- **Shield** gains a per-field hook; no new rails.
- **Proof** golden set gains EX-01 as a structured-answer regression
  (requires #133 harness).
- **Converse SPA** adds the inline-mark parser, `[N]` inside table cells
  and list items, and the block-event ordering. `VITE_RICH_ANSWERS` gates
  the new render path.
- **Docs/README hygiene** fixed in this PR: `contracts/blocks/README.md`
  P0 line matches `catalogue.md`.

## Alternatives rejected

- **Trust Markdown from the model.** Opens an HTML/XSS path even through
  a Markdown library; needs sanitisation that is not in the small-model
  budget. MR-37 is a hard rule.
- **Keep `text.delta` forever and parse Markdown in the SPA.** Breaks I-4:
  the verifier runs on a flat string, so a table cell's number could be
  uncited.
- **Big-bang swap without a flag.** Breaks the demo while Proof goldens
  shift. The flag costs one `if` on the client side.
- ~~**Add every mockup block (chart, kpis, agentplan, …) at P0.**~~ Rejected
  in the first draft on the grounds that the data flows do not exist in P0.
  **Reversed** on 2026-12-23 by the lead: accept the whole Converse mockup as
  the target contract, write schemas now, emit them as each layer catches up.
  Writing the schema up front is what keeps Shield, Proof and the SPA in step
  across phases.

## What this PR does, and what it does not

- **This PR:** adds this ADR as Accepted with the full Converse mockup set
  as the Weave target; fixes the stale P0 line in `contracts/blocks/README.md`
  to match `catalogue.md`.
- **This PR does not:** touch `_answer_schema`, the FSM, Shield, Proof
  goldens or the SPA. It also does not add the Tier 2 or Tier 3 schemas —
  those come in `feat/contracts-488-tier2-schemas` and later. Acceptance of
  this ADR is what unblocks each of those PRs in turn.

Owners of the follow-up PRs (one per work slice, each ≤ 400 lines):

| Step | Branch (proposed) | Area |
|---|---|---|
| 2a: Tier 2 schemas on disk | `feat/contracts-488-tier2-schemas` | contracts |
| 2b: grounded schema → blocks + followups | `feat/weave-488-blocks-schema` | weave, contracts |
| 3: `research.step` and `tool.started/finished` emitters | `feat/weave-488-research-steps` | weave |
| 4: general lane adopts blocks | `feat/weave-488-general-blocks` | weave |
| 5: SPA inline-mark parser and block order | `feat/chat-488-inline-marks` | converse-chat (started in #495) |
| 6a: `chart` and `kpis` schemas + aggregation path | `feat/weave-488-chart-schema` | weave, lens |
| 6b: `check` schema wired to ActionRequest | `feat/weave-488-check-schema` | weave (behind #229) |
| 6c: `run` streaming path | `feat/weave-488-run-schema` | weave (depends on tool.started emitters) |
| 6d: `ask` interactive clarify loop | `feat/converse-488-ask-schema` | converse-chat, weave |
| 6e: `agentplan` for Research mode | `feat/weave-488-agentplan` | weave (Phase 2) |
