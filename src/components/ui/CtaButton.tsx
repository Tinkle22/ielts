import React from 'react';
import { Button } from './Button';
import { ButtonProps } from '@/types';
import { cn } from '@/lib/utils';
import { ArrowRight } from 'lucide-react';

interface CtaButtonProps extends ButtonProps {
  showArrow?: boolean;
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
        "font-bold text-lg shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200",
        className
      )}
      {...props}
    >
      {children}
      {showArrow && <ArrowRight className="ml-2 h-5 w-5" />}
    </Button>
  );
};
