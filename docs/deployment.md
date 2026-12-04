# Deploying FORMA to production

This guide targets a single Linux server (e.g. Ubuntu 24.04 LTS on any VPS: AWS Lightsail,
DigitalOcean, Hetzner, Azure, GCP). The same layout works on Windows Server with services
instead of systemd.

> Status: the production **build and runtime mode** were tested locally (Node serving the
> built site with `NODE_ENV=production`, security headers, caching, SPA routing). The Nginx,
> systemd and backup configurations below are reference configurations — review them for
> your server before use.

## Quick option · Render (Docker, no server to manage)

`render.yaml` + `Dockerfile` + `deploy/start.sh` deploy everything as **one container**
(website + Node API public; Python service on 127.0.0.1 only) plus a managed PostgreSQL.

1. Render dashboard → **New → Blueprint** → pick this GitHub repository.
2. Fill in `ADMIN_EMAIL` and `ADMIN_PASSWORD` (12+ chars, upper + lower case, a number);
   `STUDIO_EMAIL` / `WHATSAPP_NUMBER` are optional. `JWT_SECRET` is generated.
3. Apply. Each start runs migrations, loads sample content (never overwriting edits),
   creates the owner account if it does not exist, then prerenders pages from live data.

Notes:
- The site URL comes from Render's `RENDER_EXTERNAL_URL`. With a custom domain, set
  `PUBLIC_SITE_URL`, `CORS_ORIGINS` and `VITE_SITE_URL` to it and redeploy.
- Python shares the app's database user (Render creates one); its connections are forced
  `default_transaction_read_only`. The separate `forma_readonly` role applies to the VPS setup below.
- **Free tier limits:** the service sleeps after ~15 min idle (first visit then takes 30–60 s),
  the free database expires after 30 days, and the disk is temporary — images uploaded in
  the dashboard are lost on restart. For real use choose a paid instance + database and
  attach a persistent disk at `/app/backend-node/uploads`.

## Topology

```
Internet ──443──▶ Nginx (TLS, gzip, request limits)
                     │
                     └──▶ Node API :4000  ── serves the built website (FRONTEND_DIST)
                             │                 + /api, /uploads, /media, /sitemap.xml
                             ├──▶ PostgreSQL :5432 (local or managed)
                             └──▶ Python intelligence :8000 (127.0.0.1 only)
```

One public origin (e.g. `https://formastudio.in`): cookies stay first-party, no CORS,
and the Python service is never reachable from the internet.

## 1 · Server prerequisites

```bash
sudo apt update && sudo apt install -y nginx postgresql-17 python3.13 python3.13-venv git
# Node.js 22+ (NodeSource or nvm)
sudo adduser --system --group --home /srv/forma forma
```

## 2 · Database

```bash
sudo -u postgres psql -v app_password="'<strong>'" -v readonly_password="'<strong>'" -f database/init.sql
```

Managed PostgreSQL (RDS, Cloud SQL, Neon, Supabase…) also works: run `init.sql` as the admin
user, set `DATABASE_SSL=true` in `backend-node/.env` and add `?sslmode=require` to the Python URL.

## 3 · Build

```bash
sudo -u forma git clone <your-repo> /srv/forma/app && cd /srv/forma/app
npm run setup && npm run setup:python      # on Linux: use .venv/bin/python in place of .venv/Scripts/python
npm --prefix backend-node run build        # → backend-node/dist
# Start the API (step 5), then build the website — the build prerenders every public page
# from live data, so the API must be reachable:
VITE_SITE_URL=https://formastudio.in npm --prefix frontend run build   # → frontend/dist (+ prerendered HTML)
```

## 4 · Configuration

`backend-node/.env` (start from `.env.example`):

```ini
NODE_ENV=production
PORT=4000
DATABASE_URL=postgres://forma_app:<pw>@localhost:5432/forma
JWT_SECRET=<48+ random chars>
CORS_ORIGINS=https://formastudio.in
PUBLIC_SITE_URL=https://formastudio.in
TRUST_PROXY=1                    # behind Nginx — required for correct rate limiting
FRONTEND_DIST=../frontend/dist   # Node serves the website
INTELLIGENCE_URL=http://127.0.0.1:8000
INTELLIGENCE_SERVICE_KEY=<shared secret>
WHATSAPP_NUMBER=+91XXXXXXXXXX
STUDIO_EMAIL=hello@formastudio.in
STUDIO_PHONE=+91 80 XXXX XXXX
NOTIFY_EMAIL=enquiries@formastudio.in
SMTP_HOST=smtp.yourprovider.com
SMTP_PORT=587
SMTP_USER=…
SMTP_PASS=…
SMTP_FROM="FORMA Interior Studio <no-reply@formastudio.in>"
```

`backend-python/.env`:

```ini
ENVIRONMENT=production
DATABASE_URL=postgresql+psycopg://forma_readonly:<pw>@localhost:5432/forma
SERVICE_KEY=<same shared secret>
```

Then:

```bash
npm run db:migrate && npm run db:seed
npm run admin:create -- --email you@formastudio.in --name "Your Name" --role owner
chmod 600 backend-node/.env backend-python/.env
```

## 5 · Services (systemd)

`/etc/systemd/system/forma-api.service`

```ini
[Unit]
Description=FORMA Node API + website
After=network.target postgresql.service

[Service]
User=forma
WorkingDirectory=/srv/forma/app/backend-node
ExecStart=/usr/bin/node --env-file=.env dist/server.js
Restart=always
RestartSec=3
NoNewPrivileges=true
ProtectSystem=strict
ReadWritePaths=/srv/forma/app/backend-node/uploads

[Install]
WantedBy=multi-user.target
```

`/etc/systemd/system/forma-intelligence.service`

```ini
[Unit]
Description=FORMA intelligence service
After=network.target postgresql.service

[Service]
User=forma
WorkingDirectory=/srv/forma/app/backend-python
ExecStart=/srv/forma/app/backend-python/.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000 --workers 2
Restart=always
NoNewPrivileges=true
ProtectSystem=strict

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload && sudo systemctl enable --now forma-api forma-intelligence
```

## 6 · Nginx + TLS

`/etc/nginx/sites-available/forma`

```nginx
server {
    listen 80;
    server_name formastudio.in www.formastudio.in;
    return 301 https://formastudio.in$request_uri;
}

server {
    listen 443 ssl http2;
    server_name formastudio.in;
    # ssl_certificate / ssl_certificate_key managed by certbot

    client_max_body_size 130m;     # 12 images × 10 MB per upload request
    gzip on;
    gzip_types text/css application/javascript application/json image/svg+xml application/xml;

    location / {
        proxy_pass http://127.0.0.1:4000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/forma /etc/nginx/sites-enabled/
sudo certbot --nginx -d formastudio.in -d www.formastudio.in
sudo nginx -t && sudo systemctl reload nginx
```

## 7 · Backups

Back up **both** the database and uploaded photographs.

```bash
# /etc/cron.d/forma-backup — nightly, keep 14 days
0 2 * * * forma pg_dump -Fc forma > /srv/forma/backups/forma-$(date +\%F).dump && find /srv/forma/backups -name '*.dump' -mtime +14 -delete
30 2 * * * forma tar czf /srv/forma/backups/uploads-$(date +\%F).tgz -C /srv/forma/app/backend-node uploads --exclude=uploads/cache && find /srv/forma/backups -name 'uploads-*' -mtime +14 -delete
```

Copy backups off the server (object storage). Restore with `pg_restore -d forma <file>.dump`.
`uploads/cache` (library-photo cache) can always be rebuilt and need not be backed up.

## 8 · Updating

```bash
cd /srv/forma/app && git pull
npm run setup && npm --prefix backend-node run build
npm run db:migrate            # applies only new migrations, transactionally
sudo systemctl restart forma-api forma-intelligence
VITE_SITE_URL=https://formastudio.in npm --prefix frontend run build   # re-prerender against the live API
```

To refresh the static HTML after publishing new projects (optional — pages already refetch live
data in the browser), re-run only the last command; no restart is needed. A nightly cron is a simple
way to keep it current:

```bash
0 3 * * * forma cd /srv/forma/app && VITE_SITE_URL=https://formastudio.in npm --prefix frontend run build >/dev/null 2>&1
```

## 9 · Monitoring

* Health: `GET /api/health` (Node + DB) and `GET http://127.0.0.1:8000/health` (Python + DB).
* Logs: `journalctl -u forma-api -f` (structured JSON via pino; secrets and cookies are redacted).
* The dashboard Overview shows integration status (email, intelligence service, WhatsApp).

## Security checklist

- [ ] `NODE_ENV=production`, HTTPS only (Secure cookies + HSTS are enabled automatically)
- [ ] Strong, unique `JWT_SECRET`, `SERVICE_KEY` and database passwords; `.env` files `chmod 600`
- [ ] `TRUST_PROXY=1` behind Nginx (correct client IPs for rate limiting)
- [ ] Python bound to `127.0.0.1`; port 8000 and 5432 closed in the firewall (`ufw allow 80,443/tcp`)
- [ ] Default owner password changed; remove `backend-node/.admin-credentials.local`
- [ ] Replace sample projects, testimonials and team portraits with real content
- [ ] Backups scheduled and a restore tested
- [ ] SMTP configured with SPF/DKIM for your sending domain

## Performance notes

Measured on the production build (Chromium, cold cache):

With build-time prerendering:

| Profile | First paint | Largest paint | Layout shift |
|---|---|---|---|
| Desktop (10 Mbps, 40 ms RTT) | 0.5–0.6 s | 0.6–0.9 s | ≤ 0.035 |
| Throttled mobile (4× CPU, 1.6 Mbps, 150 ms RTT) | 2.0–2.4 s | 2.0–3.0 s | ≤ 0.004 |

Lighthouse (simulated slow mobile, 7 public pages): Performance 88 home · 80–84 services / process /
contact · 61–66 on the three photography-led pages · Accessibility 100 · Best Practices 100 · SEO 100.
The remaining lever for slow mobile networks is photography delivery: a CDN in front of Nginx
(Cloudflare, CloudFront) and AVIF variants of the hero images.
