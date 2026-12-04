import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { nav, studio } from '../../content/site'
import { ease, viewportOnce } from '../../design-system/motion'
import { usePublicConfig } from '../../lib/queries'
import { whatsappLink } from '../../lib/whatsapp'

const YEAR = new Date().getFullYear()

export function Footer() {
  const { data: config } = usePublicConfig()
  const wa = whatsappLink(config?.whatsappNumber, 'Hello FORMA, I would like to discuss a project.')
  const email = config?.email ?? 'hello@formastudio.in'

  return (
    <footer className="bg-charcoal text-ivory">
      <div className="container-forma pt-24 pb-10 lg:pt-32">
        <div className="grid grid-cols-2 gap-x-6 gap-y-12 md:grid-cols-4">
          <FooterCol title="Studio">
            {studio.address.map((l) => (
              <li key={l}>{l}</li>
            ))}
            <li className="text-taupe">{studio.hours}</li>
          </FooterCol>
          <FooterCol title="Contact">
            <li>
              <a href={`mailto:${email}`} className="hover:text-taupe">
                {email}
              </a>
            </li>
            {config?.phone && (
              <li>
                <a href={`tel:${config.phone.replace(/\s/g, '')}`} className="hover:text-taupe">
                  {config.phone}
                </a>
              </li>
            )}
            {wa && (
              <li>
                <a href={wa} target="_blank" rel="noopener noreferrer" className="hover:text-taupe">
                  WhatsApp
                </a>
              </li>
            )}
            <li>
              <Link to="/contact" className="hover:text-taupe">
                Project enquiry
              </Link>
            </li>
          </FooterCol>
          <FooterCol title="Navigate">
            {nav.map((n) => (
              <li key={n.to}>
                <Link to={n.to} className="hover:text-taupe">
                  {n.label}
                </Link>
              </li>
            ))}
          </FooterCol>
          <FooterCol title="Follow">
            {studio.social.map((s) => (
              <li key={s.label}>
                <a href={s.href} target="_blank" rel="noopener noreferrer" className="hover:text-taupe">
                  {s.label}
                </a>
              </li>
            ))}
          </FooterCol>
        </div>

        <motion.p
          aria-hidden
          className="mt-20 select-none font-display font-light leading-[0.8] tracking-[0.06em] text-ivory/95 lg:mt-28"
          style={{ fontSize: 'clamp(5rem, 22vw, 24rem)' }}
          initial={{ y: '20%', opacity: 0 }}
          whileInView={{ y: 0, opacity: 1 }}
          viewport={viewportOnce}
          transition={{ duration: 1.4, ease: ease.expo }}
        >
          FORMA
        </motion.p>

        <div className="mt-10 flex flex-col gap-3 border-t border-ink-muted pt-6 type-label text-taupe sm:flex-row sm:justify-between">
          <span suppressHydrationWarning>© {YEAR} FORMA Interior Studio</span>
          <span>Photography: Pexels (free licence) · Sample projects are concept studies</span>
        </div>
      </div>
    </footer>
  )
}

function FooterCol({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h2 className="type-label text-taupe">{title}</h2>
      <ul className="mt-6 space-y-2 text-sm leading-relaxed">{children}</ul>
    </div>
  )
}
