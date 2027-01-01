#!/usr/bin/env bash
# Checks that secrets have not leaked into committed compose YAML files,
# that .env.example variables are present in .env (when .env exists),
# and that no real secret *.txt files are tracked by git.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
EXIT=0

# ── 1. Credential pattern scan in committed YAML ──────────────────────────────
echo "==> Scanning compose YAML for leaked credentials..."

COMPOSE_FILES=(
  "$REPO_ROOT/compose.yml"
  "$REPO_ROOT/compose.override.yml"
  "$REPO_ROOT/compose.prod.yml"
)

# Patterns that suggest a literal secret value (not a variable reference).
# Matches lines like: PASSWORD: somevalue or API_KEY: somevalue
# Excludes:
#   - variable expansions  ${...}
#   - file-ref suffixes    *_FILE: /run/secrets/...
#   - safe placeholder strings
PATTERN='^\s*[A-Z_]*(PASSWORD|API_KEY|TOKEN|SECRET)(?<!_FILE)\s*:\s*[^$#{/]'

for f in "${COMPOSE_FILES[@]}"; do
  if [[ ! -f "$f" ]]; then
    echo "  SKIP  $f (not found)"
    continue
  fi
  HITS=$(grep -nP "$PATTERN" "$f" | grep -vE '^\s*#' | grep -vE 'changeme|example|placeholder|external' || true)
  if [[ -n "$HITS" ]]; then
    echo "  FAIL  $f contains possible literal secrets:"
    echo "$HITS" | sed 's/^/        /'
    EXIT=1
  else
    echo "  OK    $f"
  fi
done

# ── 2. Real secret files must not be tracked by git ─────────────────────────
echo ""
echo "==> Checking git does not track secrets/*.txt..."

cd "$REPO_ROOT"
TRACKED=$(git ls-files secrets/'*.txt' 2>/dev/null || true)
if [[ -n "$TRACKED" ]]; then
  echo "  FAIL  The following secret files are tracked by git:"
  echo "$TRACKED" | sed 's/^/        /'
  EXIT=1
else
  echo "  OK    No *.txt files tracked in secrets/"
fi

# ── 3. .env parity check ──────────────────────────────────────────────────────
echo ""
echo "==> Checking .env parity with .env.example..."

ENV_EXAMPLE="$REPO_ROOT/.env.example"
ENV_FILE="$REPO_ROOT/.env"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "  SKIP  .env not present (expected in dev; ignored in CI)"
else
  MISSING=()
  while IFS= read -r line; do
    # Extract VAR=... lines; skip comments and blanks
    [[ "$line" =~ ^[[:space:]]*# ]] && continue
    [[ -z "${line//[[:space:]]/}" ]] && continue
    VAR="${line%%=*}"
    VAR="${VAR//[[:space:]]/}"
    [[ -z "$VAR" ]] && continue
    if ! grep -qE "^[[:space:]]*${VAR}[[:space:]]*=" "$ENV_FILE"; then
      MISSING+=("$VAR")
    fi
  done < "$ENV_EXAMPLE"

  if [[ ${#MISSING[@]} -gt 0 ]]; then
    echo "  FAIL  Variables in .env.example missing from .env:"
    printf  '        %s\n' "${MISSING[@]}"
    EXIT=1
  else
    echo "  OK    .env defines all variables from .env.example"
  fi
fi

# ── Result ────────────────────────────────────────────────────────────────────
echo ""
if [[ $EXIT -eq 0 ]]; then
  echo "audit PASSED"
else
  echo "audit FAILED — fix the issues above before committing"
fi
exit $EXIT
