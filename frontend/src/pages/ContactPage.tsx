import { useLenis } from 'lenis/react'
import { Mail, MapPin, MessageCircle, Phone } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Confirmation } from '../components/contact/Confirmation'
import { EnquiryForm } from '../components/contact/EnquiryForm'
import { Seo } from '../components/layout/Seo'
import { PageHeader } from '../components/ui/PageHeader'
import { images, studio } from '../content/site'
import { Picture } from '../design-system/Picture'
import { usePublicConfig } from '../lib/queries'
import type { EnquiryBrief, EnquiryReceipt } from '../lib/types'
import { whatsappLink } from '../lib/whatsapp'

export default function ContactPage() {
  const [params] = useSearchParams()
  const [receipt, setReceipt] = useState<EnquiryReceipt | null>(null)
  const [brief, setBrief] = useState<EnquiryBrief | null>(null)
  const lenis = useLenis()
  const { data: config } = usePublicConfig()
  const wa = whatsappLink(config?.whatsappNumber, 'Hello FORMA, I would like to discuss a project.')
  const consultation = params.get('intent') === 'consultation'

  const onSuccess = (r: EnquiryReceipt, b: EnquiryBrief) => {
    setReceipt(r)
    setBrief(b)
    if (lenis) lenis.scrollTo(0, { duration: 1 })
    else window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <>
      <Seo
        title={consultation ? 'Schedule a Consultation' : 'Start Your Project'}
        description="Tell FORMA about your home, villa, workplace or hospitality project. We reply within one working day."
      />
      {receipt ? (
        <section className="container-forma pt-36 pb-28 md:pt-48 md:pb-40">
          <Confirmation receipt={receipt} brief={brief} />
        </section>
      ) : (
        <>
          <PageHeader
            eyebrow={consultation ? 'Schedule a Consultation' : 'Project Enquiry'}
            title={'Tell us about\nyour *space.*'}
            intro="Share a few details and a designer will be in touch within one working day. There’s no obligation and no fee for an initial conversation."
          />
          <section className="container-forma grid gap-y-20 pb-28 md:pb-40 lg:grid-cols-12 lg:gap-x-6">
            <div className="lg:col-span-7">
              <EnquiryForm
                initialService={params.get('service') ?? undefined}
                referenceProject={params.get('project') ?? undefined}
                consultation={consultation}
                onSuccess={onSuccess}
              />
            </div>
            <aside className="flex flex-col gap-10 lg:col-span-4 lg:col-start-9" aria-label="Studio contact details">
              <Picture src={images.contact} alt="Carved plaster display niches in a white interior" aspect="aspect-[4/5]" sizes="(min-width:1024px) 30vw, 100vw" />
              <div className="flex flex-col gap-6 lg:sticky lg:top-32">
                <h2 className="type-h3">Visit or write to the studio</h2>
                <ul className="flex flex-col gap-4 text-sm">
                  <li className="flex gap-4">
                    <MapPin strokeWidth={1.25} className="mt-0.5 size-4 shrink-0" />
                    <span>
                      {studio.address.join(', ')}
                      <span className="block text-ink-muted">{studio.hours} · by appointment</span>
                    </span>
                  </li>
                  {config?.email && (
                    <li className="flex gap-4">
                      <Mail strokeWidth={1.25} className="mt-0.5 size-4 shrink-0" />
                      <a href={`mailto:${config.email}`} className="underline-offset-4 hover:underline">
                        {config.email}
                      </a>
                    </li>
                  )}
                  {config?.phone && (
                    <li className="flex gap-4">
                      <Phone strokeWidth={1.25} className="mt-0.5 size-4 shrink-0" />
                      <a href={`tel:${config.phone.replace(/\s/g, '')}`} className="underline-offset-4 hover:underline">
                        {config.phone}
                      </a>
                    </li>
                  )}
                  {wa && (
                    <li className="flex gap-4">
                      <MessageCircle strokeWidth={1.25} className="mt-0.5 size-4 shrink-0" />
                      <a href={wa} target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:underline">
                        Message us on WhatsApp
                      </a>
                    </li>
                  )}
                </ul>
              </div>
            </aside>
          </section>
        </>
      )}
    </>
  )
}
