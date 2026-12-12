#!/bin/sh
set -e
cd /var/www/html
mkdir -p var config/jwt
if [ ! -f config/jwt/private.pem ]; then
  php bin/console lexik:jwt:generate-keypair --skip-if-exists
fi
php bin/console cache:warmup
chown -R www-data:www-data var
exec apache2-foreground
