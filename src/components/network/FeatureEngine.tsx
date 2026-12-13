'use client';

import { FEATURE_LAYERS, FeatureFoundation, FeatureLayer } from './FeatureArtwork';
import { Fragment, useMemo } from 'react';
import { motionTokens, useShouldReduceMotion } from '@animate-ui/react/utils/motion';
import { Effect } from '@animate-ui/react/primitives/effects/effect';
import type { ExampleSignal } from '@/lib/network-demo';
const effectAnimate = { clipPath: 'inset(0% 0% 0% 0%)' } as const;
const effectInitial = { clipPath: 'inset(0% 100% 0% 0%)' } as const;

export default function FeatureEngine({
  step,
  sequence,
  signal,
}: {
  step: number;
  sequence: number;
  signal: ExampleSignal;
}) {
  const reduce = useShouldReduceMotion();
  const effectTransition = useMemo(
    () =>
      ({
        duration: reduce ? 0 : 0.36,
        ease: motionTokens.ease.draw,
      }) as const,
    [reduce],
  );
  return (
    <svg viewBox="0 0 220 200" fill="none" aria-hidden="true" className="size-full">
      <FeatureFoundation />
      {FEATURE_LAYERS.map((layer) => (
        <Fragment key={layer}>
          <FeatureLayer layer={layer} example={signal} />
          {step >= layer + 2 && (
            <Effect
              asChild
              key={`${sequence}-${layer}`}
              initial={reduce ? false : effectInitial}
              animate={effectAnimate}
              transition={effectTransition}
            >
              <g>
                <FeatureLayer layer={layer} example={signal} signal />
              </g>
            </Effect>
          )}
        </Fragment>
      ))}
    </svg>
  );
}
