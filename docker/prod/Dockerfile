FROM php:8.4-fpm-bookworm

ENV TZ=UTC \
    DEBIAN_FRONTEND=noninteractive

COPY docker/prod/entrypoint.sh /usr/local/bin/opim-entrypoint
COPY docker/prod/nginx.conf /etc/nginx/conf.d/app.conf
COPY docker/prod/zzz-listen.conf /usr/local/etc/php-fpm.d/zzz-listen.conf
COPY docker/prod/php.ini /usr/local/etc/php/conf.d/opim.ini

RUN set -eux; \
    printf '#!/bin/sh\nexit 101\n' > /usr/sbin/policy-rc.d; \
    chmod +x /usr/sbin/policy-rc.d; \
    apt-get update; \
    apt-get install -y --no-install-recommends \
        nginx \
        git \
        unzip \
        curl \
        libpq-dev \
        libzip-dev \
        libicu-dev \
        libonig-dev \
        libxml2-dev \
        libcurl4-openssl-dev \
        libfreetype6-dev \
        libjpeg62-turbo-dev \
        libpng-dev \
        libwebp-dev \
        tzdata \
    ; \
    docker-php-ext-configure gd --with-freetype --with-jpeg --with-webp; \
    docker-php-ext-install -j"$(nproc)" \
        pdo_pgsql \
        pgsql \
        intl \
        zip \
        bcmath \
        mbstring \
        curl \
        xml \
        dom \
        gd \
        opcache \
    ; \
    cp "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini"; \
    chmod 755 /usr/local/bin/opim-entrypoint; \
    rm -f /etc/nginx/sites-enabled/default; \
    ln -sf /dev/stdout /var/log/nginx/access.log; \
    ln -sf /dev/stderr /var/log/nginx/error.log

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /var/www/html

COPY backend/composer.json backend/composer.lock ./
RUN composer install \
    --no-dev \
    --no-interaction \
    --no-scripts \
    --prefer-dist \
    --optimize-autoloader

COPY backend/ ./
RUN set -eux; \
    mkdir -p \
      storage/app/public \
      storage/framework/cache/data \
      storage/framework/sessions \
      storage/framework/views \
      storage/logs \
      bootstrap/cache \
    ; \
    chown -R www-data:www-data storage bootstrap/cache; \
    php artisan package:discover --ansi || true; \
    # Mantém libs de runtime (libpq5 etc.); só remove toolchains de build.
    apt-mark manual \
      nginx curl tzdata \
      libpq5 libzip4 libicu72 libonig5 libxml2 libcurl4 \
      libfreetype6 libjpeg62-turbo libpng16-16 libwebp7 \
      || true; \
    apt-get purge -y --auto-remove \
        git \
        unzip \
        libpq-dev \
        libzip-dev \
        libicu-dev \
        libonig-dev \
        libxml2-dev \
        libcurl4-openssl-dev \
        libfreetype6-dev \
        libjpeg62-turbo-dev \
        libpng-dev \
        libwebp-dev \
    ; \
    rm -rf /var/lib/apt/lists/*; \
    rm -f /usr/sbin/policy-rc.d; \
    php -m | grep -qi '^pdo_pgsql$'

EXPOSE 80
STOPSIGNAL SIGQUIT
ENTRYPOINT ["/usr/local/bin/opim-entrypoint"]
