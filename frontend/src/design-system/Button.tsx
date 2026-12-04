import { clsx } from 'clsx'
import { ArrowRight } from 'lucide-react'
import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router-dom'

export type ButtonVariant = 'primary' | 'outline' | 'text'
/** `dark` = charcoal on light backgrounds; `light` = ivory on dark/photographic backgrounds. */
export type ButtonTone = 'dark' | 'light'

interface StyleProps {
  variant?: ButtonVariant
  tone?: ButtonTone
  arrow?: boolean
  className?: string
  children: ReactNode
}

const base =
  'group relative inline-flex items-center gap-4 type-label text-left sm:whitespace-nowrap transition-colors duration-500 ease-out-soft disabled:cursor-not-allowed disabled:opacity-50'

const styles: Record<ButtonVariant, Record<ButtonTone, string>> = {
  primary: {
    dark: 'bg-charcoal text-ivory px-8 py-5 hover:bg-olive',
    light: 'bg-ivory text-charcoal px-8 py-5 hover:bg-white',
  },
  outline: {
    dark: 'border border-charcoal text-charcoal px-8 py-5 hover:bg-charcoal hover:text-ivory',
    light: 'border border-ivory/80 text-ivory px-8 py-5 hover:bg-ivory hover:text-charcoal',
  },
  text: {
    dark: 'text-charcoal pb-1.5',
    light: 'text-ivory pb-1.5',
  },
}

function Inner({ variant, arrow, children }: { variant: ButtonVariant; arrow: boolean; children: ReactNode }) {
  return (
    <>
      <span className="min-w-0">{children}</span>
      {arrow && (
        <ArrowRight
          aria-hidden
          strokeWidth={1}
          className="size-4 shrink-0 transition-transform duration-500 ease-out-soft group-hover:translate-x-1"
        />
      )}
      {variant === 'text' && (
        <span
          aria-hidden
          className="absolute inset-x-0 bottom-0 h-px origin-left bg-current transition-transform duration-700 ease-out-soft group-hover:scale-x-0 group-hover:origin-right"
        />
      )}
    </>
  )
}

export function buttonClass({ variant = 'primary', tone = 'dark', className }: Omit<StyleProps, 'children'>) {
  return clsx(base, styles[variant][tone], className)
}

type ButtonProps = StyleProps & Omit<ComponentPropsWithoutRef<'button'>, 'children' | 'className'>

export function Button({ variant = 'primary', tone = 'dark', arrow = true, className, children, ...rest }: ButtonProps) {
  return (
    <button className={buttonClass({ variant, tone, className })} {...rest}>
      <Inner variant={variant} arrow={arrow}>
        {children}
      </Inner>
    </button>
  )
}

type ButtonLinkProps = StyleProps & Omit<LinkProps, 'children' | 'className'>

export function ButtonLink({ variant = 'primary', tone = 'dark', arrow = true, className, children, ...rest }: ButtonLinkProps) {
  return (
    <Link className={buttonClass({ variant, tone, className })} {...rest}>
      <Inner variant={variant} arrow={arrow}>
        {children}
      </Inner>
    </Link>
  )
}

type ButtonAnchorProps = StyleProps & Omit<ComponentPropsWithoutRef<'a'>, 'children' | 'className'>

export function ButtonAnchor({ variant = 'primary', tone = 'dark', arrow = true, className, children, ...rest }: ButtonAnchorProps) {
  return (
    <a className={buttonClass({ variant, tone, className })} {...rest}>
      <Inner variant={variant} arrow={arrow}>
        {children}
      </Inner>
    </a>
  )
}
