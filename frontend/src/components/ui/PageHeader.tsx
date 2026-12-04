import type { CSSProperties, ReactNode } from 'react'
import { SplitHeading } from '../../design-system/Reveal'

interface Props {
  eyebrow: string
  title: string
  intro?: ReactNode
  aside?: ReactNode
}

/**
 * Editorial page opening for inner pages (solid header).
 * Entrances are CSS-driven so the prerendered HTML is visible from first paint.
 */
export function PageHeader({ eyebrow, title, intro, aside }: Props) {
  return (
    <header className="container-forma pt-36 pb-16 md:pt-48 md:pb-24">
      <p className="anim-fade-up type-label text-olive" style={{ '--d': '0.2s' } as CSSProperties}>
        {eyebrow}
      </p>
      <div className="mt-8 grid gap-10 lg:grid-cols-12 lg:items-end lg:gap-x-6">
        <SplitHeading as="h1" immediate delay={0.25} text={title} className="type-display-l lg:col-span-8" />
        {(intro || aside) && (
          <div className="anim-fade-up flex flex-col gap-6 lg:col-span-4 lg:pb-3" style={{ '--d': '0.35s' } as CSSProperties}>
            {intro && <div className="type-lead text-ink-muted">{intro}</div>}
            {aside}
          </div>
        )}
      </div>
    </header>
  )
}
