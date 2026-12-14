'use client';

import { useCallback, useState } from 'react';
import Button from '@/components/Button';
import type { ContourSources } from './contour-poster';
import ErrorGlassFrame from './ErrorGlassFrame';
import { Pause } from '@/components/icons/pause';
import { Play } from '@/components/icons/play';
import { ReducedMotionConfig } from '@animate-ui/react/utils/motion';
import { useEntryViewportReady } from '@/components/ui/entry-policy';
import { useGlassField } from './use-glass-field';

interface ErrorGlassArtworkProps {
  deferStartup?: boolean;
  digits?: boolean;
  initialPoster?: boolean;
  preloadMobile?: boolean;
  sources: ContourSources;
}

function ErrorGlassScene({
  deferStartup,
  digits,
  initialPoster,
  preloadMobile,
  sources,
}: ErrorGlassArtworkProps) {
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
    onRendered,
    onUnavailable,
    prepare,
  } = useGlassField(paused, viewportReady, deferStartup);
  const stopped = paused || reduce;
  const Icon = stopped || failed ? Play : Pause;

  const action = paused ? 'Animation fortsetzen' : 'Animation pausieren';
  const playbackLabel = reduce ? 'Bewegung reduziert' : action;
  return (
    <div className="error-glass">
      <ErrorGlassFrame
        sources={sources}
        fallback={showPoster || (initialPoster && !rendered)}
        loading={loading}
        preloadMobile={preloadMobile}
        ref={artwork}
        data-enhanced={(available && rendered) || undefined}
        data-paused={stopped || undefined}
        data-field-unavailable={failed || undefined}
        onPointerEnter={prepare}
      >
        {Field && (
          <div ref={fieldRef} className="contents">
            <Field
              paused={paused}
              inView={inView}
              shape={digits ? 'digits' : 'ring'}
              onUnavailable={onUnavailable}
              onRendered={onRendered}
            />
          </div>
        )}
      </ErrorGlassFrame>
      <div className="error-glass-controls">
        <Button
          ref={playbackControl}
          variant="outline"
          size="sm"
          className="aria-disabled:cursor-default"
          aria-controls="error-glass-art"
          disabled={reduce || failed}
          focusableWhenDisabled
          tabIndex={reduce || failed ? -1 : undefined}
          onPointerEnter={prepare}
          onPointerDown={prepare}
          onFocus={prepare}
          onClick={useCallback(() => setPaused((value) => !value), [setPaused])}
        >
          <Icon data-icon="inline-start" aria-hidden="true" />
          {failed ? 'Animation nicht verfügbar' : playbackLabel}
        </Button>
      </div>
    </div>
  );
}

export default function ErrorGlassArtwork(props: ErrorGlassArtworkProps) {
  return (
    <ReducedMotionConfig>
      <ErrorGlassScene {...props} />
    </ReducedMotionConfig>
  );
}
