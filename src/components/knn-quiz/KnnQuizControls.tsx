'use client';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { KNN_MAX_NEIGHBORS, KNN_MIN_NEIGHBORS } from '@/lib/knn-quiz';
import {
  KnnQuizChoices,
  KnnQuizInputLayout,
  knnQuizImageClass,
  neighborLabelId,
} from './KnnQuizLayout';
import { useCallback, useMemo, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { AnimatedFeedback } from '@/components/ui/animated-feedback';
import { CheckCircle2 } from '@/components/icons/check-circle2';
import Image from 'next/image';
import type { KnnQuizState } from './useKnnQuiz';
import { NETWORK_EXAMPLES } from '@/components/network/examples';
import { Slider } from '@/components/ui/slider';
import { X } from '@/components/icons/x';
import { largeViewport } from '@/lib/media-queries';

export function KnnQuizInput({ state }: { state: KnnQuizState }) {
  const example = NETWORK_EXAMPLES[state.round.input];
  const [draftK, setDraftK] = useState<number | null>(null);
  const k = draftK ?? state.k;

  const sliderOnPointerCancel = useCallback(() => setDraftK(null), [setDraftK]);
  const sliderOnValueCommitted = useCallback<
    NonNullable<React.ComponentProps<typeof Slider<number>>['onValueCommitted']>
  >(
    (value, { event }) => {
      setDraftK(null);
      if (event.type !== 'pointercancel' && event.type !== 'touchcancel') {
        state.changeK(value);
      }
    },
    [setDraftK, state],
  );
  const knnQuizInputLayoutSlider = useMemo(
    () => (
      <Slider
        id="knn-neighbor-count"
        aria-labelledby={neighborLabelId}
        aria-valuetext={`${k} ${k === 1 ? 'Nachbar' : 'Nachbarn'}`}
        min={KNN_MIN_NEIGHBORS}
        max={KNN_MAX_NEIGHBORS}
        step={1}
        value={k}
        onValueChange={setDraftK}
        onValueCommitted={sliderOnValueCommitted}
        onPointerCancel={sliderOnPointerCancel}
        onTouchCancel={sliderOnPointerCancel}
        className="min-h-11"
      />
    ),
    [k, setDraftK, sliderOnValueCommitted, sliderOnPointerCancel],
  );
  const knnQuizInputLayoutImage = useMemo(
    () => (
      <Image
        src={example.src}
        alt={example.alt}
        width={80}
        height={80}
        sizes={`${largeViewport} 80px, 64px`}
        className={knnQuizImageClass}
      />
    ),
    [example],
  );
  return (
    <KnnQuizInputLayout
      image={knnQuizInputLayoutImage}
      slider={knnQuizInputLayoutSlider}
      progress={`K = ${state.k} · ${state.selected.length} von ${state.k} gefunden`}
    />
  );
}

export function KnnQuizAnswer({
  state,
  onKeyboardSuccess,
}: {
  state: KnnQuizState;
  onKeyboardSuccess: () => void;
}) {
  const ready = state.selected.length === state.k;
  const disabled = !ready || state.result === 'correct';
  const successTitle = state.winner === null ? 'Gleichstand erkannt!' : 'Richtig zugeordnet!';

  const chooseAnswer = useCallback(
    (signal: KnnQuizState['winner'], keyboard: boolean) => {
      if (disabled) {
        return;
      }
      state.chooseClass(signal);
      if (keyboard && signal === state.winner) {
        onKeyboardSuccess();
      }
    },
    [disabled, state, onKeyboardSuccess],
  );
  return (
    <>
      <KnnQuizChoices ready={ready} disabled={disabled} chooseAnswer={chooseAnswer} />
      <AnimatePresence initial={false}>
        {state.result && (
          <AnimatedFeedback
            key="result"
            contentKey={state.result}
            contentClassName="knn-quiz-feedback"
          >
            <Alert
              variant={state.result === 'correct' ? 'achievement' : 'destructive'}
              role="presentation"
            >
              {state.result === 'correct' ? (
                <CheckCircle2
                  className="row-span-2 size-12 text-success"
                  animate
                  persistOnAnimateEnd
                  aria-hidden="true"
                />
              ) : (
                <X animate aria-hidden="true" />
              )}
              <AlertTitle
                className={state.result === 'correct' ? 'self-end font-semibold' : undefined}
              >
                {state.result === 'correct' ? successTitle : 'Zähle noch einmal.'}
              </AlertTitle>
              <AlertDescription>{state.announcement}</AlertDescription>
            </Alert>
          </AnimatedFeedback>
        )}
      </AnimatePresence>
      <p aria-live="polite" aria-atomic="true" className="sr-only">
        {state.result === 'correct' ? `${successTitle} ${state.announcement}` : state.announcement}
      </p>
    </>
  );
}
