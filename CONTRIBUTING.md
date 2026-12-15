# Contributing

Read [AGENTS.md](AGENTS.md) first: it holds the rules. This page is the day-to-day mechanics.

## One-time setup

```bash
git clone https://github.com/SujanixPvtLtd/utinix-v1.git && cd utinix-v1
make setup        # uv sync, pnpm install, pre-commit hooks
make ci           # must pass before your first push
```

## Daily loop

1. Pick an issue in your layer for the current phase. If it has no spec, write one on the issue.
2. `git switch -c feat/CH-32-grounded-citations` (type / feature ID / slug).
3. Contract first if an interface changes: a separate small PR to `contracts/`.
4. Code + tests. `make fmt` then `make ci`.
5. Push and open a PR. The template's checklist is the definition of done.
6. Merge with **squash** once `ci-ok`, `conventional-title` and `pr-size` are green and a code owner
   (not you) approves. Delete the branch.

## Branches and commits

- `main` is protected and always deployable. No direct pushes, no force pushes.
- Branches live at most 2 days. Rebase on `main`; history stays linear.
- PR titles are Conventional Commits with a layer scope; the squash commit uses the PR title.

## Working in parallel

- Each layer is owned by one team (README "Layers and owners"); stay inside your paths.
- Cross-layer calls go through `ports.py` Protocols. Use the fake while the other side is unbuilt.
- Web work runs against the Prism mock (`make mock-api`) until the real endpoint lands.
- Changing a port or contract needs approval from both owning teams.

## Where code runs

Development on your machine and Spark B staging only. **Spark A is production**: no ad-hoc
containers, experiments or CI there. Model servers are deployed only by Cortex + Forge.
