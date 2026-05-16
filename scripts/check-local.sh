#!/usr/bin/env sh
set -eu

step() {
  printf '\n==> %s\n' "$1"
}

require_cmd() {
  if ! command -v "$1" >/dev/null 2>&1; then
    printf 'Missing required command: %s\n' "$1" >&2
    exit 127
  fi
}

ROOT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$ROOT_DIR"

require_cmd docker
require_cmd npm
require_cmd python

step 'Compose config'
docker compose -f infra/docker/compose.local.yml config >/dev/null
printf '%s\n' 'PASS compose config'

step 'Backend regression tests'
if [ -x apps/api/.venv/Scripts/python.exe ] && apps/api/.venv/Scripts/python.exe -m pytest --version >/dev/null 2>&1; then
  (cd apps/api && .venv/Scripts/python.exe -m pytest core/tests)
elif [ -x apps/api/.venv/bin/python ] && apps/api/.venv/bin/python -m pytest --version >/dev/null 2>&1; then
  (cd apps/api && .venv/bin/python -m pytest core/tests)
elif command -v uv >/dev/null 2>&1; then
  (cd apps/api && uv run --extra dev pytest core/tests)
else
  (cd apps/api && python -m pytest core/tests)
fi
printf '%s\n' 'PASS backend regression tests'

step 'Frontend install and tests'
(cd apps/web && npm install && npm run test && npm run test:phase12 && npm run build)
printf '%s\n' 'PASS frontend install/tests/build'

printf '\n%s\n' 'Local check complete: PASS'
