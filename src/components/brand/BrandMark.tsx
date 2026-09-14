import Link from 'next/link'
import { cn } from '@/lib/utils'

type BrandMarkProps = {
  href?: string
  size?: 'sm' | 'md' | 'lg'
  showWordmark?: boolean
  tone?: 'default' | 'light'
  className?: string
}

const sizes = {
  sm: { mark: 'h-7 w-7 text-[11px] rounded-lg', word: 'text-base' },
  md: { mark: 'h-9 w-9 text-sm rounded-xl', word: 'text-lg' },
  lg: { mark: 'h-11 w-11 text-base rounded-xl', word: 'text-xl' },
}

export function BrandMark({ href = '/', size = 'md', showWordmark = true, tone = 'default', className }: BrandMarkProps) {
  const content = (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <span
        className={cn(
          'inline-flex items-center justify-center bg-primary font-bold text-white shadow-[0_8px_18px_-12px_rgba(29,78,216,0.7)]',
          sizes[size].mark
        )}
        aria-hidden
      >
        IP
      </span>
      {showWordmark ? (
        <span
          className={cn(
            'font-semibold tracking-tight',
            sizes[size].word,
            tone === 'light' ? 'text-white' : 'text-slate-900'
          )}
        >
          IELTS PREP
        </span>
      ) : null}
    </span>
  )

  if (!href) return content

  return (
    <Link href={href} className="rounded-xl focus-visible:outline-none">
      {content}
    </Link>
  )
}
