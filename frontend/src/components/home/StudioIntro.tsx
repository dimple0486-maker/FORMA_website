import { images, stats } from '../../content/site'
import { ButtonLink } from '../../design-system/Button'
import { Picture } from '../../design-system/Picture'
import { Reveal, SplitHeading } from '../../design-system/Reveal'
import { SectionLabel } from '../../design-system/SectionLabel'

export function StudioIntro() {
  return (
    <section className="container-forma py-28 md:py-40" aria-labelledby="studio-intro-heading">
      <div className="grid gap-y-10 lg:grid-cols-12 lg:gap-x-6">
        <div className="lg:col-span-4">
          <SectionLabel index="01" title="The Studio" />
        </div>
        <SplitHeading
          as="h2"
          text={'We design interiors that feel inevitable — calm, tactile and *entirely yours.*'}
          className="type-h1 lg:col-span-8"
          stagger={0.035}
        />
      </div>

      <div className="mt-20 grid items-end gap-y-14 md:mt-28 lg:grid-cols-12 lg:gap-x-6">
        <Picture
          src={images.intro}
          alt="Ceramic vase on a stone plinth beside sheer linen curtains"
          aspect="aspect-[4/5]"
          sizes="(min-width: 1024px) 30vw, 100vw"
          className="lg:col-span-4"
          parallax
        />
        <div className="flex flex-col gap-14 lg:col-span-7 lg:col-start-6">
          <Reveal>
            <p className="type-lead max-w-2xl">
              Founded in Bengaluru, FORMA works at the meeting point of architecture and interior design. We begin with how you live —
              light, ritual, routine — and build outward into plan, material and object. Every project is drawn, detailed and delivered
              by one studio team.
            </p>
          </Reveal>
          <dl className="grid grid-cols-3 gap-4 md:gap-6">
            {stats.map((s, i) => (
              <Reveal key={s.label} delay={i * 0.1} className="hairline-t pt-6">
                <dt className="sr-only">{s.label}</dt>
                <dd className="type-display-l !leading-none !text-[clamp(2.75rem,2rem+3vw,5.5rem)]">{s.value}</dd>
                <dd className="mt-4 type-label text-ink-muted">{s.label}</dd>
              </Reveal>
            ))}
          </dl>
          <Reveal>
            <ButtonLink to="/about" variant="text">
              About the studio
            </ButtonLink>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
