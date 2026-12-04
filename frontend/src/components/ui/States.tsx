import { clsx } from 'clsx'
import { Button } from '../../design-system/Button'

export function ErrorState({
  title = 'This section could not be loaded.',
  message,
  onRetry,
  className,
}: {
  title?: string
  message?: string
  onRetry?: () => void
  className?: string
}) {
  return (
    <div role="alert" className={clsx('flex flex-col items-start gap-6 border-t border-stone py-12', className)}>
      <p className="type-h3">{title}</p>
      {message && <p className="max-w-xl text-ink-muted">{message}</p>}
      {onRetry && (
        <Button variant="outline" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  )
}

export function EmptyState({ title, body, className }: { title: string; body?: string; className?: string }) {
  return (
    <div className={clsx('border-t border-stone py-16', className)}>
      <p className="type-h3">{title}</p>
      {body && <p className="mt-3 max-w-xl text-ink-muted">{body}</p>}
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={clsx('skeleton', className)} />
}

/** Discreet label for demo content so it is never mistaken for a real commission. */
export function SampleBadge({ className, tone = 'dark' }: { className?: string; tone?: 'dark' | 'light' }) {
  return (
    <span
      title="Sample project created for demonstration — not a completed client commission."
      className={clsx(
        'inline-flex items-center gap-2 type-label !text-[0.625rem]',
        tone === 'dark' ? 'text-ink-muted' : 'text-ivory/80',
        className,
      )}
    >
      <span aria-hidden className={clsx('size-1.5 rounded-full', tone === 'dark' ? 'bg-taupe' : 'bg-ivory/70')} />
      Concept study
    </span>
  )
}
