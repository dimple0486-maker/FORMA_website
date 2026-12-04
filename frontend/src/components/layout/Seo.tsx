import { useLocation } from 'react-router-dom'
import { SITE_URL } from '../../lib/site'

/**
 * Per-page metadata. React 19 hoists <title>/<meta>/<link> rendered anywhere
 * in the tree into <head>.
 */
interface SeoProps {
  title?: string
  description?: string
  image?: string
  path?: string
}

const SITE = 'FORMA — Interior Studio'
const DEFAULT_DESC =
  'FORMA is a contemporary interior architecture and design studio creating calm, material-rich homes, villas, workplaces and hospitality spaces across India.'

export function Seo({ title, description = DEFAULT_DESC, image, path }: SeoProps) {
  const full = title ? `${title} · ${SITE}` : `${SITE} · Spaces That Feel Like You`
  const { pathname } = useLocation()
  const url = SITE_URL ? `${SITE_URL}${path ?? pathname}` : undefined
  return (
    <>
      <title>{full}</title>
      <meta name="description" content={description} />
      <meta property="og:title" content={full} />
      <meta property="og:description" content={description} />
      {image && <meta property="og:image" content={image} />}
      {url && <link rel="canonical" href={url} />}
      <meta name="twitter:card" content="summary_large_image" />
    </>
  )
}
