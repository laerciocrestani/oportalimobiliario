#!/bin/bash
set -euo pipefail

cd /var/www/html

mkdir -p \
  storage/app/public \
  storage/framework/cache/data \
  storage/framework/sessions \
  storage/framework/views \
  storage/logs \
  bootstrap/cache

chown -R www-data:www-data storage bootstrap/cache || true

if [[ ! -e public/storage ]]; then
  php artisan storage:link --force || true
fi

php artisan optimize --no-interaction
chown -R www-data:www-data storage bootstrap/cache || true

if [[ "${1:-}" == "artisan" ]]; then
  exec php -d opcache.enable_cli=1 "$@"
fi

php-fpm -t
nginx -t

php-fpm --nodaemonize &
php_pid=$!

nginx -g 'daemon off;' &
nginx_pid=$!

stopped=0
shutdown() {
  if [[ "$stopped" -eq 1 ]]; then
    return
  fi
  stopped=1
  kill -QUIT "$php_pid" "$nginx_pid" 2>/dev/null || true
  wait "$php_pid" 2>/dev/null || true
  wait "$nginx_pid" 2>/dev/null || true
}

trap 'shutdown; exit 0' TERM INT QUIT

set +e
wait -n "$php_pid" "$nginx_pid"
status=$?
set -e
shutdown
exit "$status"
