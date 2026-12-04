import { ButtonAnchor, ButtonLink } from '../../design-system/Button'
import { Reveal, SplitHeading } from '../../design-system/Reveal'
import { SectionLabel } from '../../design-system/SectionLabel'
import { usePublicConfig } from '../../lib/queries'
import { whatsappLink } from '../../lib/whatsapp'

export function CtaSection({ index = '07' }: { index?: string }) {
  const { data } = usePublicConfig()
  const wa = whatsappLink(data?.whatsappNumber, 'Hello FORMA, I would like to discuss a project.')
  return (
    <section className="bg-olive py-28 text-ivory md:py-40" aria-labelledby="cta-heading">
      <div className="container-forma flex flex-col gap-12">
        <SectionLabel index={index} title="Begin" tone="light" />
        <SplitHeading as="h2" text={'Let’s shape a space\nthat *feels like you.*'} className="type-display-l max-w-6xl" />
        <Reveal className="flex flex-wrap items-center gap-x-8 gap-y-5">
          <ButtonLink to="/contact" variant="primary" tone="light">
            Start your project
          </ButtonLink>
          <ButtonLink to="/contact?intent=consultation" variant="outline" tone="light">
            Schedule a consultation
          </ButtonLink>
          {wa && (
            <ButtonAnchor href={wa} target="_blank" rel="noopener noreferrer" variant="text" tone="light">
              WhatsApp the studio
            </ButtonAnchor>
          )}
        </Reveal>
      </div>
    </section>
  )
}
