#!/bin/sh
# Container entrypoint (see Dockerfile): prepare the database, start both services,
# then prerender the public pages from live data in the background.
set -eu

cd /app/backend-node

echo "[start] applying migrations"
node dist/db/migrate.js
echo "[start] loading sample content (existing rows are left untouched)"
node dist/db/seed.js

# First-run owner account from ADMIN_EMAIL / ADMIN_PASSWORD. Never resets an existing account.
if [ -n "${ADMIN_EMAIL:-}" ] && [ -n "${ADMIN_PASSWORD:-}" ]; then
  node dist/scripts/createAdmin.js --email "$ADMIN_EMAIL" --name "${ADMIN_NAME:-Studio Owner}" --if-missing \
    || echo "[start] WARNING: could not create the admin account (check ADMIN_PASSWORD rules)"
fi

# Shared secret between Node and Python, generated per container unless provided.
if [ -z "${INTELLIGENCE_SERVICE_KEY:-}" ]; then
  INTELLIGENCE_SERVICE_KEY="$(node -e "process.stdout.write(require('crypto').randomBytes(32).toString('hex'))")"
fi
export INTELLIGENCE_SERVICE_KEY
export INTELLIGENCE_URL="${INTELLIGENCE_URL:-http://127.0.0.1:8000}"

# Python intelligence service — loopback only, same database (connections are forced read-only).
(
  cd /app/backend-python
  ENVIRONMENT=production SERVICE_KEY="$INTELLIGENCE_SERVICE_KEY" \
    exec .venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --no-access-log
) &

node dist/server.js &
API_PID=$!

# Prerender once the API answers; on failure the site simply stays client-rendered.
(
  i=0
  while [ $i -lt 90 ]; do
    if node -e "fetch('http://127.0.0.1:' + process.env.PORT + '/api/health').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"; then
      FORMA_API_ORIGIN="http://127.0.0.1:$PORT" node /app/frontend/scripts/prerender.mjs \
        || echo "[start] prerender failed; pages will render in the browser"
      exit 0
    fi
    i=$((i + 1))
    sleep 1
  done
  echo "[start] API not healthy after 90s; skipped prerender"
) &

trap 'kill -TERM "$API_PID" 2>/dev/null' TERM INT
wait "$API_PID" || true
wait "$API_PID" 2>/dev/null || true
