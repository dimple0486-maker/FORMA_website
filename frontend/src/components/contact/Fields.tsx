import { clsx } from 'clsx'
import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react'

interface FieldShellProps {
  id: string
  label: string
  required?: boolean
  error?: string
  hint?: string
  children: ReactNode
  className?: string
}

export function FieldShell({ id, label, required, error, hint, children, className }: FieldShellProps) {
  return (
    <div className={clsx('flex flex-col', className)}>
      <label htmlFor={id} className="type-label text-ink-muted">
        {label}
        {required && <span aria-hidden className="ml-1 text-olive">*</span>}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-2 text-xs text-ink-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  )
}

const inputBase =
  'w-full border-0 border-b bg-transparent px-0 pt-3 pb-3 text-lg font-light outline-none transition-colors placeholder:text-taupe-ink/80 focus:border-charcoal focus-visible:outline-none'

export function TextInput({
  id,
  invalid,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { id: string; invalid?: boolean }) {
  return (
    <input
      id={id}
      aria-invalid={invalid || undefined}
      aria-describedby={invalid ? `${id}-error` : `${id}-hint`}
      className={clsx(inputBase, invalid ? 'border-danger' : 'border-taupe')}
      {...rest}
    />
  )
}

export function TextArea({
  id,
  invalid,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { id: string; invalid?: boolean }) {
  return (
    <textarea
      id={id}
      aria-invalid={invalid || undefined}
      aria-describedby={invalid ? `${id}-error` : `${id}-hint`}
      className={clsx(inputBase, 'min-h-36 resize-y', invalid ? 'border-danger' : 'border-taupe')}
      {...rest}
    />
  )
}

interface ChoiceGroupProps {
  name: string
  legend: string
  options: readonly { value: string; label: string }[]
  value: string | undefined
  onChange: (v: string) => void
  error?: string
  required?: boolean
  columns?: string
}

/** Radio group styled as selectable tiles. */
export function ChoiceGroup({ name, legend, options, value, onChange, error, required, columns = 'grid-cols-2 md:grid-cols-3' }: ChoiceGroupProps) {
  const id = `field-${name}`
  return (
    <fieldset id={id} aria-invalid={Boolean(error) || undefined} aria-describedby={error ? `${id}-error` : undefined} tabIndex={-1}>
      <legend className="type-label text-ink-muted">
        {legend}
        {required && <span aria-hidden className="ml-1 text-olive">*</span>}
      </legend>
      <div className={clsx('mt-4 grid gap-2', columns)}>
        {options.map((o) => {
          const checked = value === o.value
          return (
            <label
              key={o.value}
              className={clsx(
                'flex cursor-pointer items-center gap-3 border px-4 py-3.5 text-sm transition-colors duration-300 has-[:focus-visible]:outline has-[:focus-visible]:outline-1 has-[:focus-visible]:outline-offset-2',
                checked ? 'border-charcoal bg-charcoal text-ivory' : 'border-stone hover:border-charcoal',
              )}
            >
              <input type="radio" name={name} value={o.value} checked={checked} onChange={() => onChange(o.value)} className="sr-only" />
              <span aria-hidden className={clsx('size-2 shrink-0 rounded-full border', checked ? 'border-ivory bg-ivory' : 'border-taupe')} />
              {o.label}
            </label>
          )
        })}
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </fieldset>
  )
}
