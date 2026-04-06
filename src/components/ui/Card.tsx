import React from 'react'
import { cn } from '@/lib/utils'
import { CardProps } from '@/types'

export const Card: React.FC<CardProps> = ({
  children,
  className,
  onClick,
  selected = false,
  hoverable = false,
}) => {
  return (
    <div
      onClick={onClick}
      className={cn(
        'surface-card rounded-3xl p-6 transition-all duration-250',
        hoverable && 'cursor-pointer hover:-translate-y-0.5 hover:shadow-[0_16px_36px_-18px_rgba(15,23,42,0.45)]',
        selected &&
          'border-blue-400/80 bg-linear-to-br from-blue-50 to-white ring-2 ring-blue-200/70 shadow-[0_16px_34px_-20px_rgba(37,99,235,0.45)]',
        className
      )}
    >
      {children}
    </div>
  )
}
