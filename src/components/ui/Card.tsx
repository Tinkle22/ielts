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
        'surface-card rounded-2xl p-6 transition-all duration-200',
        hoverable && 'pressable cursor-pointer',
        selected && 'border-blue-300 bg-blue-50/60 ring-2 ring-blue-100',
        className
      )}
    >
      {children}
    </div>
  )
}
