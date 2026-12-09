#!/bin/bash
# Roda na VPS em /home/ubuntu/opim/repo (clone do GitHub).
# Pré-requisitos: /home/ubuntu/opim/.env (modo 600) e Docker no host.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OPIM_HOME="${OPIM_HOME:-/home/ubuntu/opim}"
ENV_FILE="${OPIM_ENV_FILE:-$OPIM_HOME/.env}"
COMPOSE=(docker compose -f "$ROOT/docker-compose.prod.yml" --env-file "$ENV_FILE" -p opim)

cd "$ROOT"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "missing env file: $ENV_FILE" >&2
  exit 1
fi

# O compose lê env_file: .env relativo ao arquivo; aponta para o .env da VPS.
ln -sfn "$ENV_FILE" "$ROOT/.env"

echo "==> build image opim-api:8.4"
bash "$ROOT/scripts/build-opim-prod.sh"

echo "==> compose up"
"${COMPOSE[@]}" up -d --remove-orphans

echo "==> wait api healthy"
for _ in $(seq 1 60); do
  if "${COMPOSE[@]}" exec -T api curl -fsS -o /dev/null http://127.0.0.1/api/health; then
    break
  fi
  sleep 2
done

echo "==> migrate --force"
"${COMPOSE[@]}" exec -T api php artisan migrate --force

echo "==> status"
"${COMPOSE[@]}" ps
ss -tulpn | awk '/:8096/' || true
echo "backend deploy ok"
