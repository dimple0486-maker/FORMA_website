/** Public site origin, fixed at build time (VITE_SITE_URL) so prerendered and live markup agree. */
export const SITE_URL = ((import.meta.env.VITE_SITE_URL as string | undefined) ?? '').replace(/\/$/, '')
