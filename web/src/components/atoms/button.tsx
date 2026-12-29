import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'bb-btn disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'bb-btn--primary',
        secondary: 'bb-btn--secondary',
        ghost: 'bb-btn--ghost',
        link: 'bg-transparent text-[var(--on-in)] underline-offset-4 hover:underline !h-auto !p-0',
      },
      size: {
        default: '',
        sm: 'bb-btn--sm',
        lg: 'h-[48px] px-6 text-[16.5px]',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => {
    return (
      <button className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
