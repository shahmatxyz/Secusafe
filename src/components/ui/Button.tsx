import type { ButtonHTMLAttributes, ReactNode } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
type Size = 'sm' | 'md' | 'lg'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  children: ReactNode
}

const variants: Record<Variant, string> = {
  primary:
    'border-accent bg-accent text-[#082B27] hover:border-accent-hover hover:bg-accent-hover',
  secondary:
    'border-line bg-raised text-primary hover:border-accent/60 hover:bg-[#21313F]',
  ghost:
    'border-transparent bg-transparent text-secondary hover:border-line hover:bg-raised hover:text-primary',
  danger:
    'border-risk-high/40 bg-risk-high/10 text-risk-high hover:bg-risk-high/15',
}

const sizes: Record<Size, string> = {
  sm: 'min-h-8 px-3 py-1.5 text-xs',
  md: 'min-h-10 px-4 py-2 text-sm',
  lg: 'min-h-12 px-5 py-3 text-sm',
}

export function Button({
  variant = 'secondary',
  size = 'md',
  className = '',
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-lg border font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}
