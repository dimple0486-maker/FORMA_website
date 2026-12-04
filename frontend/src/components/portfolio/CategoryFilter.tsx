import { clsx } from 'clsx'
import { LayoutGroup, motion } from 'framer-motion'
import type { Category } from '../../lib/types'

interface Props {
  categories: Category[]
  active: string | null
  counts?: Record<string, number>
  total?: number
  onChange: (slug: string | null) => void
}

export function CategoryFilter({ categories, active, counts, total, onChange }: Props) {
  const items = [{ slug: null as string | null, name: 'All work' }, ...categories.map((c) => ({ slug: c.slug as string | null, name: c.name }))]
  return (
    <LayoutGroup id="category-filter">
      <div role="tablist" aria-label="Filter projects by category" className="-mx-1 flex gap-x-8 gap-y-3 overflow-x-auto px-1 pb-2 [scrollbar-width:none] md:flex-wrap">
        {items.map((c) => {
          const isActive = active === c.slug
          const count = c.slug ? counts?.[c.slug] : total
          return (
            <button
              key={c.slug ?? 'all'}
              role="tab"
              aria-selected={isActive}
              type="button"
              onClick={() => onChange(c.slug)}
              className={clsx(
                'relative shrink-0 whitespace-nowrap pb-2 type-label transition-colors',
                isActive ? 'text-charcoal' : 'text-ink-muted hover:text-charcoal',
              )}
            >
              {c.name}
              {count !== undefined && <sup className="ml-1 font-display text-[0.8rem] normal-case tracking-normal italic">{count}</sup>}
              {isActive && <motion.span layoutId="filter-underline" className="absolute inset-x-0 bottom-0 h-px bg-charcoal" />}
            </button>
          )
        })}
      </div>
    </LayoutGroup>
  )
}
