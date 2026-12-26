#!/usr/bin/env bash
# Start API, worker, scheduler and web for local development. Ctrl-C stops them all.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
"$ROOT/scripts/local-services.sh" start
trap 'kill 0' EXIT INT TERM
cd "$ROOT/services"
export PYTHONPATH="$ROOT/services/api:$ROOT/services"
uv run uvicorn app.main:app --port 8100 --reload --reload-dir api --reload-dir automation --no-access-log &
uv run celery -A automation.workers.celery_app worker --loglevel=info &
uv run celery -A automation.workers.celery_app beat --loglevel=warning --schedule "$ROOT/.tools/celerybeat-schedule" &
(cd "$ROOT/apps/web" && pnpm dev) &
wait
