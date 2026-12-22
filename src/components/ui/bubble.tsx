import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';
import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';

// shadcn base-nova Bubble, scoped to incoming messages with the product's glass surface.
export function Bubble({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="bubble"
      data-align="start"
      className={cn(
        'relative flex w-fit max-w-full min-w-0 flex-col gap-1',
        'after:pointer-events-none after:absolute after:top-1/2 after:size-3 after:-translate-1/2 after:rotate-45 after:border-b after:border-l after:border-border after:bg-card',
        className,
      )}
      {...props}
    />
  );
}

export function BubbleContent({ className, render, ...props }: useRender.ComponentProps<'div'>) {
  return useRender({
    defaultTagName: 'div',
    props: mergeProps<'div'>(
      {
        className: cn(
          'w-fit max-w-full min-w-0 rounded-2xl border bg-card px-4 py-3 text-card-foreground shadow-(--glass-highlight)',
          className,
        ),
      },
      props,
    ),
    render,
    state: { slot: 'bubble-content' },
  });
}
