'use client';

import { TOAST_VISIBLE_LIMIT, connectToasts } from '@/lib/toast';
import { useCallback, useEffect, useState } from 'react';
import { AlertCircle } from '../icons/alert-circle';
import Button from '../Button';
import { CheckCircle2 } from '../icons/check-circle2';
import { Toast as Primitive } from '@animate-ui/react/primitives/base-ui/toast';
import { X } from '../icons/x';
import { cn } from '@/lib/utils';
const primitiveCloseRender = <Button variant="ghost" size="icon-sm" />;
const primitiveRootSwipeDirection: ('down' | 'right')[] = ['down', 'right'];

// shadcn's Base UI Toast composition with Animate UI owning entry, exit and swipe.
function ToastList() {
  const { toasts, add, close } = Primitive.useToastManager();
  const [top, setTop] = useState<boolean | null>(null);
  const attachViewport = useCallback((element: HTMLDivElement | null) => {
    if (!element) {
      return;
    }
    const update = () => {
      setTop(getComputedStyle(element).getPropertyValue('--toast-side').trim() === 'top');
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  useEffect(
    () =>
      connectToasts({
        receive: ({ id, message, type, description, timeout }) => {
          add({ id, title: message, type, description, timeout });
        },
        close,
      }),
    [add, close],
  );

  return (
    <Primitive.Portal>
      <Primitive.Viewport
        ref={attachViewport}
        className="app-toast-viewport"
        data-slot="toast-viewport"
        aria-label="Mitteilungen"
        aria-keyshortcuts="F6"
      >
        {top !== null &&
          toasts.map((item) => (
            <Primitive.Root
              data-slot="toast"
              key={item.id}
              toast={item}
              swipeDirection={top ? 'up' : primitiveRootSwipeDirection}
              className="app-toast rounded-xl border bg-popover text-popover-foreground shadow-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Primitive.Content
                data-slot="toast-content"
                className="flex h-full items-center gap-3 p-4 data-behind:opacity-0 data-expanded:opacity-100"
              >
                <ToastIcon type={item.type} />
                <div className="min-w-0 flex-1 wrap-anywhere">
                  <Primitive.Title data-slot="toast-title" className="text-sm font-medium" />
                  {item.description && (
                    <Primitive.Description
                      data-slot="toast-description"
                      tabIndex={0}
                      className="control-focus control-focus-inset mt-1 max-h-[min(35dvh,16rem)] overflow-y-auto text-sm whitespace-pre-line text-muted-foreground"
                    />
                  )}
                </div>
                <Primitive.Close aria-label="Meldung schließen" render={primitiveCloseRender}>
                  <X aria-hidden="true" />
                </Primitive.Close>
              </Primitive.Content>
            </Primitive.Root>
          ))}
      </Primitive.Viewport>
    </Primitive.Portal>
  );
}

function ToastIcon({ type }: { type: string | undefined }) {
  const Icon = type === 'success' ? CheckCircle2 : AlertCircle;
  return (
    <span
      data-slot="toast-icon"
      className={cn(
        'shrink-0 text-muted-foreground',
        type === 'success' && 'text-success',
        type === 'error' && 'text-destructive',
      )}
    >
      <Icon aria-hidden="true" />
    </span>
  );
}

export function Toaster() {
  return (
    <Primitive.Provider progressBar={false} limit={TOAST_VISIBLE_LIMIT} timeout={6000}>
      <ToastList />
    </Primitive.Provider>
  );
}
