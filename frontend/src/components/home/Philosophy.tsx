import { images, principles } from '../../content/site'
import { Picture } from '../../design-system/Picture'
import { Reveal, SplitHeading } from '../../design-system/Reveal'
import { SectionLabel } from '../../design-system/SectionLabel'

export function Philosophy() {
  return (
    <section className="bg-white py-28 md:py-40" aria-labelledby="philosophy-heading">
      <div className="container-forma grid items-center gap-y-16 lg:grid-cols-12 lg:gap-x-6">
        <Picture
          src={images.philosophyArch}
          alt="Leather armchair beneath a carved plaster arch and circular niche"
          aspect="aspect-[5/7]"
          sizes="(min-width: 1024px) 38vw, 100vw"
          className="rounded-t-[999px] lg:col-span-5"
          parallax
        />
        <div className="flex flex-col gap-12 lg:col-span-6 lg:col-start-7">
          <SectionLabel index="03" title="Our Philosophy" />
          <SplitHeading as="h2" text={'*Restraint is a form of generosity.*'} className="type-h1" />
          <ul className="flex flex-col">
            {principles.map((p, i) => (
              <li key={p.title} className="border-t border-stone">
                <Reveal delay={i * 0.08} className="grid grid-cols-[3rem_1fr] py-7">
                  <span className="type-index text-olive">{p.n}</span>
                  <div>
                    <h3 className="type-h3">{p.title}</h3>
                    <p className="mt-2 max-w-md text-ink-muted">{p.body}</p>
                  </div>
                </Reveal>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
