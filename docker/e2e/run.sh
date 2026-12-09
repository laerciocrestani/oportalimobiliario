#!/usr/bin/env bash
# Mesmo fluxo do job Playwright de .github/workflows/quality.yml, dentro do container.
# O código vem de /src (somente leitura) e é copiado para /work (volume nomeado, com
# node_modules e vendor do Linux). Nada é escrito no repositório do host.
set -euo pipefail

echo "e2e: sincronizando /src -> /work"
rsync -a --delete \
  --exclude='.git' \
  --exclude='node_modules' \
  --exclude='/backend/vendor' \
  --exclude='/backend/.env' \
  --exclude='/backend/bootstrap/cache/*.php' \
  --exclude='/backend/storage/logs/*' \
  --exclude='/backend/database/e2e.sqlite*' \
  --exclude='/e2e/test-results' \
  --exclude='/e2e/playwright-report' \
  --exclude='/graphify-out' \
  /src/ /work/

echo "e2e: dependências do backend (composer)"
(cd /work/backend && composer install --no-interaction --prefer-dist --no-progress)

for dir in frontend sites e2e; do
  echo "e2e: dependências de $dir (pnpm)"
  (cd "/work/$dir" && pnpm install --frozen-lockfile)
done

echo "e2e: php $(php -r 'echo PHP_VERSION;'), node $(node -v), pnpm $(pnpm -v)"

set +e
(cd /work/e2e && pnpm test "$@")
status=$?
set -e

if [[ -d /out ]]; then
  rm -rf /out/* 2>/dev/null || true
  if [[ -d /work/e2e/test-results ]]; then cp -a /work/e2e/test-results/. /out/ 2>/dev/null || true; fi
  if [[ -d /work/e2e/playwright-report ]]; then cp -a /work/e2e/playwright-report /out/ 2>/dev/null || true; fi
fi

exit "$status"
