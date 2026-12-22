#!/usr/bin/env bash
# ============================================================================
# BarberBook — One-Command Ubuntu Linux / AWS EC2 LAMP Setup Script
# Installs Apache2, MySQL 8, and PHP 8, configures .env, imports DB schema &
# sample shops, seeds owner bcrypt hashes, and enables the Apache site.
#
# Usage on Ubuntu 22.04 / 24.04 (Local VM or AWS EC2):
#   sudo bash deploy/setup-ec2.sh
# ============================================================================

set -euo pipefail

if [[ "${EUID}" -ne 0 ]]; then
  echo "Please run with sudo: sudo bash deploy/setup-ec2.sh"
  exit 1
fi

APP_DIR="/var/www/barberbook"
SOURCE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DB_NAME="barberbook"
DB_USER="barberbook_user"

echo "[1/7] Installing Apache2, MySQL 8, and PHP 8..."
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y apache2 mysql-server php php-mysql php-mbstring php-curl libapache2-mod-php openssl rsync

echo "[2/7] Starting MySQL and Apache2 services..."
systemctl enable --now mysql
systemctl enable --now apache2

echo "[3/7] Copying BarberBook files to ${APP_DIR}..."
mkdir -p "${APP_DIR}"
rsync -a --delete \
  --exclude '.git' \
  --exclude '.env' \
  --exclude 'node_modules' \
  --exclude 'dist' \
  "${SOURCE_DIR}/" "${APP_DIR}/"

echo "[4/7] Preparing .env configuration..."
if [[ ! -f "${APP_DIR}/.env" ]]; then
  DB_PASS="$(openssl rand -hex 18)"
  SESSION_SECRET="$(openssl rand -hex 32)"
  cat > "${APP_DIR}/.env" <<EOF
APP_ENV="production"
APP_URL="http://localhost"
DB_HOST="127.0.0.1"
DB_PORT="3306"
DB_NAME="${DB_NAME}"
DB_USER="${DB_USER}"
DB_PASS="${DB_PASS}"
SESSION_SECRET="${SESSION_SECRET}"
EOF
  echo "Created new ${APP_DIR}/.env with strong generated passwords."
else
  DB_PASS="$(grep '^DB_PASS=' "${APP_DIR}/.env" | cut -d'=' -f2- | tr -d '"\r' | sed "s/^'//; s/'$//")"
  echo "Existing ${APP_DIR}/.env found — keeping existing database credentials."
fi

chown root:www-data "${APP_DIR}/.env"
chmod 640 "${APP_DIR}/.env"

SQL_DB_PASS="${DB_PASS//\'/\'\'}"

echo "[5/7] Setting up MySQL database and user..."
mysql -e "CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
mysql -e "CREATE USER IF NOT EXISTS '${DB_USER}'@'127.0.0.1' IDENTIFIED BY '${SQL_DB_PASS}';"
mysql -e "ALTER USER '${DB_USER}'@'127.0.0.1' IDENTIFIED BY '${SQL_DB_PASS}';"
mysql -e "GRANT SELECT, INSERT, UPDATE, DELETE ON \`${DB_NAME}\`.* TO '${DB_USER}'@'127.0.0.1';"
mysql -e "FLUSH PRIVILEGES;"

echo "[6/7] Importing schema, migrating admin fields, seeding owners & admin..."
mysql "${DB_NAME}" < "${APP_DIR}/database/schema.sql"
php "${APP_DIR}/database/migrate_admin.php"
php "${APP_DIR}/database/seed_owners.php"
php "${APP_DIR}/database/seed_admin.php"
mysql "${DB_NAME}" < "${APP_DIR}/database/seed.sql"

echo "[7/7] Configuring Apache2 VirtualHost..."
a2enmod rewrite headers >/dev/null
cp "${APP_DIR}/deploy/apache-barberbook.conf" /etc/apache2/sites-available/barberbook.conf
a2dissite 000-default >/dev/null 2>&1 || true
a2ensite barberbook >/dev/null
apache2ctl configtest
systemctl reload apache2

echo ""
echo "===================================================================="
echo "BarberBook LAMP setup complete!"
echo "Open in browser: http://<YOUR-SERVER-OR-EC2-PUBLIC-IP>/"
echo "Test API:        http://<YOUR-SERVER-OR-EC2-PUBLIC-IP>/api/shops.php"
echo "Note: For AWS EC2, make sure Port 80 (HTTP) and 443 (HTTPS) are"
echo "      allowed in your EC2 Security Group."
echo "===================================================================="
