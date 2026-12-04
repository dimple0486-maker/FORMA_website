import { motion, type HTMLMotionProps } from 'framer-motion'
import { Fragment, useMemo, type CSSProperties, type ElementType, type ReactNode } from 'react'
import { clsx } from 'clsx'
import { duration, ease, viewportOnce } from './motion'

interface RevealProps extends HTMLMotionProps<'div'> {
  delay?: number
  y?: number
  children: ReactNode
}

/** Fade + rise on first scroll into view. */
export function Reveal({ delay = 0, y = 32, children, ...rest }: RevealProps) {
  // Reduced motion is handled globally by <MotionConfig reducedMotion="user">.
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={viewportOnce}
      transition={{ duration: duration.base, ease: ease.out, delay }}
      {...rest}
    >
      {children}
    </motion.div>
  )
}

/**
 * Splits a heading into words that slide up from a mask.
 * Wrap words in *asterisks* to set them in italic, and use "\n" for a forced line break.
 *   <SplitHeading text={"Spaces That\nFeel Like *You.*"} />
 */
interface SplitHeadingProps {
  text: string
  as?: ElementType
  className?: string
  delay?: number
  stagger?: number
  /** Animate immediately on mount (hero) rather than on scroll. */
  immediate?: boolean
}

type Word = { text: string; italic: boolean; index: number; spaceAfter: boolean }

/** Pure parse of `*italic*` / "\n" markup into lines of indexed words. */
function parseHeading(text: string): Word[][] {
  let index = 0
  return text.split('\n').map((line) => {
    const words: Word[] = []
    for (const tok of line.split(/(\*[^*]+\*)/g).filter(Boolean)) {
      const italic = tok.startsWith('*') && tok.endsWith('*')
      const raw = italic ? tok.slice(1, -1) : tok
      const parts = raw.split(/(\s+)/)
      parts.forEach((p, i) => {
        if (!p || /^\s+$/.test(p)) {
          if (p && words.length) words[words.length - 1].spaceAfter = true
          return
        }
        words.push({ text: p, italic, index: index++, spaceAfter: i < parts.length - 1 })
      })
    }
    return words
  })
}

export function SplitHeading({ text, as: Tag = 'h2', className, delay = 0, stagger = 0.06, immediate = false }: SplitHeadingProps) {
  const lines = useMemo(() => parseHeading(text), [text])
  const plain = text.replace(/\*/g, '').replace(/\n/g, ' ')

  // Above the fold: CSS-driven, so the heading is in the static HTML and animates from first paint.
  if (immediate) {
    return (
      <Tag className={className} aria-label={plain}>
        <span aria-hidden className="block">
          {lines.map((words, li) => (
            <span key={li} className="block">
              {words.map((w) => (
                <Fragment key={w.index}>
                  <span className="inline-block overflow-hidden pb-[0.12em] -mb-[0.12em] align-bottom">
                    <span
                      className={clsx('anim-rise inline-block', w.italic && 'italic')}
                      style={{ '--d': `${(delay + w.index * stagger).toFixed(2)}s` } as CSSProperties}
                    >
                      {w.text}
                    </span>
                  </span>
                  {w.spaceAfter && ' '}
                </Fragment>
              ))}
            </span>
          ))}
        </span>
      </Tag>
    )
  }

  const animateProps = { initial: 'hidden', whileInView: 'visible', viewport: viewportOnce }

  return (
    <Tag className={className} aria-label={plain}>
      <motion.span aria-hidden className="block" {...animateProps}>
        {lines.map((words, li) => (
          <span key={li} className="block">
            {words.map((w) => (
              <Fragment key={w.index}>
                <span className="inline-block overflow-hidden pb-[0.12em] -mb-[0.12em] align-bottom">
                  <motion.span
                    className={clsx('inline-block', w.italic && 'italic')}
                    variants={{
                      hidden: { y: '110%' },
                      visible: { y: '0%' },
                    }}
                    transition={{ duration: duration.slow, ease: ease.expo, delay: delay + w.index * stagger }}
                  >
                    {w.text}
                  </motion.span>
                </span>
                {w.spaceAfter && ' '}
              </Fragment>
            ))}
          </span>
        ))}
      </motion.span>
    </Tag>
  )
}

/** Renders `*italic*` markup without animation (for small headings). */
export function Emphasis({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*[^*]+\*)/g).filter(Boolean).map((t, i) =>
        t.startsWith('*') && t.endsWith('*') ? (
          <em key={i} className="italic">
            {t.slice(1, -1)}
          </em>
        ) : (
          <Fragment key={i}>{t}</Fragment>
        ),
      )}
    </>
  )
}
