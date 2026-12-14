'use client';

import { Button } from '@/components/ui/button';
import type { MouseEvent } from 'react';
import { prepareHomePreviews } from './prepare-home-previews';
import { useCallback } from 'react';
import { useHomePlayback } from './HomePlaybackProvider';
import { useMemo } from 'react';
import { useShouldReduceMotion } from '@animate-ui/react/utils/motion';

function scrollToExperiments(event: MouseEvent<HTMLAnchorElement>) {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return;
  }

  const { hash } = event.currentTarget;
  const target = document.getElementById(hash.slice(1));
  if (!target) {
    return;
  }

  event.preventDefault();
  if (window.location.hash !== hash) {
    window.history.pushState(null, '', hash);
  }
  target.focus({ preventScroll: true });
  target.scrollIntoView({ behavior: 'smooth' });
}

export default function ExperimentsLink() {
  const reduce = useShouldReduceMotion();
  const { paused } = useHomePlayback();
  const prepare = useCallback(() => {
    if (reduce || paused) {
      return;
    }
    void Promise.all([
      prepareHomePreviews(),
      import('@/components/network/prepare-example').then(({ prepareExample }) =>
        prepareExample('dog'),
      ),
    ]).catch(() => {});
  }, [reduce, paused]);

  const buttonRender = useMemo(
    () => (
      <a
        href="#lernbereiche"
        aria-label="Mini-Experimente"
        onClick={scrollToExperiments}
        onPointerEnter={prepare}
        onFocus={prepare}
        onPointerDown={prepare}
      />
    ),
    [prepare],
  );
  return (
    <Button variant="outline" size="lg" render={buttonRender}>
      Mini-Experimente
    </Button>
  );
}
