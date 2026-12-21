import * as React from 'react';
import { AnimateIcon } from '@animate-ui/react/icons';
import { cn } from '@/lib/utils';

type CardProps = React.HTMLAttributes<HTMLElement> & {
  surface?: 'glass' | 'workspace';
  rim?: 'neutral' | 'ruby';
  as?: 'div' | 'nav' | 'fieldset';
};

function Card({
  surface = 'glass',
  className,
  rim = 'neutral',
  as: Surface = 'div',
  ...props
}: CardProps) {
  return (
    <AnimateIcon animateOnHover animateOnTap className="contents">
      <Surface
        data-slot="card"
        data-rim={rim}
        className={cn(
          'relative flex flex-col gap-6 border text-card-foreground',
          surface === 'glass' &&
            'rounded-(--glass-radius) [background:var(--card-surface)] py-6 shadow-(--glass-highlight)',
          surface === 'workspace' &&
            'gap-0 rounded-xl border-border/60 bg-transparent py-0 shadow-none before:hidden',
          className,
        )}
        {...props}
      />
    </AnimateIcon>
  );
}

function CardHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-header"
      className={cn(
        '@container/card-header grid auto-rows-min grid-rows-[auto_auto] items-start gap-2 px-6 has-data-[slot=card-action]:grid-cols-[1fr_auto] [.border-b]:pb-6',
        className,
      )}
      {...props}
    />
  );
}

function CardTitle({
  className,
  as: Component = 'h2',
  ...props
}: React.ComponentProps<'h2'> & { as?: 'h2' | 'h3' }) {
  return (
    <Component
      data-slot="card-title"
      className={cn('leading-none font-semibold', className)}
      {...props}
    />
  );
}

function CardDescription({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-description"
      className={cn('text-sm text-muted-foreground', className)}
      {...props}
    />
  );
}

function CardAction({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-action"
      className={cn('col-start-2 row-span-2 row-start-1 self-start justify-self-end', className)}
      {...props}
    />
  );
}

function CardContent({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="card-content" className={cn('px-6', className)} {...props} />;
}

function CardFooter({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-footer"
      className={cn('flex items-center px-6 [.border-t]:pt-6', className)}
      {...props}
    />
  );
}

export { Card, CardHeader, CardFooter, CardTitle, CardAction, CardDescription, CardContent };
