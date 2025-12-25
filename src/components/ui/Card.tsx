import React from 'react';
import { cn } from '@/lib/utils';
import { CardProps } from '@/types';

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
        "rounded-2xl bg-white p-6 shadow-sm border border-gray-100 transition-all",
        hoverable && "hover:shadow-md cursor-pointer",
        selected && "ring-2 ring-primary border-primary bg-blue-50/30",
        className
      )}
    >
      {children}
    </div>
  );
};
