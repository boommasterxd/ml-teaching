'use client';

import { motionTokens, useTempoTransition } from '@animate-ui/react/utils/motion';
import { useMemo, useSyncExternalStore } from 'react';
import { Effect } from '@animate-ui/react/primitives/effects/effect';
import { useMotionPreference } from './ui/use-motion-preference';
import { usePathname } from 'next/navigation';
const effectTransition = { duration: 0 } as const;

function subscribeToScroll(onChange: () => void) {
  window.addEventListener('scroll', onChange, { passive: true });
  return () => window.removeEventListener('scroll', onChange);
}

function readScrolled() {
  return window.scrollY > 0;
}

function readStaticScroll() {
  return null;
}

function HomeHeaderSurface() {
  const scrolled = useSyncExternalStore<boolean | null>(
    subscribeToScroll,
    readScrolled,
    readStaticScroll,
  );
  const { reduce } = useMotionPreference();
  const transition = useTempoTransition(motionTokens.transition.fade);
  const currentPosition = scrolled ? 'scrolled' : 'top';
  const position = scrolled === null ? 'initial' : currentPosition;

  const effectAnimate = useMemo(() => ({ opacity: scrolled ? 1 : 0 }) as const, [scrolled]);
  return (
    <Effect
      asChild
      initial={false}
      animate={scrolled === null ? undefined : effectAnimate}
      transition={reduce ? effectTransition : transition}
    >
      <div className="site-header-surface" aria-hidden="true" data-home-header-surface={position} />
    </Effect>
  );
}

export default function SiteHeaderSurface() {
  if (usePathname() === '/') {
    return <HomeHeaderSurface />;
  }
  return <div className="site-header-surface" aria-hidden="true" />;
}
