# FORMA — single-container image for hosting platforms such as Render.
# Runs the website + Node API (public) and the Python intelligence service
# (bound to 127.0.0.1, never exposed). PostgreSQL is provided separately.
FROM node:26-trixie-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 python3-venv ca-certificates \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Python dependencies (cached layer)
COPY backend-python/requirements.txt backend-python/requirements.txt
RUN python3 -m venv backend-python/.venv \
 && backend-python/.venv/bin/pip install --no-cache-dir -r backend-python/requirements.txt

# Node dependencies (cached layers). Dev dependencies are needed to compile.
COPY backend-node/package.json backend-node/package-lock.json backend-node/
RUN npm ci --prefix backend-node --include=dev --no-audit --no-fund
COPY frontend/package.json frontend/package-lock.json frontend/
RUN npm ci --prefix frontend --include=dev --no-audit --no-fund

COPY . .

# Public site URL for canonical links / structured data. Render passes its own
# RENDER_EXTERNAL_URL; set VITE_SITE_URL instead once you add a custom domain.
ARG RENDER_EXTERNAL_URL=""
ARG VITE_SITE_URL=""
# The frontend build cannot reach the API here, so it skips prerendering and keeps
# the SSR bundle; deploy/start.sh prerenders from live data once the API is up.
RUN export VITE_SITE_URL="${VITE_SITE_URL:-$RENDER_EXTERNAL_URL}" \
 && npm --prefix backend-node run build \
 && npm --prefix frontend run build

ENV NODE_ENV=production \
    FRONTEND_DIST=../frontend/dist \
    TRUST_PROXY=1 \
    PORT=10000

EXPOSE 10000
CMD ["sh", "/app/deploy/start.sh"]
