# FORMA — Interior Studio

A full-stack website for a contemporary interior architecture studio: an editorial public site,
a real project-enquiry pipeline, and a protected studio dashboard.

| Part | Stack | Folder |
|---|---|---|
| Website + admin dashboard | React 19, Vite, TypeScript, Tailwind CSS 4, Framer Motion, Lenis, TanStack Query | `frontend/` |
| API gateway | Node.js, Express 5, TypeScript, PostgreSQL (`pg`), Zod, JWT, bcrypt, Sharp, Nodemailer | `backend-node/` |
| Intelligence service | Python 3.13, FastAPI, Pydantic, SQLAlchemy — lead scoring, recommendations, analytics | `backend-python/` |
| Database | PostgreSQL 17 — SQL migrations + seed content | `database/` |
| Docs | Node API reference, intelligence-service contract | `docs/` |
| Browser tests | Playwright | `e2e/` |

Design reference: Figma file *“FORMA — Interior Studio · Design System & Pages”*.

---

## Architecture

```
Browser ──/api──▶ Node API (:4000) ──SQL──▶ PostgreSQL (forma)
  │                    │                       ▲
  │                    └──HTTP + service key──▶ Python service (:8000, internal) ──read-only──┘
  └── React SPA (:5173 in dev; static files in production)
```

* The browser only ever talks to the Node API on the same origin (`/api`). No secrets or
  backend hosts are embedded in the frontend bundle.
* **Node owns all writes and the schema.** The Python service connects with a
  **read-only** database role (`forma_readonly`) and is called by Node with a shared
  `X-Service-Key`; it is never exposed to browsers.
* Enquiries are saved first, then scored and emailed asynchronously. If the Python service
  or SMTP is unavailable, nothing is lost: scoring is retried automatically and skipped
  emails are logged and visible in the dashboard.

---

## Prerequisites

* Node.js ≥ 22 (developed on 26)
* PostgreSQL 17 (`winget install PostgreSQL.PostgreSQL.17` on Windows)
* Python 3.13 for the intelligence service (`winget install Python.Python.3.13`)

## 1 · Install

```bash
npm run setup          # installs root, frontend and backend-node dependencies
npm run setup:python   # creates backend-python/.venv (Python 3.13) and installs requirements
```

## 2 · Database

Create the roles and database once, as a PostgreSQL superuser (choose two strong passwords):

```bash
psql -U postgres -h localhost \
  -v app_password="'<app password>'" \
  -v readonly_password="'<read-only password>'" \
  -f database/init.sql
```

Configure the services:

```bash
cp backend-node/.env.example backend-node/.env
# set DATABASE_URL (forma_app password), JWT_SECRET, INTELLIGENCE_SERVICE_KEY, and optionally SMTP / WhatsApp
cp backend-python/.env.example backend-python/.env
# set DATABASE_URL (forma_readonly password) and SERVICE_KEY (same value as INTELLIGENCE_SERVICE_KEY)
```

Create the schema, load sample content, and create your owner account:

```bash
npm run db:migrate
npm run db:seed
npm run admin:create -- --email you@yourstudio.in --name "Your Name" --role owner
# prints a one-time temporary password (or set ADMIN_PASSWORD beforehand)
```

Migrations live in `database/migrations/NNN_name.sql`, run in order inside transactions, and are
checksummed — never edit an applied migration; add a new one.

## 3 · Run

```bash
npm run dev            # website :5173 · Node API :4000 · Python intelligence :8000
```

(Run one part alone with `npm run dev:web`, `dev:api` or `dev:intelligence`.)

* Website: http://localhost:5173
* Dashboard: http://localhost:5173/admin

## 4 · Test

```bash
npm test                                            # Node API tests (forma_test DB) + Python tests
npm run test:python                                 # Python tests only (pytest)
EXPECT_SUBMIT=success EXPECT_RECS=1 npm run test:e2e   # public site in a real browser (full stack)
ADMIN_EMAIL=… ADMIN_PASSWORD=… npm run test:e2e:admin   # dashboard in a real browser
npm run screens                                     # full-page screenshots at desktop/tablet/mobile
```

The API tests need a `forma_test` database owned by `forma_app`:
`CREATE DATABASE forma_test OWNER forma_app;` (as superuser). Browser tests require
`npx playwright install chromium` once.

---

## Quality checks

| Command | What it checks |
|---|---|
| `npm test` | Node API integration tests + Python unit/API tests |
| `EXPECT_SUBMIT=success EXPECT_RECS=1 npm run test:e2e` | Public site end to end in Chromium (navigation, filters, lightbox, form, recommendations, mobile menu, no horizontal overflow) |
| `ADMIN_EMAIL=… ADMIN_PASSWORD=… npm run test:e2e:admin` | Dashboard end to end (auth, enquiries, status workflow, projects, uploads, services) |
| `ADMIN_EMAIL=… ADMIN_PASSWORD=… node e2e/audit.mjs` | axe-core WCAG 2.1 AA on every public and admin page (desktop + mobile), one h1 per page, alt text, named controls, dead links, internal link crawl |
| `npm run screens` | Full-page screenshots at desktop / tablet / mobile + console-error check |
| `node e2e/lighthouse.mjs http://localhost:4100 mobile` | Lighthouse against a production build |
| `node e2e/vitals.mjs http://localhost:4100 mobile` | Real-browser Core Web Vitals with CPU + network throttling |

Browser tests block analytics beacons, and the site ignores automated browsers, so test runs never
appear in the studio's analytics. Tests that submit enquiries use `test.client@example.com`; delete
those rows afterwards if you run them against the real database.

## Prerendering (static HTML for every public page)

`npm run build` renders every public page — home, studio, portfolio, each published project,
services, process and contact — to static HTML at build time (`frontend/src/entry-server.tsx`,
`frontend/scripts/prerender.mjs`), using live data from the API. Browsers receive complete,
indexable HTML that paints immediately; React then hydrates it (no re-render, no inline scripts,
strict CSP preserved). Above-the-fold entrances are CSS animations, so they play from first paint.

* **The API must be running during the frontend build** (`FORMA_API_ORIGIN`, default
  `http://localhost:4000`). If it is not, the build falls back to a client-rendered SPA with a warning
  (`PRERENDER_STRICT=1` makes that an error).
* Set `VITE_SITE_URL` (e.g. `https://formastudio.in`) at build time for canonical URLs and structured data.
* Content edited in the dashboard appears immediately (pages refetch on load); rebuild to refresh the
  static HTML too. Projects published after a build are served by the app shell and render client-side
  until the next build.
* `npm run build:spa` builds without prerendering.

## Production

See **[docs/deployment.md](docs/deployment.md)** — single-origin deployment (Node serves the built
site + API behind Nginx/TLS, Python on localhost), systemd units, backups, updates and a security
checklist. To try production mode locally:

```bash
npm run dev:api &                       # the build prerenders against the running API
VITE_SITE_URL=http://localhost:4100 npm run build
cd backend-node && NODE_ENV=production FRONTEND_DIST=../frontend/dist COOKIE_SECURE=false   PORT=4100 CORS_ORIGINS=http://localhost:4100 PUBLIC_SITE_URL=http://localhost:4100   node --env-file=.env dist/server.js
```

## Configuration & external services

All configuration is via environment variables (see `backend-node/.env.example`). The API refuses
to start if required values are missing or `JWT_SECRET` is shorter than 32 characters.

| Integration | Variables | Without it |
|---|---|---|
| **Email notifications** (studio alert + client acknowledgement) | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `NOTIFY_EMAIL` | Nothing is sent; each email is recorded as *skipped* on the enquiry page. Any SMTP provider works (Google Workspace, Zoho, Amazon SES, Postmark, Brevo…). |
| **WhatsApp** | `WHATSAPP_NUMBER` (e.g. `+919876543210`) | WhatsApp buttons are hidden. Uses `wa.me` links — no API account needed. |
| **Studio phone / email** | `STUDIO_PHONE`, `STUDIO_EMAIL` | Hidden on the website. |
| **Intelligence service** | `INTELLIGENCE_URL`, `INTELLIGENCE_SERVICE_KEY` | Enquiries are saved unscored and queued; analytics page shows “unavailable”. |

## Security summary

* Passwords hashed with bcrypt (cost 12); 12+ char policy; account lock after 5 failures.
* JWT session in an httpOnly, SameSite=Strict cookie; revoked on password change; Origin check on
  state-changing requests.
* Role-based authorisation (owner / admin / editor) enforced on every admin route.
* Zod validation on every input; all SQL is parameterised; CHECK constraints in the database.
* Helmet security headers, CORS allow-list, rate limits (global, login, enquiries, uploads, events).
* Uploads: MIME allow-list, 10 MB limit, content verified with Sharp, EXIF stripped, re-encoded to
  WebP under random filenames.
* Library photography is served same-origin from `/media/px/:id/:width.webp` (fetched once, cached as
  WebP) — visitors make no third-party requests and receive no third-party cookies.
* Production website CSP: `default-src 'self'`, no inline or eval scripts, `frame-ancestors 'none'`.
* Visitor IPs stored only as salted hashes; analytics are first-party and cookie-less.
* Python service uses a read-only database role and a shared service key; it is never exposed to browsers.

## Content notes

* All seeded projects and testimonials are **sample concept studies** (`is_sample = true`) and are
  labelled “Concept study” on the site. Replace them with real work from the dashboard.
* Photography is from [Pexels](https://www.pexels.com/license/) (free for commercial use).
  Team portraits are placeholders.
