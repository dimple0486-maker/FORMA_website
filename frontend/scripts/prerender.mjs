/**
 * Build-time prerendering of the public site.
 *
 *   npm run build            # vite build (client) → vite build --ssr → this script
 *
 * For every public route (static pages + every published project from the API):
 *   1. render the React tree to HTML (src/entry-server.tsx),
 *   2. move the page's <title>/<meta>/<link> into <head>,
 *   3. embed the prefetched data as a non-executable JSON block (CSP-safe),
 *   4. write dist/<route>/index.html (marked data-prerendered for hydration).
 *
 * dist/_shell.html keeps the plain SPA shell; the Node server falls back to it for
 * routes without a prerendered file (e.g. projects published after the build).
 *
 * Requires the API (default http://localhost:4000, override FORMA_API_ORIGIN).
 * If it is unreachable, the build continues as a client-rendered SPA with a warning
 * (set PRERENDER_STRICT=1 to fail instead).
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')
const apiOrigin = (process.env.FORMA_API_ORIGIN ?? 'http://localhost:4000').replace(/\/$/, '')
const strict = process.env.PRERENDER_STRICT === '1'

const shellPath = join(dist, '_shell.html')
const indexPath = join(dist, 'index.html')
if (!existsSync(indexPath)) throw new Error('dist/index.html not found — run `vite build` first.')
// `vite build` rewrites index.html; keep that pristine copy as the SPA shell.
writeFileSync(shellPath, readFileSync(indexPath, 'utf8'))
const template = readFileSync(shellPath, 'utf8')

async function apiReachable() {
  try {
    const r = await fetch(`${apiOrigin}/api/health`, { signal: AbortSignal.timeout(4000) })
    return r.ok
  } catch {
    return false
  }
}

if (!(await apiReachable())) {
  const msg = `[prerender] API not reachable at ${apiOrigin} — skipping prerender; the site will be client-rendered.`
  if (strict) throw new Error(msg)
  console.warn(`\n⚠ ${msg}\n  Start the API (npm run dev:api) and rebuild to prerender.\n`)
  process.exit(0)
}

globalThis.__FORMA_API_ORIGIN__ = apiOrigin
const { render } = await import(pathToFileURL(join(root, 'dist-ssr', 'entry-server.js')).href)

const projects = await (await fetch(`${apiOrigin}/api/projects`)).json()
const routes = ['/', '/about', '/portfolio', '/services', '/process', '/contact', ...projects.data.map((p) => `/portfolio/${p.slug}`)]

// Hoistable tags React emits at the start of the stream (<link>, <meta>, <title>).
const HEAD_RE = /^(?:<link\b[^>]*\/?>|<meta\b[^>]*\/?>|<title>[\s\S]*?<\/title>)+/
const LINE_SEP = String.fromCharCode(0x2028)
const PARA_SEP = String.fromCharCode(0x2029)
const BACKSLASH = String.fromCharCode(92)
const unicodeEscape = (hex) => `${BACKSLASH}u${hex}`
// Safe inside <script type="application/json">: no "</script>" breakout, no raw line separators.
const escapeJson = (s) =>
  s.split('<').join(unicodeEscape('003c')).split(LINE_SEP).join(unicodeEscape('2028')).split(PARA_SEP).join(unicodeEscape('2029'))

let count = 0
for (const route of routes) {
  const { html, state, status } = await render(route)
  if (status !== 200) {
    console.warn(`[prerender] ${route} rendered with status ${status} — skipped`)
    continue
  }
  const rawHead = html.match(HEAD_RE)?.[0] ?? ''
  const body = html.slice(rawHead.length)
  // React 19 adopts these hoisted tags during hydration, so they move into <head> as-is.
  const head = rawHead

  let page = template
  if (rawHead.includes('<title>')) page = page.replace(/<title>[\s\S]*?<\/title>/, '')
  if (rawHead.includes('name="description"')) page = page.replace(/\s*<meta name="description"[^>]*>/, '')
  if (rawHead.includes('property="og:title"')) page = page.replace(/\s*<meta property="og:title"[^>]*>/, '')
  if (rawHead.includes('property="og:description"')) page = page.replace(/\s*<meta property="og:description"[^>]*>/, '')
  page = page.replace('</head>', `    ${head}\n  </head>`)
  page = page.replace(/<div id="root">[\s\S]*?<\/div><\/div>/, `<div id="root" data-prerendered="true">${body}</div>`)
  page = page.replace(
    '<script type="module"',
    `<script type="application/json" id="__FORMA_STATE__">${escapeJson(JSON.stringify(state))}</script>\n    <script type="module"`,
  )
  if (!page.includes('data-prerendered="true"')) throw new Error(`[prerender] could not inject markup for ${route}`)

  const out = route === '/' ? indexPath : join(dist, route.slice(1), 'index.html')
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out, page)
  count++
}

rmSync(join(root, 'dist-ssr'), { recursive: true, force: true })
console.log(`[prerender] ${count} pages prerendered from ${apiOrigin} (shell kept at dist/_shell.html)`)
