import { CtaSection } from '../components/home/CtaSection'
import { Seo } from '../components/layout/Seo'
import { PageHeader } from '../components/ui/PageHeader'
import { approach, images, principles, processSteps, reasons, story, team, values } from '../content/site'
import { ButtonLink } from '../design-system/Button'
import { Picture } from '../design-system/Picture'
import { Reveal, SplitHeading } from '../design-system/Reveal'
import { SectionLabel } from '../design-system/SectionLabel'

export default function AboutPage() {
  return (
    <>
      <Seo
        title="The Studio"
        description="FORMA is a Bengaluru-based interior architecture studio. Our philosophy, story, approach, values and team."
      />
      <PageHeader
        eyebrow="The Studio"
        title={'Quiet rooms,\n*carefully made.*'}
        intro="An interior architecture practice of architects, designers, visualisers and site managers — small by choice, meticulous by habit."
      />

      {/* Wide studio image */}
      <div className="container-forma">
        <Picture src={images.studioDuo} alt="FORMA's founding partners in the arched white studio" aspect="aspect-[16/9]" sizes="100vw" parallax priority />
      </div>

      {/* Philosophy */}
      <section className="container-forma grid gap-y-12 py-28 md:py-40 lg:grid-cols-12 lg:gap-x-6">
        <div className="lg:col-span-4">
          <SectionLabel index="01" title="Philosophy" />
        </div>
        <div className="lg:col-span-8">
          <SplitHeading as="h2" text={'We believe a home should feel *inevitable* — as if it could not have been any other way.'} className="type-h1" stagger={0.03} />
          <div className="mt-16 grid gap-10 md:grid-cols-3">
            {principles.map((p, i) => (
              <Reveal key={p.title} delay={i * 0.1} className="border-t border-stone pt-6">
                <span className="type-index text-olive">{p.n}</span>
                <h3 className="mt-3 type-h3">{p.title}</h3>
                <p className="mt-3 text-ink-muted">{p.body}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Story — asymmetric */}
      <section className="bg-white py-28 md:py-40">
        <div className="container-forma grid gap-y-14 lg:grid-cols-12 lg:gap-x-6">
          <div className="flex flex-col gap-10 lg:col-span-5">
            <SectionLabel index="02" title="Our Story" />
            <SplitHeading as="h2" text="From a garage in *Indiranagar*" className="type-h1" />
            {story.map((p, i) => (
              <Reveal key={i} delay={i * 0.1}>
                <p className="type-lead text-ink-muted">{p}</p>
              </Reveal>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-4 md:gap-6 lg:col-span-6 lg:col-start-7">
            <Picture src={images.studioWork} alt="Designers reviewing material samples at the studio table" aspect="aspect-[3/4]" sizes="(min-width:1024px) 24vw, 50vw" className="mt-24" />
            <Picture src={images.swatches} alt="Fan of stone and laminate samples" aspect="aspect-[3/4]" sizes="(min-width:1024px) 24vw, 50vw" />
          </div>
        </div>
      </section>

      {/* Approach */}
      <section className="container-forma py-28 md:py-40">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-x-6">
          <div className="flex flex-col gap-8 lg:col-span-6">
            <SectionLabel index="03" title="Design Approach" />
            <SplitHeading as="h2" text="Three habits behind *every* FORMA interior" className="type-h1" />
          </div>
        </div>
        <ol className="mt-16 grid gap-px bg-stone md:grid-cols-3">
          {approach.map((a, i) => (
            <li key={a.title} className="bg-ivory">
              <Reveal delay={i * 0.1} className="flex h-full flex-col gap-6 py-10 pr-8 md:py-12">
                <span className="font-display text-6xl font-light text-taupe-ink">{String(i + 1).padStart(2, '0')}</span>
                <h3 className="type-h3">{a.title}</h3>
                <p className="text-ink-muted">{a.body}</p>
              </Reveal>
            </li>
          ))}
        </ol>
      </section>

      {/* Creative process summary */}
      <section className="bg-charcoal py-28 text-ivory md:py-40">
        <div className="container-forma grid gap-y-14 lg:grid-cols-12 lg:gap-x-6">
          <div className="flex flex-col gap-8 lg:col-span-5">
            <SectionLabel index="04" title="Creative Process" tone="light" />
            <SplitHeading as="h2" text="Seven considered *stages*" className="type-h1" />
            <Reveal>
              <p className="text-stone">A clear path from first conversation to styled handover — so you always know what happens next.</p>
            </Reveal>
            <Reveal>
              <ButtonLink to="/process" variant="text" tone="light">
                See the full process
              </ButtonLink>
            </Reveal>
          </div>
          <ol className="lg:col-span-6 lg:col-start-7">
            {processSteps.map((s, i) => (
              <li key={s.n} className="border-t border-ink-muted">
                <Reveal delay={i * 0.05} y={12} className="flex items-baseline gap-6 py-5">
                  <span className="type-index text-taupe">{s.n}</span>
                  <span className="type-h3">{s.title}</span>
                  <span className="ml-auto hidden type-label text-taupe sm:block">{s.duration}</span>
                </Reveal>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Values */}
      <section className="container-forma py-28 md:py-40">
        <div className="flex flex-col gap-8">
          <SectionLabel index="05" title="Studio Values" />
          <SplitHeading as="h2" text="What we *hold to*" className="type-h1" />
        </div>
        <div className="mt-16 grid gap-x-6 gap-y-12 md:grid-cols-2 lg:grid-cols-4">
          {values.map((v, i) => (
            <Reveal key={v.title} delay={i * 0.08} className="border-t border-charcoal pt-6">
              <h3 className="type-h2">{v.title}</h3>
              <p className="mt-4 text-ink-muted">{v.body}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Team */}
      <section className="bg-white py-28 md:py-40" aria-labelledby="team-heading">
        <div className="container-forma">
          <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
            <div className="flex flex-col gap-8">
              <SectionLabel index="06" title="The Team" />
              <SplitHeading as="h2" text="The people who *hold the pencil*" className="type-h1 max-w-3xl" />
            </div>
          </div>
          <ul className="mt-16 grid grid-cols-2 gap-x-4 gap-y-12 md:gap-x-6 lg:grid-cols-4">
            {team.map((m, i) => (
              <li key={m.name} className={i % 2 === 1 ? 'lg:mt-20' : ''}>
                <Picture src={m.image} alt={`Portrait of ${m.name}`} aspect="aspect-[3/4]" sizes="(min-width:1024px) 24vw, 50vw" imgClassName="grayscale" />
                <Reveal y={12} className="mt-5">
                  <h3 className="type-h3">{m.name}</h3>
                  <p className="mt-1 type-label text-ink-muted">{m.role}</p>
                </Reveal>
              </li>
            ))}
          </ul>
          <p className="mt-12 text-xs text-ink-muted">Team portraits are illustrative placeholders.</p>
        </div>
      </section>

      {/* Why FORMA */}
      <section className="container-forma grid gap-y-14 py-28 md:py-40 lg:grid-cols-12 lg:gap-x-6">
        <div className="flex flex-col gap-8 lg:col-span-5">
          <SectionLabel index="07" title="Why FORMA" />
          <SplitHeading as="h2" text="Design you can *trust* to be delivered" className="type-h1" />
          <Picture src={images.materials} alt="Material board with stone, timber and fabric samples" aspect="aspect-[4/3]" sizes="(min-width:1024px) 38vw, 100vw" className="mt-6" />
        </div>
        <ul className="self-end lg:col-span-6 lg:col-start-7">
          {reasons.map((r, i) => (
            <li key={r.title} className="border-t border-stone">
              <Reveal delay={i * 0.08} className="grid grid-cols-[3rem_1fr] py-8">
                <span className="type-index text-olive">{String(i + 1).padStart(2, '0')}</span>
                <div>
                  <h3 className="type-h3">{r.title}</h3>
                  <p className="mt-2 text-ink-muted">{r.body}</p>
                </div>
              </Reveal>
            </li>
          ))}
        </ul>
      </section>

      <CtaSection index="08" />
    </>
  )
}
