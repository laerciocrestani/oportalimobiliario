#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
# A bridge do Docker nesta VPS nao resolve DNS externo. O build precisa
# da rede do host so para apt/composer. O container em execucao fica na rede opim.
docker buildx build --allow network.host --network=host -f docker/prod/Dockerfile -t opim-api:8.4 .
