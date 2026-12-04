import { CtaSection } from '../components/home/CtaSection'
import { FeaturedProject } from '../components/home/FeaturedProject'
import { Hero } from '../components/home/Hero'
import { Philosophy } from '../components/home/Philosophy'
import { SelectedWork } from '../components/home/SelectedWork'
import { ServicesOverview } from '../components/home/ServicesOverview'
import { StudioIntro } from '../components/home/StudioIntro'
import { Testimonials } from '../components/home/Testimonials'
import { useOverlayHeader } from '../components/layout/HeaderTheme'
import { Seo } from '../components/layout/Seo'
import { useProjects } from '../lib/queries'
import { SITE_URL } from '../lib/site'

export default function HomePage() {
  useOverlayHeader()
  const all = useProjects()
  const featured = useProjects({ featured: true })

  // The spotlight is the last featured project; Selected Work shows the next four others.
  const spotlight = featured.data?.at(-1)
  const selected = all.data?.filter((p) => p.id !== spotlight?.id)
  const ordered = selected
    ? [...selected.filter((p) => p.featured), ...selected.filter((p) => !p.featured)]
    : undefined

  return (
    <>
      <Seo />
      <script type="application/ld+json">
        {JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'ProfessionalService',
          name: 'FORMA — Interior Studio',
          description: 'Interior architecture and design studio for homes, villas, workplaces and hospitality.',
          url: SITE_URL || undefined,
          address: { '@type': 'PostalAddress', streetAddress: '42, 2nd Cross, Indiranagar', addressLocality: 'Bengaluru', postalCode: '560038', addressCountry: 'IN' },
          areaServed: 'India',
          knowsAbout: ['Interior design', 'Interior architecture', 'Space planning', '3D visualization', 'Turnkey interiors'],
        })}
      </script>
      <Hero />
      <StudioIntro />
      <SelectedWork projects={ordered} loading={all.isLoading} error={all.isError} onRetry={() => all.refetch()} />
      <Philosophy />
      <ServicesOverview />
      {!featured.isError && <FeaturedProject project={spotlight} />}
      <Testimonials />
      <CtaSection />
    </>
  )
}
