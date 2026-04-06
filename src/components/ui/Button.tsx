import React from 'react'
import { cn } from '@/lib/utils'
import { ButtonProps } from '@/types'
import { Loader2 } from 'lucide-react'

export const Button: React.FC<ButtonProps> = ({
  children,
  className,
  variant = 'primary',
  size = 'medium',
  fullWidth = false,
  isLoading = false,
  disabled,
  ...props
}) => {
  const baseStyles =
    'relative inline-flex min-w-0 items-center justify-center gap-2 rounded-xl font-semibold leading-none tracking-tight whitespace-nowrap text-center transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-55 active:scale-[0.98]'

  const variants = {
    primary:
      'bg-linear-to-r from-blue-600 to-indigo-600 text-white shadow-[0_10px_24px_-12px_rgba(37,99,235,0.75)] hover:from-blue-700 hover:to-indigo-700 hover:shadow-[0_14px_28px_-14px_rgba(37,99,235,0.82)]',
    secondary: 'border border-slate-200 bg-slate-100 text-slate-800 hover:bg-slate-200',
    outline:
      'border border-slate-300 bg-white/80 text-slate-800 shadow-sm hover:bg-slate-50 hover:border-slate-400',
    ghost: 'text-slate-700 hover:bg-slate-100',
  }

  const sizes = {
    small: 'min-h-9 px-4 text-sm',
    medium: 'min-h-11 px-6 text-base',
    large: 'min-h-12 px-8 text-base sm:min-h-14 sm:text-lg',
  }

  return (
    <button
      className={cn(baseStyles, variants[variant], sizes[size], fullWidth && 'w-full', className)}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" /> : null}
      {children}
    </button>
  )
}
