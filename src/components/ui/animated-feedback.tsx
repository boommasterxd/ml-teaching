'use client';

import { AutoHeight } from '@animate-ui/react/primitives/effects/auto-height';
import { Effect } from '@animate-ui/react/primitives/effects/effect';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { useIsPresent } from 'motion/react';
const effectSlide = { direction: 'up', offset: 8 } as const;
const autoHeightExit = { height: 0 } as const;
const autoHeightInitial = { height: 0 } as const;

export function AnimatedFeedback({
  children,
  contentKey,
  contentClassName,
}: {
  children: ReactNode;
  contentKey?: string;
  contentClassName?: string;
}) {
  const present = useIsPresent();
  return (
    <AutoHeight
      data-slot="animated-feedback"
      initial={autoHeightInitial}
      exit={autoHeightExit}
      aria-hidden={present ? undefined : true}
      inert={!present || undefined}
    >
      <Effect key={contentKey} fade slide={effectSlide} className={cn('pt-6', contentClassName)}>
        {children}
      </Effect>
    </AutoHeight>
  );
}
