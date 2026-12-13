'use client';

import { type ReactNode, type Ref, useEffect, useMemo, useRef } from 'react';
import { motion, useMotionValue } from 'motion/react';
import Button from '@/components/Button';
import type { ContourSources } from './contour-poster';
import GlassArtworkPlaceholder from './GlassArtworkPlaceholder';
import { Pause } from '@/components/icons/pause';
import { Play } from '@/components/icons/play';
import { ReducedMotionConfig } from '@animate-ui/react/utils/motion';
import { scroll } from 'motion';
import { useEntryViewportReady } from '@/components/ui/entry-policy';
import { useGlassField } from './use-glass-field';

import { useHomePlayback } from '@/components/home/HomePlaybackProvider';
import { useMotionStart } from '@/components/ui/use-motion-start';

type HeroSceneProps = { children?: ReactNode; sources: ContourSources };

function PlaybackControl({
  reduce,
  paused,
  onToggle,
  onIntent,
  controlRef,
}: {
  reduce: boolean;
  paused: boolean;
  onToggle: () => void;
  onIntent: () => void;
  controlRef: Ref<HTMLButtonElement>;
}) {
  const Icon = paused || reduce ? Play : Pause;
  const action = paused ? 'Animationen fortsetzen' : 'Animationen pausieren';
  const playbackLabel = reduce ? 'Bewegung reduziert' : action;
  return (
    <div className="hero-field-controls" onPointerEnter={onIntent} onFocus={onIntent}>
      <Button
        ref={controlRef}
        variant="outline"
        size="sm"
        className="aria-disabled:cursor-default"
        disabled={reduce}
        focusableWhenDisabled
        tabIndex={reduce ? -1 : undefined}
        aria-controls="home-hero-art lernbereiche"
        onClick={onToggle}
      >
        <Icon data-icon="inline-start" aria-hidden="true" />
        {playbackLabel}
      </Button>
    </div>
  );
}

function Scene({ children, sources }: HeroSceneProps) {
  const root = useRef<HTMLDivElement>(null);
  const viewportReady = useEntryViewportReady();
  const motionReady = useMotionStart();
  const { paused, togglePause } = useHomePlayback();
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
  const fieldY = useMotionValue(0);
  const parallaxVisible = motionReady && viewportReady && available && inView;
  const parallaxRunning = parallaxVisible && !paused;

  useEffect(() => {
    const target = root.current;
    if (!parallaxRunning || !target) {
      return;
    }
    // Keep the previous offset until Motion measures the current scroll position.
    return scroll((progress) => fieldY.set(-24 * progress), {
      target,
      offset: ['start start', 'end start'],
    });
  }, [fieldY, parallaxRunning]);

  const motionDivStyle = useMemo(() => ({ y: fieldY }) as const, [fieldY]);
  return (
    <div
      ref={root}
      className="hero-field"
      data-enhanced={(available && rendered) || undefined}
      data-paused={paused || reduce || undefined}
      data-field-unavailable={failed || undefined}
    >
      <div className="hero-field-backdrop" aria-hidden="true" />
      <div className="landing-container hero-composition">
        {children}
        <div ref={artwork} id="home-hero-art" className="hero-optics" onPointerEnter={prepare}>
          <motion.div
            className="hero-field-art"
            initial={false}
            style={parallaxVisible ? motionDivStyle : undefined}
          >
            <GlassArtworkPlaceholder
              sources={sources}
              fallback={showPoster || reduce}
              loading={loading}
              shaderFirst
            />
            {Field && (
              <div ref={fieldRef} className="contents">
                <Field
                  reveal={reveal}
                  paused={paused}
                  inView={inView}
                  onUnavailable={onUnavailable}
                  onRendered={onRendered}
                />
              </div>
            )}
          </motion.div>
        </div>
        <PlaybackControl
          reduce={reduce}
          paused={paused}
          onIntent={prepare}
          onToggle={togglePause}
          controlRef={playbackControl}
        />
      </div>
    </div>
  );
}

export default function HeroScene(props: HeroSceneProps) {
  return (
    <ReducedMotionConfig>
      <Scene {...props} />
    </ReducedMotionConfig>
  );
}
