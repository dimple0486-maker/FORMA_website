import { clsx } from 'clsx'
import { AnimatePresence, motion } from 'framer-motion'
import { LoaderCircle } from 'lucide-react'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'
import { createPortal } from 'react-dom'
import type { EnquiryStatus, Priority } from './api'
import { PRIORITY_STYLE, STATUS_LABEL, STATUS_STYLE } from './labels'

// ── Buttons ─────────────────────────────────────────────────────────────────
type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'danger'
const btnStyles: Record<BtnVariant, string> = {
  primary: 'bg-charcoal text-ivory hover:bg-olive',
  secondary: 'border border-charcoal/80 text-charcoal hover:bg-charcoal hover:text-ivory',
  ghost: 'text-charcoal hover:bg-sand',
  danger: 'border border-danger/60 text-danger hover:bg-danger hover:text-ivory',
}

export function Btn({
  variant = 'primary',
  loading,
  className,
  children,
  disabled,
  ...rest
}: ComponentPropsWithRef<'button'> & { variant?: BtnVariant; loading?: boolean }) {
  return (
    <button
      className={clsx(
        'inline-flex items-center justify-center gap-2 px-4 py-2.5 text-[0.7rem] font-medium uppercase tracking-[0.14em] transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        btnStyles[variant],
        className,
      )}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading && <LoaderCircle className="size-3.5 animate-spin" />}
      {children}
    </button>
  )
}

// ── Form fields ─────────────────────────────────────────────────────────────
const fieldBase = 'w-full border border-stone bg-white px-3 py-2.5 text-sm outline-none transition-colors focus:border-charcoal aria-[invalid=true]:border-danger'

export function Field({ label, error, hint, children, className, htmlFor }: { label: string; error?: string; hint?: string; children: ReactNode; className?: string; htmlFor?: string }) {
  return (
    <div className={clsx('flex flex-col gap-1.5', className)}>
      <label htmlFor={htmlFor} className="type-label text-ink-muted">
        {label}
      </label>
      {children}
      {error ? <p className="text-xs text-danger" role="alert">{error}</p> : hint ? <p className="text-xs text-ink-muted">{hint}</p> : null}
    </div>
  )
}

export const Input = (p: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={clsx(fieldBase, p.className)} />
export const Textarea = (p: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...p} className={clsx(fieldBase, 'min-h-28 resize-y leading-relaxed', p.className)} />
export const Select = (p: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={clsx(fieldBase, 'pr-8', p.className)} />

export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-4 accent-charcoal" />
      <span className="text-sm">
        {label}
        {hint && <span className="block text-xs text-ink-muted">{hint}</span>}
      </span>
    </label>
  )
}

// ── Layout pieces ───────────────────────────────────────────────────────────
export function PageTitle({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4 border-b border-stone pb-6 md:flex-row md:items-end md:justify-between">
      <div>
        <h1 className="font-display text-4xl font-light leading-tight md:text-5xl">{title}</h1>
        {subtitle && <p className="mt-2 text-sm text-ink-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

export function Panel({ title, actions, children, className }: { title?: string; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={clsx('border border-stone bg-white', className)}>
      {(title || actions) && (
        <header className="flex items-center justify-between gap-4 border-b border-stone px-5 py-3.5">
          {title && <h2 className="type-label">{title}</h2>}
          {actions}
        </header>
      )}
      <div className="p-5">{children}</div>
    </section>
  )
}

export function Stat({ label, value, hint, tone = 'default' }: { label: string; value: ReactNode; hint?: string; tone?: 'default' | 'dark' | 'olive' }) {
  return (
    <div className={clsx('flex flex-col gap-3 border p-5', tone === 'dark' ? 'border-charcoal bg-charcoal text-ivory' : tone === 'olive' ? 'border-olive bg-olive text-ivory' : 'border-stone bg-white')}>
      <span className={clsx('type-label', tone === 'default' ? 'text-ink-muted' : 'text-ivory/85')}>{label}</span>
      <span className="text-5xl font-light leading-none tracking-tight tabular-nums">{value}</span>
      {hint && <span className={clsx('text-xs', tone === 'default' ? 'text-ink-muted' : 'text-ivory/85')}>{hint}</span>}
    </div>
  )
}

export function StatusBadge({ status }: { status: EnquiryStatus }) {
  return <span className={clsx('inline-block whitespace-nowrap px-2 py-1 text-[0.65rem] font-medium uppercase tracking-[0.1em]', STATUS_STYLE[status])}>{STATUS_LABEL[status]}</span>
}

export function PriorityTag({ priority, score }: { priority: Priority | null; score?: number | null }) {
  if (!priority) return <span className="text-xs text-ink-muted" title="Not yet scored by the intelligence service">Unscored</span>
  return (
    <span className={clsx('inline-flex items-center gap-1.5 text-xs font-medium capitalize', PRIORITY_STYLE[priority])}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {priority}
      {score !== undefined && score !== null && <span className="font-normal text-ink-muted">· {score}</span>}
    </span>
  )
}

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center gap-3 py-10 text-sm text-ink-muted">
      <LoaderCircle className="size-4 animate-spin" /> {label}
    </div>
  )
}

export function ErrorBox({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 border border-danger/40 bg-danger/5 p-5 text-sm text-danger">
      {(error as Error)?.message ?? 'Something went wrong.'}
      {onRetry && (
        <Btn variant="secondary" onClick={onRetry}>
          Retry
        </Btn>
      )}
    </div>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="border border-dashed border-stone px-6 py-12 text-center text-sm text-ink-muted">{children}</div>
}

// ── Toasts ──────────────────────────────────────────────────────────────────
type Toast = { id: number; message: string; tone: 'ok' | 'error' }
const ToastCtx = createContext<(message: string, tone?: 'ok' | 'error') => void>(() => undefined)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const push = useCallback((message: string, tone: 'ok' | 'error' = 'ok') => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t, { id, message, tone }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200)
  }, [])
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div aria-live="polite" className="fixed bottom-5 right-5 z-[90] flex flex-col gap-2">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className={clsx('max-w-sm px-4 py-3 text-sm shadow-lg', t.tone === 'ok' ? 'bg-charcoal text-ivory' : 'bg-danger text-ivory')}
            >
              {t.message}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastCtx.Provider>
  )
}
export const useToast = () => useContext(ToastCtx)

// ── Confirm dialog ──────────────────────────────────────────────────────────
export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel = 'Delete',
  onConfirm,
  onClose,
  loading,
}: {
  open: boolean
  title: string
  body?: ReactNode
  confirmLabel?: string
  onConfirm: () => void
  onClose: () => void
  loading?: boolean
}) {
  const cancelRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    cancelRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[85] flex items-center justify-center bg-charcoal/50 p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            className="w-full max-w-md bg-ivory p-6"
            initial={{ y: 16 }}
            animate={{ y: 0 }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="confirm-title" className="font-display text-2xl">
              {title}
            </h2>
            {body && <div className="mt-3 text-sm text-ink-muted">{body}</div>}
            <div className="mt-6 flex justify-end gap-2">
              <Btn ref={cancelRef} variant="ghost" onClick={onClose}>
                Cancel
              </Btn>
              <Btn variant="danger" onClick={onConfirm} loading={loading}>
                {confirmLabel}
              </Btn>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

/** Maps ApiError.fields to a flat record of first messages. */
export function fieldErrors(err: unknown): Record<string, string> {
  const f = (err as { fields?: Record<string, string[] | undefined> })?.fields
  if (!f) return {}
  return Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v?.[0] ?? '']))
}
