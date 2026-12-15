<!-- Title: Conventional Commit with a layer scope, e.g. `feat(weave): quote verifier (CH-32)` -->

## What and why

Closes #<!-- issue -->. Feature ID(s): <!-- e.g. CH-32, AD-KN-01 --> · Phase: <!-- P0 -->

<!-- Two or three sentences. Link the spec on the issue. -->

## How it was verified

<!-- Tests added, commands run, screenshots for UI. "make ci passes" alone is not enough. -->

## Definition of done

- [ ] Acceptance criteria from the catalogue pass as automated tests
- [ ] Contracts updated first and clients regenerated (or: no contract change)
- [ ] Linked DNR items have regression tests (or: none linked)
- [ ] No invariant regresses (I-1 … I-11); Proof gate passes if the answer path changed
- [ ] axe: zero serious violations on touched routes; keyboard path works (or: no UI)
- [ ] Logs, traces and metrics carry no content (NO_CONTENT)
- [ ] Runbook / ADR updated if this is operable or a decision
- [ ] Behind a capability flag if incomplete; flag has an owner and expiry
- [ ] ≤ 400 changed lines excluding generated files (or `size/large-ok` from a lead)

## AI assistance

- [ ] No AI assistance
- [ ] AI-assisted: written from a spec in a sandboxed session; a fresh-context review was run; I have read every line
