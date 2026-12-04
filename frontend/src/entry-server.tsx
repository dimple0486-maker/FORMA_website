/**
 * Build-time prerender entry (bundled with `vite build --ssr`, run by scripts/prerender.mjs).
 *
 * For each public URL: prefetch exactly the data that page reads (same query
 * definitions as the browser), render the route tree to static HTML, and return
 * the HTML plus the dehydrated query cache for the browser to hydrate.
 */
import { dehydrate, type QueryClient } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { prerender } from 'react-dom/static'
import { createStaticHandler, createStaticRouter, StaticRouterProvider } from 'react-router-dom'
import { AppProviders, createQueryClient } from './App'
import { q } from './lib/queries'
import type { ProjectSummary } from './lib/types'
import { routes } from './routes'

async function prefetch(client: QueryClient, pathname: string) {
  const jobs: Promise<unknown>[] = [client.prefetchQuery(q.config())]
  const project = /^\/portfolio\/([a-z0-9-]+)\/?$/.exec(pathname)

  if (pathname === '/') {
    jobs.push(client.prefetchQuery(q.projects()), client.prefetchQuery(q.services()), client.prefetchQuery(q.testimonials()))
    // The home page spotlights the last featured project and reads its detail.
    const featured = await client.fetchQuery(q.projects({ featured: true })).catch(() => [] as ProjectSummary[])
    const spotlight = featured.at(-1)
    if (spotlight) jobs.push(client.prefetchQuery(q.project(spotlight.slug)))
  } else if (pathname === '/portfolio') {
    jobs.push(client.prefetchQuery(q.categories()), client.prefetchQuery(q.projects()))
  } else if (project) {
    jobs.push(client.prefetchQuery(q.project(project[1])))
  } else if (pathname === '/services' || pathname === '/contact') {
    jobs.push(client.prefetchQuery(q.services()))
  }
  await Promise.all(jobs)
}

export interface RenderResult {
  html: string
  state: unknown
  status: number
}

export async function render(pathname: string): Promise<RenderResult> {
  const client = createQueryClient()
  await prefetch(client, pathname)

  const handler = createStaticHandler(routes)
  const context = await handler.query(new Request(new URL(pathname, 'http://prerender.local')))
  if (context instanceof Response) throw new Error(`Unexpected redirect while prerendering ${pathname}`)
  const router = createStaticRouter(handler.dataRoutes, context)

  const { prelude } = await prerender(
    <StrictMode>
      <AppProviders client={client}>
        {/* hydrate={false}: no inline router script (we use no loaders; keeps the CSP strict). */}
        <StaticRouterProvider router={router} context={context} hydrate={false} />
      </AppProviders>
    </StrictMode>,
  )
  const html = await new Response(prelude).text()
  return { html, state: dehydrate(client), status: context.statusCode }
}
