'use client';

import type { ComponentProps } from 'react';
import { Loader2 } from '@/components/icons/loader2';
import { LoaderPlayback } from '@/components/icons/animated-loader-circle';
import { cn } from '@/lib/utils';
import { useMotionPreference } from './use-motion-preference';
import { usePageVisible } from '@animate-ui/react/utils/use-page-visible';

function Spinner({
  className,
  ...props
}: Omit<ComponentProps<typeof Loader2>, 'animate' | 'loop'>) {
  const pageVisible = usePageVisible();
  const { reduce } = useMotionPreference();
  const playback = reduce ? 'pulse' : 'default';

  return (
    <LoaderPlayback value={pageVisible && playback}>
      <Loader2
        data-slot="spinner"
        aria-live="polite"
        aria-label="Wird geladen"
        className={cn('size-4', className)}
        {...props}
      />
    </LoaderPlayback>
  );
}

export { Spinner };
