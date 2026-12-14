'use client';

import { Alert, AlertDescription } from './ui/alert';
import { Button } from './ui/button';
import type { RefObject } from 'react';
import { useCallback } from 'react';

interface DeferredMenuLoadErrorProps {
  message: string;
  className: string;
  trigger: RefObject<HTMLButtonElement | null>;
  retry: () => void;
}

export function DeferredMenuLoadError({
  message,
  className,
  trigger,
  retry,
}: DeferredMenuLoadErrorProps) {
  return (
    <Alert className={className} role="alert">
      <AlertDescription>{message}</AlertDescription>
      <Button
        variant="secondary"
        onClick={useCallback(() => {
          trigger.current?.focus({ preventScroll: true });
          retry();
        }, [trigger, retry])}
      >
        Erneut versuchen
      </Button>
    </Alert>
  );
}
