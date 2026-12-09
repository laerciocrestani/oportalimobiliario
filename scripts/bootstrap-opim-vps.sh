#!/bin/bash
# Bootstrap one-shot na VPS (ubuntu@oracle). Não grava segredos no repo.
# Uso:
#   ssh oracle 'bash -s' < scripts/bootstrap-opim-vps.sh
set -euo pipefail

OPIM_HOME=/home/ubuntu/opim
REPO="$OPIM_HOME/repo"
REPO_SSH="${OPIM_REPO_SSH:-git@github.com:laerciocrestani/oportalimobiliario.git}"

mkdir -p "$OPIM_HOME"
chmod 755 "$OPIM_HOME"

if [[ ! -f "$OPIM_HOME/.env" ]]; then
  if [[ -f "$REPO/.env.production.example" ]]; then
    cp "$REPO/.env.production.example" "$OPIM_HOME/.env"
  elif [[ -f /home/ubuntu/opim/src/.env.production.example ]]; then
    cp /home/ubuntu/opim/src/.env.production.example "$OPIM_HOME/.env"
  else
    echo "Crie $OPIM_HOME/.env antes (a partir de .env.production.example)." >&2
    exit 1
  fi
  chmod 600 "$OPIM_HOME/.env"
  echo "Edite $OPIM_HOME/.env (APP_KEY, POSTGRES_PASSWORD, DB_PASSWORD, integrações)." >&2
fi

if [[ ! -d "$REPO/.git" ]]; then
  # Preferir deploy key em ~/.ssh/opim_deploy (só leitura no GitHub).
  if [[ -f /home/ubuntu/.ssh/opim_deploy ]]; then
    export GIT_SSH_COMMAND='ssh -i /home/ubuntu/.ssh/opim_deploy -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new'
  fi
  git clone --branch main --single-branch "$REPO_SSH" "$REPO"
fi

ln -sfn "$REPO/docker-compose.prod.yml" "$OPIM_HOME/docker-compose.yml"
ln -sfn "$REPO/scripts" "$OPIM_HOME/scripts"

echo "Bootstrap ok. Próximo: preencher .env e rodar OPIM_HOME=$OPIM_HOME bash $REPO/scripts/deploy-backend.sh"
