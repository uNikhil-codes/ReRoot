import React, { useCallback } from 'react';

interface LiquidCardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'heavy' | 'subtle' | 'gold';
  rim?: boolean;
  sheen?: boolean;
}

export const LiquidCard: React.FC<LiquidCardProps> = ({
  variant = 'default',
  rim = true,
  sheen = true,
  className = '',
  onMouseMove,
  children,
  ...rest
}) => {
  const handleMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
      e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
      onMouseMove?.(e);
    },
    [onMouseMove],
  );

  const variantClass =
    variant === 'heavy'
      ? 'liquid-glass-heavy'
      : variant === 'subtle'
        ? 'liquid-glass-subtle'
        : variant === 'gold'
          ? 'liquid-glass-gold'
          : 'liquid-glass';

  return (
    <div
      onMouseMove={sheen ? handleMove : onMouseMove}
      className={`${variantClass} ${sheen ? 'liquid-sheen' : ''} ${rim ? 'liquid-rim' : ''} ${className}`}
      {...rest}
    >
      <div className="relative z-10">{children}</div>
    </div>
  );
};
