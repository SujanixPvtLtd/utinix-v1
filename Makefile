# One entry point for humans, agents and CI. The self-hosted runner runs exactly these targets,
# so a CI outage never means merging unchecked code: `make ci` passes locally first.

SHELL := /usr/bin/env bash
.SHELLFLAGS := -euo pipefail -c
.DEFAULT_GOAL := help

BACKEND := backend
WEB     := web
UV      := uv --directory $(BACKEND)
PNPM    := pnpm --dir $(WEB)

.PHONY: help
help: ## List targets
	@awk 'BEGIN {FS = ":.*##"} /^[a-zA-Z_-]+:.*##/ {printf "  \033[36m%-18s\033[0m %s\n", $$1, $$2}' $(MAKEFILE_LIST)

# ------------------------------------------------------------------ setup
.PHONY: setup
setup: ## Install backend venv, web deps and git hooks
	$(UV) sync --locked
	$(PNPM) install --frozen-lockfile
	uvx pre-commit install --hook-type pre-commit --hook-type commit-msg

# ------------------------------------------------------------------ the PR pipeline
.PHONY: ci
ci: lint typecheck walls test forge-check web-ci ## Full PR pipeline (what the runner enforces)

.PHONY: lint
lint: ## ruff lint + format check
	$(UV) run ruff check .
	$(UV) run ruff format --check .

.PHONY: typecheck
typecheck: ## pyright strict
	$(UV) run pyright

.PHONY: walls
walls: ## import-linter module walls
	$(UV) run lint-imports

.PHONY: test
test: ## Unit + contract tests (no network, no database)
	$(UV) run pytest -m "not integration and not leak"

.PHONY: test-integration
test-integration: ## Integration tests on Testcontainers (needs Docker)
	$(UV) run pytest -m integration

.PHONY: leak
leak: ## Cross-group permission leak suite (gate: zero leaks)
	$(UV) run pytest -m leak

.PHONY: web-ci
web-ci: ## Web typecheck, lint and build
	$(PNPM) typecheck
	$(PNPM) lint
	$(PNPM) build

# ------------------------------------------------------------------ forge (model servers)
CATALOGUE := deploy/cortex/catalogue.yaml

.PHONY: forge-check
forge-check: ## Validate the model catalogue and the single-Spark memory budget
	$(UV) run python -m utinix.cortex.budget ../$(CATALOGUE)

.PHONY: forge-render
forge-render: ## Render Forge k3s manifests from the catalogue to stdout
	@$(UV) run python -m utinix.cortex.manifests ../$(CATALOGUE)

.PHONY: forge-smoke
forge-smoke: ## Smoke + latency check against running model servers (see deploy/cortex/README.md)
	$(UV) run python -m utinix.cortex.bench ../$(CATALOGUE)

# ------------------------------------------------------------------ fixes and dev
.PHONY: fmt
fmt: ## Auto-format and auto-fix
	$(UV) run ruff check --fix .
	$(UV) run ruff format .

.PHONY: dev-api
dev-api: ## Run the API on :8000 with reload
	$(UV) run uvicorn utinix.api.app:create_app --factory --reload --port 8000

.PHONY: mock-api
mock-api: ## Prism mock of the chat contract on :4010 for web work before endpoints land
	npx --yes @stoplight/prism-cli mock contracts/openapi/chat.yaml --port 4010

# ------------------------------------------------------------------ added by owners as layers land
# contracts   (Weave)        regenerate TS client and Pydantic models; fail on drift
# eval        (Shield+Proof) Proof gate on recorded responses
# bundle      (Bedrock)      multi-arch images, SBOM, cosign signatures, OCI bundle
