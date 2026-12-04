import { Seo } from '../components/layout/Seo'
import { ButtonLink } from '../design-system/Button'
import { SplitHeading } from '../design-system/Reveal'

export default function NotFoundPage() {
  return (
    <section className="container-forma flex min-h-[80vh] flex-col justify-center gap-10 pt-36 pb-24">
      <Seo title="Page not found" />
      <meta name="robots" content="noindex" />
      <p className="type-label text-olive">404</p>
      <SplitHeading as="h1" immediate text={'This room\n*doesn’t exist.*'} className="type-display-l" />
      <p className="max-w-md text-ink-muted">The page you were looking for may have moved, or the link may be incorrect.</p>
      <div className="flex flex-wrap gap-6">
        <ButtonLink to="/">Return home</ButtonLink>
        <ButtonLink to="/portfolio" variant="text">
          View the portfolio
        </ButtonLink>
      </div>
    </section>
  )
}
