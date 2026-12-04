import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiTarget = env.FORMA_API_PROXY ?? 'http://localhost:4000'

  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: 5173,
      // Same-origin in the browser: the API is reached via /api, so session
      // cookies stay first-party and no backend host is embedded in the bundle.
      proxy: {
        '/api': { target: apiTarget },
        '/uploads': { target: apiTarget },
        '/sitemap.xml': { target: apiTarget },
        '/media': { target: apiTarget },
        '/robots.txt': { target: apiTarget },
      },
    },
    build: {
      target: 'es2022',
      rollupOptions: {
        output: {
          manualChunks(id: string) {
            if (id.includes('node_modules')) {
              if (id.includes('framer-motion') || id.includes('motion-dom')) return 'motion'
              if (id.includes('react-router') || id.includes('react-dom') || id.includes('/react/')) return 'react'
            }
            return undefined
          },
        },
      },
    },
  }
})
