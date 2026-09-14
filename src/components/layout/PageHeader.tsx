import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { cn } from '@/lib/utils'
import { BrandMark } from '@/components/brand/BrandMark'

type PageHeaderProps = {
  eyebrow?: string
  title: string
  description?: string
  backHref?: string
  backLabel?: string
  actions?: React.ReactNode
  className?: string
}

export function PageHeader({
  eyebrow,
  title,
  description,
  backHref,
  backLabel = 'Back',
  actions,
  className,
}: PageHeaderProps) {
  return (
    <header className={cn('flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between', className)}>
      <div className="min-w-0">
        {backHref ? (
          <Link
            href={backHref}
            className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            {backLabel}
          </Link>
        ) : null}
        {eyebrow ? (
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-blue-700">{eyebrow}</p>
        ) : null}
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">{title}</h1>
        {description ? <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  )
}

type AppPageProps = {
  children: React.ReactNode
  width?: 'narrow' | 'default' | 'wide'
  className?: string
}

const widths = {
  narrow: 'max-w-3xl',
  default: 'max-w-6xl',
  wide: 'max-w-7xl',
}

export function AppPage({ children, width = 'default', className }: AppPageProps) {
  return (
    <div className={cn('mx-auto w-full px-4 py-6 pb-24 sm:px-6 sm:py-8 md:pb-10', widths[width], className)}>
      {children}
    </div>
  )
}

export function StudyShell({
  title,
  subtitle,
  backHref,
  trailing,
  children,
  width = 'narrow',
}: {
  title: string
  subtitle?: string
  backHref?: string
  trailing?: React.ReactNode
  children: React.ReactNode
  width?: 'narrow' | 'default'
}) {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-xl">
        <div className={cn('mx-auto flex items-center justify-between gap-4 px-4 py-3 sm:px-6', width === 'narrow' ? 'max-w-3xl' : 'max-w-4xl')}>
          <div className="flex min-w-0 items-center gap-3">
            <BrandMark showWordmark={false} size="sm" href={backHref ?? '/dashboard'} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">{title}</p>
              {subtitle ? <p className="truncate text-xs text-slate-500">{subtitle}</p> : null}
            </div>
          </div>
          {trailing}
        </div>
      </header>
      <main className={cn('mx-auto w-full px-4 py-6 pb-24 sm:px-6 sm:py-8', width === 'narrow' ? 'max-w-3xl' : 'max-w-4xl')}>
        {children}
      </main>
    </div>
  )
}

export function LegalPage({
  title,
  lastUpdated,
  children,
}: {
  title: string
  lastUpdated: string
  children: React.ReactNode
}) {
  return (
    <div className="min-h-screen">
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-3xl px-6 py-14">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-blue-700">Legal</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight text-slate-900">{title}</h1>
          <p className="mt-3 text-sm text-slate-500">
            Last updated: <time dateTime={lastUpdated}>{lastUpdated}</time>
          </p>
        </div>
      </div>
      <article className="mx-auto max-w-3xl px-6 py-12 text-slate-700">{children}</article>
    </div>
  )
}
