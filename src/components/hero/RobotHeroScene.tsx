'use client';

import { useState, type ReactNode } from 'react';
import { ReducedMotionConfig } from '@animate-ui/react/utils/motion';
import Button from '@/components/Button';
import { Pause } from '@/components/icons/pause';
import { Play } from '@/components/icons/play';
import { useEntryViewportReady } from '@/components/ui/entry-policy';
import GlassArtworkPlaceholder from './GlassArtworkPlaceholder';
import type { ContourSources } from './contour-poster';
import { useGlassField } from './use-glass-field';

type RobotHeroSceneProps = { children: ReactNode; sources: ContourSources };

function RobotScene({ children, sources }: RobotHeroSceneProps) {
  const [paused, setPaused] = useState(false);
  const viewportReady = useEntryViewportReady();
  const {
    artwork,
    Field,
    fieldRef,
    playbackControl,
    available,
    inView,
    failed,
    showPoster,
    reduce,
    rendered,
    loading,
    reveal,
    onRendered,
    onUnavailable,
    prepare,
  } = useGlassField(paused, viewportReady);
  const stopped = paused || reduce;
  const unavailable = reduce || failed;
  const Icon = stopped || failed ? Play : Pause;
  const label = failed
    ? 'Animation nicht verfügbar'
    : reduce
      ? 'Bewegung reduziert'
      : paused
        ? 'Animation fortsetzen'
        : 'Animation pausieren';

  return (
    <div
      className="hero-field"
      data-enhanced={(available && rendered) || undefined}
      data-paused={stopped || undefined}
      data-field-unavailable={failed || undefined}
    >
      <div className="hero-field-backdrop" aria-hidden="true" />
      <div className="landing-container hero-composition">
        {children}
        <div
          ref={artwork}
          id="q-learning-hero-art"
          className="hero-optics"
          onPointerEnter={prepare}
        >
          <div className="hero-field-art">
            <GlassArtworkPlaceholder
              sources={sources}
              fallback={showPoster || reduce}
              loading={loading}
              shaderFirst
            />
            {Field && (
              <div ref={fieldRef} className="contents">
                <Field
                  shape="robot"
                  reveal={reveal}
                  paused={paused}
                  inView={inView}
                  onUnavailable={onUnavailable}
                  onRendered={onRendered}
                />
              </div>
            )}
          </div>
        </div>
        <div className="hero-field-controls">
          <Button
            ref={playbackControl}
            variant="outline"
            size="sm"
            className="aria-disabled:cursor-default"
            aria-controls="q-learning-hero-art"
            disabled={unavailable}
            focusableWhenDisabled
            tabIndex={unavailable ? -1 : undefined}
            onPointerEnter={prepare}
            onPointerDown={prepare}
            onFocus={prepare}
            onClick={() => setPaused((value) => !value)}
          >
            <Icon data-icon="inline-start" aria-hidden="true" />
            {label}
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function RobotHeroScene(props: RobotHeroSceneProps) {
  return (
    <ReducedMotionConfig>
      <RobotScene {...props} />
    </ReducedMotionConfig>
  );
}
