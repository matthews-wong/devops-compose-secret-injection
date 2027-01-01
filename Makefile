.PHONY: up down build audit lint help

COMPOSE      := docker compose
COMPOSE_PROD := docker compose -f compose.yml -f compose.prod.yml

help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | \
	  awk 'BEGIN{FS=":.*?## "}{printf "  %-12s %s\n",$$1,$$2}'

## ── Local dev ──────────────────────────────────────────────────────────────

up: ## Start services locally (uses compose.override.yml automatically)
	$(COMPOSE) up --build -d

down: ## Stop and remove containers
	$(COMPOSE) down -v

build: ## Build images without starting
	$(COMPOSE) build

## ── Validation ─────────────────────────────────────────────────────────────

audit: ## Run secret-leak and env-parity checks
	@bash scripts/audit.sh

lint: ## Validate compose syntax for all overlays
	@echo "==> Linting base + override..."
	$(COMPOSE) config --quiet
	@echo "  OK  compose.yml + compose.override.yml"
	@echo "==> Linting base + prod..."
	$(COMPOSE_PROD) config --quiet
	@echo "  OK  compose.yml + compose.prod.yml"

validate: audit lint ## Run all validation checks
