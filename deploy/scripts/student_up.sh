#!/usr/bin/env bash
set -euo pipefail

ENV_FILE="${1:-deploy/.env.prod}"
COMPOSE_FILE="deploy/docker-compose.student.yml"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "[student-up] env file not found: $ENV_FILE" >&2
  exit 1
fi

if ! command -v docker >/dev/null 2>&1; then
  echo "[student-up] docker is required" >&2
  exit 1
fi

if command -v python3 >/dev/null 2>&1; then
  echo "[student-up] validating env (student mode)"
  python3 backend/scripts/validate_prod_env.py --mode student --env-file "$ENV_FILE"
elif command -v python >/dev/null 2>&1; then
  echo "[student-up] validating env (student mode)"
  python backend/scripts/validate_prod_env.py --mode student --env-file "$ENV_FILE"
else
  echo "[student-up] python not found, skipping env validator"
fi

echo "[student-up] starting stack"
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" up -d --build

echo "[student-up] services"
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" ps

echo "[student-up] done"
