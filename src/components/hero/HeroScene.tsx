'use client';

import { type ReactNode, type Ref, useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
type SceneProps = HeroSceneProps & {
  shape: 'ring' | 'robot';
  paused: boolean;
  togglePause: () => void;
};

function PlaybackControl({
  shape,
  failed,
  reduce,
  paused,
  onToggle,
  onIntent,
  controlRef,
}: {
  shape: SceneProps['shape'];
  failed: boolean;
  reduce: boolean;
  paused: boolean;
  onToggle: () => void;
  onIntent: () => void;
  controlRef: Ref<HTMLButtonElement>;
}) {
  const robot = shape === 'robot';
  // The homepage control also operates the experiments when WebGL is unavailable.
  const unavailable = robot && failed;
  const disabled = reduce || unavailable;
  const Icon = paused || disabled ? Play : Pause;
  const subject = robot ? 'Animation' : 'Animationen';
  const action = `${subject} ${paused ? 'fortsetzen' : 'pausieren'}`;
  const playbackLabel = reduce ? 'Bewegung reduziert' : action;
  return (
    <div className="hero-field-controls" onPointerEnter={onIntent} onFocus={onIntent}>
      <Button
        ref={controlRef}
        variant="outline"
        size="sm"
        className="aria-disabled:cursor-default"
        disabled={disabled}
        focusableWhenDisabled
        tabIndex={disabled ? -1 : undefined}
        aria-controls={robot ? 'q-learning-hero-art' : 'home-hero-art lernbereiche'}
        onPointerDown={robot ? onIntent : undefined}
        onClick={onToggle}
      >
        <Icon data-icon="inline-start" aria-hidden="true" />
        {unavailable ? 'Animation nicht verfügbar' : playbackLabel}
      </Button>
    </div>
  );
}

function Scene({ children, sources, shape, paused, togglePause }: SceneProps) {
  const root = useRef<HTMLDivElement>(null);
  const viewportReady = useEntryViewportReady();
  const motionReady = useMotionStart();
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
  const parallaxVisible = shape === 'ring' && motionReady && viewportReady && available && inView;
  const parallaxRunning = parallaxVisible && !paused;

  useEffect(() => {
    const target = root.current;
    if (!parallaxRunning || !target) {
      return undefined;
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
        <div
          ref={artwork}
          id={shape === 'robot' ? 'q-learning-hero-art' : 'home-hero-art'}
          className="hero-optics"
          onPointerEnter={prepare}
        >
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
                  shape={shape}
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
          shape={shape}
          failed={failed}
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
  const playback = useHomePlayback();
  return (
    <ReducedMotionConfig>
      <Scene {...props} shape="ring" {...playback} />
    </ReducedMotionConfig>
  );
}

export function RobotHeroScene(props: HeroSceneProps) {
  const [paused, setPaused] = useState(false);
  const togglePause = useCallback(() => setPaused((value) => !value), []);
  return (
    <ReducedMotionConfig>
      <Scene {...props} shape="robot" paused={paused} togglePause={togglePause} />
    </ReducedMotionConfig>
  );
}
