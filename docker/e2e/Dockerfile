# Imagem do E2E: Playwright oficial (mesma versão do e2e/package.json) + PHP 8.4 + composer + pnpm.
# Sem portas publicadas. Uso: docker compose --profile e2e run --rm e2e
FROM mcr.microsoft.com/playwright:v1.65.1-noble

ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update \
    && apt-get install -y --no-install-recommends software-properties-common ca-certificates curl unzip git rsync \
    && add-apt-repository -y ppa:ondrej/php \
    && apt-get update \
    && apt-get install -y --no-install-recommends \
        php8.4-cli php8.4-sqlite3 php8.4-mbstring php8.4-xml php8.4-curl \
        php8.4-zip php8.4-bcmath php8.4-intl php8.4-gd \
    && apt-get purge -y software-properties-common \
    && apt-get autoremove -y \
    && rm -rf /var/lib/apt/lists/*

# Node 22, como no CI (a imagem do Playwright vem com um Node mais novo).
RUN curl -fsSL https://deb.nodesource.com/setup_22.x | bash - \
    && apt-get install -y --no-install-recommends --allow-downgrades "nodejs=22.*" \
    && rm -rf /var/lib/apt/lists/*

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

# Mesma versão do pnpm do CI (packageManager nos package.json). A imagem do Playwright não traz corepack.
RUN npm install -g pnpm@9.15.4

COPY docker/e2e/run.sh /usr/local/bin/e2e-run
RUN chmod +x /usr/local/bin/e2e-run

WORKDIR /work
ENTRYPOINT ["e2e-run"]
