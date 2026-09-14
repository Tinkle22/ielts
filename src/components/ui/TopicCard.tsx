import { ChevronRight, PlusCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { TopicCardSkeleton } from '@/components/ui/Skeleton'

type TopicCardProps = {
  index?: number
  eyebrow?: string
  title: string
  description?: string
  meta?: React.ReactNode
  onClick?: () => void
  cta?: string
  custom?: boolean
}

export function TopicCard({ index, eyebrow, title, description, meta, onClick, cta = 'Start practice', custom }: TopicCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'pressable group flex h-full min-h-48 flex-col rounded-2xl p-6 text-left',
        custom
          ? 'border-2 border-dashed border-slate-300 bg-white hover:border-primary/40'
          : 'surface-card hover:border-slate-300'
      )}
    >
      {custom ? (
        <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-primary">
            <PlusCircle className="h-7 w-7" />
          </span>
          <div>
            <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
            {description ? <p className="mt-1 text-sm text-slate-500">{description}</p> : null}
          </div>
        </div>
      ) : (
        <>
          <div className="mb-4 flex items-center justify-between">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600 transition group-hover:bg-primary group-hover:text-white">
              {index}
            </span>
            {eyebrow ? <span className="text-xs font-medium text-slate-400">{eyebrow}</span> : null}
          </div>
          <h3 className="text-base font-semibold leading-snug text-slate-900 group-hover:text-primary">{title}</h3>
          {description ? <p className="mt-2 line-clamp-4 flex-1 text-sm leading-relaxed text-slate-600">{description}</p> : null}
          {meta ? <div className="mt-4">{meta}</div> : null}
          <div className="mt-4 flex items-center justify-between text-sm font-semibold text-primary opacity-0 transition group-hover:opacity-100">
            <span>{cta}</span>
            <ChevronRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
          </div>
        </>
      )}
    </button>
  )
}

export function TopicGrid({
  loading,
  children,
}: {
  loading?: boolean
  children: React.ReactNode
}) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
      {children}
      {loading
        ? Array.from({ length: 6 }).map((_, index) => <TopicCardSkeleton key={`skeleton-${index}`} />)
        : null}
    </div>
  )
}
