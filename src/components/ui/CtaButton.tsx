import React from 'react'
import { Button } from './Button'
import { ButtonProps } from '@/types'
import { cn } from '@/lib/utils'
import { ArrowRight } from 'lucide-react'

interface CtaButtonProps extends ButtonProps {
  showArrow?: boolean
}

export const CtaButton: React.FC<CtaButtonProps> = ({
  children,
  className,
  showArrow = false,
  ...props
}) => {
  return (
    <Button
      variant="primary"
      size="large"
      className={cn(
        'font-semibold shadow-lg hover:-translate-y-0.5 hover:shadow-xl transition-all duration-200 whitespace-nowrap',
        className
      )}
      {...props}
    >
      <span className="inline-flex items-center gap-2 whitespace-nowrap">{children}</span>
      {showArrow ? <ArrowRight className="h-5 w-5 shrink-0" /> : null}
    </Button>
  )
}
