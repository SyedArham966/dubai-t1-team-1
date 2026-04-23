#!/usr/bin/env bash
set -euo pipefail

ENV_FILE="${1:-deploy/.env.prod}"
COMPOSE_FILE="deploy/docker-compose.prod.yml"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "[prod-up] env file not found: $ENV_FILE" >&2
  exit 1
fi

if ! command -v docker >/dev/null 2>&1; then
  echo "[prod-up] docker is required" >&2
  exit 1
fi

if command -v python3 >/dev/null 2>&1; then
  echo "[prod-up] validating production env"
  python3 backend/scripts/validate_prod_env.py --env-file "$ENV_FILE"
elif command -v python >/dev/null 2>&1; then
  echo "[prod-up] validating production env"
  python backend/scripts/validate_prod_env.py --env-file "$ENV_FILE"
else
  echo "[prod-up] python not found, skipping env validator"
fi

echo "[prod-up] starting stack"
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" up -d --build

echo "[prod-up] services"
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" ps

echo "[prod-up] done"
