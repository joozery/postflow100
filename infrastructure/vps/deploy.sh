#!/usr/bin/env bash
# Install or update POST100 on an Ubuntu server without Docker. Run as root on the server.
# Needs /srv/post100/.env (never committed). Safe to run again to update.
# Usage: deploy.sh [domain]
set -euo pipefail
DOMAIN="${1:-devwooyou.tech}"
APP=/srv/post100
REPO=https://github.com/joozery/postflow100.git
NODE=v24.11.1

command -v redis-server >/dev/null || DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=l apt-get install -y -q redis-server python3-venv
systemctl enable --now redis-server
id post100 >/dev/null 2>&1 || useradd --system --create-home --home-dir /var/lib/post100 --shell /usr/sbin/nologin post100

# Private Node and uv, so other sites on this server keep their versions.
if [ ! -x /opt/post100/node/bin/node ]; then
  mkdir -p /opt/post100/node
  curl -fsSL "https://nodejs.org/dist/$NODE/node-$NODE-linux-x64.tar.xz" | tar -xJ -C /opt/post100/node --strip-components 1
  /opt/post100/node/bin/node /opt/post100/node/lib/node_modules/npm/bin/npm-cli.js --version >/dev/null
  PATH=/opt/post100/node/bin:$PATH npm install -g -q pnpm@11.22.0
fi
[ -x /opt/post100/uv/bin/uv ] || { python3 -m venv /opt/post100/uv && /opt/post100/uv/bin/pip install -q uv; }

mkdir -p "$APP/storage"
cd "$APP"
[ -d .git ] || { git init -q -b main && git remote add origin "$REPO"; }
git config --global --get-all safe.directory | grep -qx "$APP" || git config --global --add safe.directory "$APP"
git fetch -q origin main && git reset -q --hard origin/main
chown -R post100:post100 "$APP"
chmod 600 "$APP/.env"

run() { runuser -u post100 -- env HOME=/var/lib/post100 PATH=/opt/post100/node/bin:/opt/post100/uv/bin:/usr/bin:/bin CI=true NEXT_TELEMETRY_DISABLED=1 "$@"; }
run bash -c "cd $APP/services && uv sync --no-dev -q"
run bash -c "cd $APP/apps/web && pnpm install --frozen-lockfile && pnpm build"

unit() { # name, directory, command, extra lines
  cat >"/etc/systemd/system/post100-$1.service" <<UNIT
[Unit]
Description=POST100 $1
After=network-online.target redis-server.service
Wants=network-online.target

[Service]
User=post100
WorkingDirectory=$2
Environment=PYTHONPATH=$APP/services/api:$APP/services
Environment=PATH=/opt/post100/node/bin:/usr/bin:/bin
Environment=NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
ExecStart=$3
Restart=always
RestartSec=5
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=full
${4:-}

[Install]
WantedBy=multi-user.target
UNIT
}
PY=$APP/services/.venv/bin
unit api "$APP/services" "$PY/uvicorn app.main:app --host 127.0.0.1 --port 8100 --no-access-log --proxy-headers"
unit worker "$APP/services" "$PY/celery -A automation.workers.celery_app worker --loglevel=info --concurrency=2" \
  $'KillMode=mixed\nTimeoutStopSec=360'  # a listing being sent is finished first (jobs take 300 s at most)
unit beat "$APP/services" "$PY/celery -A automation.workers.celery_app beat --loglevel=warning --schedule /var/lib/post100/celerybeat-schedule"
unit web "$APP/apps/web" "$APP/apps/web/node_modules/.bin/next start -H 127.0.0.1 -p 3100"
systemctl daemon-reload
for s in api worker beat web; do systemctl enable -q "post100-$s"; systemctl restart "post100-$s"; done

SITE=/etc/nginx/sites-available/$DOMAIN
if [ ! -f "$SITE" ]; then
  cat >"$SITE" <<NGINX
server {
    listen 80;
    listen [::]:80;
    server_name $DOMAIN www.$DOMAIN;
    client_max_body_size 12m;

    location /api/v1/ {
        proxy_pass http://127.0.0.1:8100;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout 3600s;
    }
    location = /ws {
        proxy_pass http://127.0.0.1:8100;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout 3600s;
    }
    location / {
        proxy_pass http://127.0.0.1:3100;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_buffer_size 16k;
        proxy_buffers 8 16k;
    }
}
NGINX
  ln -sfn "$SITE" "/etc/nginx/sites-enabled/$DOMAIN"
  nginx -t
  systemctl reload nginx
  certbot --nginx -d "$DOMAIN" -d "www.$DOMAIN" --redirect --non-interactive
fi
