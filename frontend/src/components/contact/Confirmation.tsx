import { motion } from 'framer-motion'
import { Check } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { ButtonLink } from '../../design-system/Button'
import { ease } from '../../design-system/motion'
import { SplitHeading } from '../../design-system/Reveal'
import { imageUrl } from '../../lib/image'
import { useRecommendations } from '../../lib/queries'
import type { EnquiryBrief, EnquiryReceipt } from '../../lib/types'
import { Link } from 'react-router-dom'

const nextSteps = [
  { title: 'We review your brief', body: 'A designer reads your enquiry in full and checks fit, scope and availability.' },
  { title: 'We call you', body: 'Within one working day we’ll call or email to discuss your space and answer questions.' },
  { title: 'Discovery consultation', body: 'If we’re a good match, we schedule a consultation at your site or our studio.' },
]

export function Confirmation({ receipt, brief }: { receipt: EnquiryReceipt; brief: EnquiryBrief | null }) {
  const recs = useRecommendations(brief)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.focus()
  }, [])
  const first = receipt.fullName.split(' ')[0]

  return (
    <div ref={ref} tabIndex={-1} className="outline-none" aria-live="polite">
      <motion.div
        className="flex size-16 items-center justify-center rounded-full bg-olive text-ivory"
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ duration: 0.6, ease: ease.expo }}
      >
        <Check strokeWidth={1.25} className="size-7" />
      </motion.div>

      <p className="mt-10 type-label text-olive">Enquiry received</p>
      <SplitHeading as="h2" immediate delay={0.2} text={`Thank you, *${first}.*`} className="mt-5 type-display-l" />
      <motion.p
        className="mt-8 max-w-xl type-lead text-ink-muted"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.7, duration: 0.8 }}
      >
        Your project enquiry has been saved. A confirmation has been sent to <span className="text-charcoal">{receipt.email}</span> if
        email delivery is configured for the studio.
      </motion.p>

      <motion.div
        className="mt-12 inline-flex flex-col gap-2 border border-charcoal px-8 py-6"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.9, duration: 0.8 }}
      >
        <span className="type-label text-ink-muted">Your enquiry reference</span>
        <span className="font-display text-4xl tracking-wide" data-testid="enquiry-reference">
          {receipt.reference}
        </span>
        <span className="text-xs text-ink-muted">Please quote this reference in any correspondence.</span>
      </motion.div>

      <ol className="mt-16 grid gap-6 md:grid-cols-3">
        {nextSteps.map((s, i) => (
          <motion.li
            key={s.title}
            className="border-t border-stone pt-5"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 1.1 + i * 0.1, duration: 0.7 }}
          >
            <span className="type-index text-olive">{String(i + 1).padStart(2, '0')}</span>
            <h3 className="mt-2 type-h3">{s.title}</h3>
            <p className="mt-2 text-sm text-ink-muted">{s.body}</p>
          </motion.li>
        ))}
      </ol>

      {recs.data?.available && recs.data.projects.length > 0 && (
        <motion.section
          className="mt-24 border-t border-stone pt-12"
          aria-labelledby="recs-heading"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.3, duration: 0.8 }}
        >
          <p className="type-label text-olive">While you wait</p>
          <h3 id="recs-heading" className="mt-4 type-h2">
            Projects you may like
          </h3>
          {recs.data.styles.length > 0 && (
            <p className="mt-4 max-w-2xl text-ink-muted">
              Based on your brief, we’d explore{' '}
              {recs.data.styles.map((s, i) => (
                <span key={s.style}>
                  <em className="font-display text-lg text-charcoal">{s.style}</em>
                  {i < recs.data!.styles.length - 2 ? ', ' : i === recs.data!.styles.length - 2 ? ' and ' : ''}
                </span>
              ))}{' '}
              directions together.
            </p>
          )}
          <ul className="mt-10 grid gap-6 md:grid-cols-3">
            {recs.data.projects.map((p) => (
              <li key={p.slug}>
                <Link to={`/portfolio/${p.slug}`} className="group block">
                  <div className="aspect-[4/5] overflow-hidden bg-sand">
                    {p.coverImage && (
                      <img
                        src={imageUrl(p.coverImage.url, 768)}
                        alt={p.coverImage.alt}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-[1200ms] ease-out-soft group-hover:scale-[1.04]"
                      />
                    )}
                  </div>
                  <h4 className="mt-4 type-h3 group-hover:italic">{p.title}</h4>
                  <p className="mt-1 type-label text-ink-muted">
                    {p.category} · {p.location.split(',')[0]}
                  </p>
                  <p className="mt-2 text-sm text-ink-muted">{p.reason}</p>
                </Link>
              </li>
            ))}
          </ul>
        </motion.section>
      )}

      <div className="mt-14 flex flex-wrap gap-6">
        <ButtonLink to="/portfolio" variant="primary">
          Explore our work
        </ButtonLink>
        <ButtonLink to="/" variant="text">
          Back to home
        </ButtonLink>
      </div>
    </div>
  )
}
