import { clsx } from 'clsx'
import { LoaderCircle } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { Button } from '../../design-system/Button'
import { ApiError } from '../../lib/api'
import { track } from '../../lib/analytics'
import { useServices, useSubmitEnquiry } from '../../lib/queries'
import { BUDGET_RANGES, INTERIOR_STYLES, PROPERTY_TYPES, TIMELINES, type EnquiryBrief, type EnquiryInput, type EnquiryReceipt } from '../../lib/types'
import { enquirySchema, type EnquiryField, type EnquiryForm as FormValues } from './enquirySchema'
import { ChoiceGroup, FieldShell, TextArea, TextInput } from './Fields'

type Errors = Partial<Record<EnquiryField, string>>

const FIELD_ORDER: EnquiryField[] = [
  'fullName', 'email', 'phone', 'projectLocation', 'propertyType', 'propertySizeSqft',
  'preferredStyle', 'budgetRange', 'timeline', 'description', 'consent',
]

interface Props {
  initialService?: string
  referenceProject?: string
  consultation?: boolean
  onSuccess: (receipt: EnquiryReceipt, brief: EnquiryBrief) => void
}

export function EnquiryForm({ initialService, referenceProject, consultation, onSuccess }: Props) {
  const services = useServices()
  const submit = useSubmitEnquiry()
  const [values, setValues] = useState<FormValues>({
    fullName: '',
    email: '',
    phone: '',
    projectLocation: '',
    propertyType: undefined as unknown as FormValues['propertyType'],
    propertySizeSqft: '' as unknown as number,
    preferredStyle: undefined as unknown as FormValues['preferredStyle'],
    budgetRange: undefined as unknown as string,
    timeline: undefined as unknown as string,
    description: '',
    serviceSlug: initialService,
    referenceProjectSlug: referenceProject,
    consultationRequested: Boolean(consultation),
    consent: false as unknown as true,
    website: '',
  })
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [started, setStarted] = useState(false)

  const serviceName = useMemo(
    () => services.data?.find((s) => s.slug === values.serviceSlug)?.name,
    [services.data, values.serviceSlug],
  )

  const set = <K extends EnquiryField>(key: K, v: FormValues[K]) => {
    setValues((prev) => ({ ...prev, [key]: v }))
    if (errors[key]) validateField(key, { ...values, [key]: v })
  }

  function validateField(key: EnquiryField, vals: FormValues = values) {
    const res = enquirySchema.pick({ [key]: true } as Record<EnquiryField, true>).safeParse(vals)
    setErrors((prev) => ({ ...prev, [key]: res.success ? undefined : res.error.issues[0]?.message }))
  }

  function focusField(key: EnquiryField) {
    const el = document.getElementById(`field-${key}`)
    el?.focus({ preventScroll: true })
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setFormError(null)
    const parsed = enquirySchema.safeParse(values)
    if (!parsed.success) {
      const next: Errors = {}
      for (const issue of parsed.error.issues) {
        const k = issue.path[0] as EnquiryField
        if (!next[k]) next[k] = issue.message
      }
      setErrors(next)
      const first = FIELD_ORDER.find((f) => next[f])
      if (first) focusField(first)
      return
    }
    try {
      const receipt = await submit.mutateAsync(parsed.data as EnquiryInput)
      onSuccess(receipt, {
        style: parsed.data.preferredStyle,
        budget: parsed.data.budgetRange,
        propertyType: parsed.data.propertyType,
        size: Number(parsed.data.propertySizeSqft),
      })
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.fields) {
          const next: Errors = {}
          for (const [k, msgs] of Object.entries(err.fields)) if (msgs?.[0]) next[k as EnquiryField] = msgs[0]
          setErrors(next)
          const first = FIELD_ORDER.find((f) => next[f])
          if (first) focusField(first)
        }
        setFormError(err.message)
      } else {
        setFormError('Something went wrong. Please try again.')
      }
    }
  }

  const pending = submit.isPending
  const err = (k: EnquiryField) => errors[k]

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      onFocusCapture={() => {
        if (!started) {
          setStarted(true)
          track('enquiry_started', { label: values.serviceSlug })
        }
      }}
      aria-describedby="form-required-note"
      className="flex flex-col gap-14"
    >
      {(serviceName || referenceProject) && (
        <div className="flex flex-wrap items-center gap-3 border border-stone px-5 py-4 text-sm">
          <span className="type-label text-ink-muted">Regarding</span>
          {serviceName && <span>{serviceName}</span>}
          {serviceName && referenceProject && <span aria-hidden>·</span>}
          {referenceProject && <span>Inspired by “{referenceProject.replace(/-/g, ' ')}”</span>}
          <button
            type="button"
            className="ml-auto text-xs underline underline-offset-4"
            onClick={() => setValues((v) => ({ ...v, serviceSlug: undefined, referenceProjectSlug: undefined }))}
          >
            Clear
          </button>
        </div>
      )}

      <fieldset className="flex flex-col gap-10">
        <legend className="mb-8 type-h3">About you</legend>
        <div className="grid gap-10 md:grid-cols-2">
          <FieldShell id="field-fullName" label="Full name" required error={err('fullName')} className="md:col-span-2">
            <TextInput id="field-fullName" name="fullName" autoComplete="name" value={values.fullName} invalid={!!err('fullName')}
              onChange={(e) => set('fullName', e.target.value)} onBlur={() => validateField('fullName')} placeholder="Your name" />
          </FieldShell>
          <FieldShell id="field-email" label="Email address" required error={err('email')}>
            <TextInput id="field-email" name="email" type="email" inputMode="email" autoComplete="email" value={values.email} invalid={!!err('email')}
              onChange={(e) => set('email', e.target.value)} onBlur={() => validateField('email')} placeholder="you@example.com" />
          </FieldShell>
          <FieldShell id="field-phone" label="Phone number" required error={err('phone')}>
            <TextInput id="field-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" value={values.phone} invalid={!!err('phone')}
              onChange={(e) => set('phone', e.target.value)} onBlur={() => validateField('phone')} placeholder="+91 98765 43210" />
          </FieldShell>
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-10">
        <legend className="mb-8 type-h3">About the space</legend>
        <div className="grid gap-10 md:grid-cols-2">
          <FieldShell id="field-projectLocation" label="Project location" required error={err('projectLocation')} hint="City and neighbourhood">
            <TextInput id="field-projectLocation" name="projectLocation" autoComplete="address-level2" value={values.projectLocation}
              invalid={!!err('projectLocation')} onChange={(e) => set('projectLocation', e.target.value)} onBlur={() => validateField('projectLocation')}
              placeholder="e.g. Whitefield, Bengaluru" />
          </FieldShell>
          <FieldShell id="field-propertySizeSqft" label="Approximate size (sq ft)" required error={err('propertySizeSqft')}>
            <TextInput id="field-propertySizeSqft" name="propertySizeSqft" type="number" inputMode="numeric" min={50} step={10}
              value={values.propertySizeSqft as unknown as string} invalid={!!err('propertySizeSqft')}
              onChange={(e) => set('propertySizeSqft', e.target.value as unknown as number)} onBlur={() => validateField('propertySizeSqft')}
              placeholder="e.g. 1800" />
          </FieldShell>
          <FieldShell id="field-propertyType" label="Property type" required error={err('propertyType')} className="md:col-span-2">
            <select
              id="field-propertyType"
              name="propertyType"
              value={values.propertyType ?? ''}
              aria-invalid={!!err('propertyType') || undefined}
              aria-describedby={err('propertyType') ? 'field-propertyType-error' : undefined}
              onChange={(e) => set('propertyType', e.target.value as FormValues['propertyType'])}
              onBlur={() => validateField('propertyType')}
              className={clsx(
                'w-full appearance-none border-0 border-b bg-transparent bg-[url(\'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="%23242421" stroke-width="1.2"><path d="m6 9 6 6 6-6"/></svg>\')] bg-[right_0.25rem_center] bg-no-repeat px-0 py-3 pr-8 text-lg font-light outline-none focus:border-charcoal',
                err('propertyType') ? 'border-danger' : 'border-taupe',
                !values.propertyType && 'text-ink-muted',
              )}
            >
              <option value="" disabled>
                Select a property type
              </option>
              {PROPERTY_TYPES.map((p) => (
                <option key={p} value={p} className="text-charcoal">
                  {p}
                </option>
              ))}
            </select>
          </FieldShell>
        </div>
        <ChoiceGroup
          name="preferredStyle"
          legend="Preferred interior style"
          required
          options={INTERIOR_STYLES.map((s) => ({ value: s, label: s }))}
          value={values.preferredStyle}
          onChange={(v) => set('preferredStyle', v as FormValues['preferredStyle'])}
          error={err('preferredStyle')}
          columns="grid-cols-2 md:grid-cols-3 lg:grid-cols-4"
        />
      </fieldset>

      <fieldset className="flex flex-col gap-10">
        <legend className="mb-8 type-h3">Budget & timing</legend>
        <ChoiceGroup
          name="budgetRange"
          legend="Estimated budget"
          required
          options={BUDGET_RANGES}
          value={values.budgetRange}
          onChange={(v) => set('budgetRange', v)}
          error={err('budgetRange')}
        />
        <ChoiceGroup
          name="timeline"
          legend="When would you like to start?"
          required
          options={TIMELINES}
          value={values.timeline}
          onChange={(v) => set('timeline', v)}
          error={err('timeline')}
          columns="grid-cols-2 md:grid-cols-3 lg:grid-cols-5"
        />
      </fieldset>

      <fieldset className="flex flex-col gap-10">
        <legend className="mb-8 type-h3">Tell us more</legend>
        <FieldShell id="field-description" label="Project description" error={err('description')} hint="Rooms involved, how you live, what you love, anything we should know. Optional.">
          <TextArea id="field-description" name="description" value={values.description} invalid={!!err('description')}
            onChange={(e) => set('description', e.target.value)} onBlur={() => validateField('description')} maxLength={3000}
            placeholder="We’re renovating a 3-bedroom apartment and would love a calm, warm palette…" />
        </FieldShell>

        <label className="flex cursor-pointer items-start gap-4">
          <input
            type="checkbox"
            checked={values.consultationRequested}
            onChange={(e) => set('consultationRequested', e.target.checked)}
            className="mt-1 size-4 accent-charcoal"
          />
          <span>
            I’d like to schedule a consultation
            <span className="block text-sm text-ink-muted">A 45-minute conversation with a FORMA designer, in studio or by video call.</span>
          </span>
        </label>

        <div>
          <label className="flex cursor-pointer items-start gap-4" htmlFor="field-consent">
            <input
              id="field-consent"
              type="checkbox"
              checked={values.consent === true}
              aria-invalid={!!err('consent') || undefined}
              aria-describedby={err('consent') ? 'field-consent-error' : undefined}
              onChange={(e) => set('consent', e.target.checked as true)}
              className="mt-1 size-4 accent-charcoal"
            />
            <span>
              I agree that FORMA may store these details and contact me about my project.
              <span aria-hidden className="ml-1 text-olive">*</span>
            </span>
          </label>
          {err('consent') && (
            <p id="field-consent-error" role="alert" className="mt-2 text-sm text-danger">
              {err('consent')}
            </p>
          )}
        </div>

        {/* Honeypot: hidden from people, tempting for bots. */}
        <div aria-hidden className="absolute left-[-10000px] h-px w-px overflow-hidden">
          <label htmlFor="field-website">Website</label>
          <input id="field-website" name="website" tabIndex={-1} autoComplete="off" value={values.website} onChange={(e) => set('website', e.target.value)} />
        </div>
      </fieldset>

      {formError && (
        <div role="alert" className="border border-danger/40 bg-danger/5 px-5 py-4 text-sm text-danger">
          {formError}
        </div>
      )}

      <div className="flex flex-col gap-5 border-t border-stone pt-10 sm:flex-row sm:items-center sm:justify-between">
        <p id="form-required-note" className="text-sm text-ink-muted">
          Fields marked <span className="text-olive">*</span> are required. We reply within one working day.
        </p>
        <Button type="submit" disabled={pending} arrow={!pending} aria-busy={pending}>
          {pending ? (
            <span className="flex items-center gap-3">
              <LoaderCircle className="size-4 animate-spin" strokeWidth={1.5} /> Sending enquiry
            </span>
          ) : (
            'Send enquiry'
          )}
        </Button>
      </div>
    </form>
  )
}
