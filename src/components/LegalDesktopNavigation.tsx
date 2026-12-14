'use client';

import { type ReactNode, useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { isLargeViewport, subscribeToLargeViewport } from '@/lib/media-queries';
import type { LegalPage } from '@/content/site-navigation';
import { createRetryableLoader } from '@/lib/create-retryable-loader';
import { useMenuModule } from './use-menu-module';

const loadDesktopLinks = createRetryableLoader(() => import('./LegalNavigationLinks'));
const staticViewport = () => false;

/** Keep the server links usable until the visible desktop list can be enhanced. */
export default function LegalDesktopNavigation({
  page,
  children,
}: {
  page: LegalPage;
  children: ReactNode;
}) {
  const desktop = useSyncExternalStore(subscribeToLargeViewport, isLargeViewport, staticViewport);
  const { module, prepare } = useMenuModule(loadDesktopLinks);
  const [staticFocus, setStaticFocus] = useState(false);
  const [staticPointer, setStaticPointer] = useState(false);
  const Links = module?.default;
  const enhanced = desktop && Links && !staticFocus && !staticPointer;

  useEffect(() => {
    if (desktop) {
      prepare();
    }
  }, [desktop, prepare]);

  const divOnBlur = useCallback<NonNullable<React.ComponentProps<'div'>['onBlur']>>(
    (event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) {
        setStaticFocus(false);
      }
    },
    [setStaticFocus],
  );
  const divOnFocus = useCallback(() => {
    setStaticFocus(true);
    if (desktop) {
      prepare();
    }
  }, [setStaticFocus, desktop, prepare]);
  const divOnPointerLeave = useCallback(() => setStaticPointer(false), [setStaticPointer]);
  const divOnPointerEnter = useCallback(() => {
    if (!desktop) {
      return;
    }
    setStaticPointer(true);
    prepare();
  }, [desktop, setStaticPointer, prepare]);
  if (enhanced) {
    return <Links page={page} />;
  }

  return (
    <div
      className="menu-highlight-container"
      onPointerEnter={divOnPointerEnter}
      onPointerLeave={divOnPointerLeave}
      onFocus={divOnFocus}
      onBlur={divOnBlur}
    >
      {children}
    </div>
  );
}
