/**
 * Responsive image helpers. Pexels CDN URLs accept width params, so we can
 * request the right size per breakpoint. Uploaded images (/uploads/...) are
 * already resized server-side and are returned unchanged.
 */

/** Must match MEDIA_WIDTHS in backend-node/src/modules/site/media.routes.ts. */
const WIDTHS = [480, 768, 1080, 1440, 1920, 2560]

const PEXELS = /^https:\/\/images\.pexels\.com\/photos\/(\d+)\//

/**
 * Library photography is served same-origin via /media/px/:id/:width.webp
 * (fetched once by the API, converted to WebP and cached) — no third-party
 * requests or cookies for visitors.
 */
export function imageUrl(url: string, width: number): string {
  const m = PEXELS.exec(url)
  if (!m) return url
  const w = WIDTHS.find((x) => x >= width) ?? WIDTHS[WIDTHS.length - 1]
  return `/media/px/${m[1]}/${w}.webp`
}

export function imageSrcSet(url: string, maxWidth = 2560): string | undefined {
  if (!PEXELS.test(url)) return undefined
  return WIDTHS.filter((w) => w <= maxWidth)
    .map((w) => `${imageUrl(url, w)} ${w}w`)
    .join(', ')
}
