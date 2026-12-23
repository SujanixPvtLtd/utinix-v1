# ADR 0026 — Structured answers: P0 block set, inline marks, capability flag

Status: Proposed
Date: 2026-12-23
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

### 1. P0 block set is the schemas on disk

| Block | Schema | Used by |
|---|---|---|
| `paragraph` | `paragraph.schema.json` | Every grounded answer body line |
| `list` | `list.schema.json` | Bullet / numbered enumerations |
| `heading` | `heading.schema.json` | Section marker within one answer |
| `table` | `table.schema.json` | Row / column data with a Copy and a CSV button |
| `code` | `code.schema.json` | Verbatim snippet, monospace, no highlight at P0 |
| `callout` | `callout.schema.json` | A boxed one-line fact (not a notice) |
| `source-chips` | `source-chips.schema.json` | The citation strip under an answer |
| `notice` | `notice.schema.json` | Shield's `guard` / `info` / `error`; the FSM already emits this |
| `status-line` | `status-line.schema.json` | One terse state line: "Answered · 2 quotes" |
| `action` | `action.schema.json` | I-8 approval prompts (grey-box in P0, wire in Phase 3) |
| `followups` | `followups.schema.json` | Up to 3 chips at the end of an answer |

`README.md`'s outdated one-liner is fixed in this PR. Nothing in the schemas
themselves changes.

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
- **Add every mockup block (chart, kpis, agentplan, …) at P0.** Those
  blocks need per-layer data flows that do not exist today; Plan 03
  places them in P1–P3. Keep them unschemad for now.

## What this PR does, and what it does not

- **This PR, as hygiene:** adds this ADR as Proposed; fixes the stale
  P0 line in `contracts/blocks/README.md` to match `catalogue.md`.
- **This PR does not:** touch `_answer_schema`, the FSM, Shield,
  Proof goldens or the SPA. Those are step 2 onwards of #488 and start
  after the lead ruling on this ADR.

Owners of the follow-up PRs (one per Weave work slice, each ≤ 400 lines):

| Step | Branch (proposed) | Area |
|---|---|---|
| 2: grounded schema → blocks + followups | `feat/weave-488-blocks-schema` | weave, contracts |
| 3: research steps in the grounded lane | `feat/weave-488-research-steps` | weave |
| 4: general lane adopts blocks | `feat/weave-488-general-blocks` | weave |
| 5: SPA inline-mark parser and block order | `feat/chat-488-inline-marks` | converse-chat |
