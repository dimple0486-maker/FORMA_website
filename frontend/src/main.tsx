import { hydrate as hydrateQueries } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import { AppProviders, createQueryClient } from './App'
import { loadContact, routes } from './routes'
import './index.css'

const client = createQueryClient()
const router = createBrowserRouter(routes)
const container = document.getElementById('root')!

// Data the prerenderer fetched at build time (non-executable JSON block — CSP-safe).
const stateEl = document.getElementById('__FORMA_STATE__')
if (stateEl?.textContent) {
  try {
    hydrateQueries(client, JSON.parse(stateEl.textContent))
  } catch {
    /* fall back to fetching */
  }
}

const app = (
  <StrictMode>
    <AppProviders client={client}>
      <RouterProvider router={router} />
    </AppProviders>
  </StrictMode>
)

if (container.dataset.prerendered === 'true') {
  // Static HTML from the build: attach to it instead of re-rendering.
  hydrateRoot(container, app)
} else {
  createRoot(container).render(app)
}

// Warm the Contact chunk when the browser is idle.
const idle = (window as Window & { requestIdleCallback?: (cb: () => void) => void }).requestIdleCallback ?? ((cb: () => void) => setTimeout(cb, 2500))
idle(() => void loadContact())
