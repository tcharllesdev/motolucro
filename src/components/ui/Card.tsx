import React from 'react';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'editing';
  padding?: 'none' | 'sm' | 'md';
}

const PADDING_CLASSES = {
  none: '',
  sm: 'p-4',
  md: 'p-4 sm:p-5',
};

export function Card({
  variant = 'default',
  padding = 'md',
  className = '',
  children,
  ...rest
}: CardProps) {
  const variantClasses =
    variant === 'editing'
      ? 'bg-surface border border-cost/60 ring-1 ring-cost/25'
      : 'bg-surface border border-border';

  return (
    <div
      className={['rounded-2xl shadow-sm', variantClasses, PADDING_CLASSES[padding], className]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {children}
    </div>
  );
}
