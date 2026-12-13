import {
  type RememberedTrainingConsent,
  readRememberedTrainingConsent,
} from '@/lib/training-consent-storage';
import { useEffect, useLayoutEffect, useState } from 'react';
export function useRememberedConsent(
  pathname: string | null,
  restore: ((record: RememberedTrainingConsent) => void) | undefined,
) {
  const [remembered, setRemembered] = useState<RememberedTrainingConsent | null>(null);
  const rememberedUntil = remembered?.expiresAt ?? null;

  useLayoutEffect(() => {
    const saved = readRememberedTrainingConsent();
    if (saved) {
      restore?.(saved);
    }
    // Same-document navigation can adopt consent before paint.
    let current = true;
    queueMicrotask(() => {
      if (current) {
        setRemembered(saved);
      }
    });
    return () => {
      current = false;
    };
  }, [pathname, restore]);

  useEffect(() => {
    if (rememberedUntil === null) {
      return;
    }
    const expiry = window.setTimeout(
      () => {
        setRemembered(readRememberedTrainingConsent());
      },
      Math.max(0, rememberedUntil - Date.now()),
    );
    return () => window.clearTimeout(expiry);
  }, [rememberedUntil]);

  return { remembered, setRemembered };
}
