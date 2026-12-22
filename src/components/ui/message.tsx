import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

// shadcn base-nova Message with a centered icon avatar.
export function Message({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="message"
      data-align="start"
      className={cn('relative flex w-full min-w-0 items-center gap-4 text-sm', className)}
      {...props}
    />
  );
}

export function MessageAvatar({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="message-avatar"
      className={cn(
        'flex w-fit shrink-0 items-center justify-center text-primary [&>svg]:size-11 sm:[&>svg]:size-14',
        className,
      )}
      {...props}
    />
  );
}

export function MessageContent({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="message-content"
      className={cn('flex w-full min-w-0 flex-col gap-2.5 wrap-break-word', className)}
      {...props}
    />
  );
}
