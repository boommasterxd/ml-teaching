'use client';

import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  KnnQuizChoices,
  KnnQuizFigure,
  KnnQuizInputLayout,
  KnnQuizLayout,
  KnnQuizRestart,
} from './KnnQuizLayout';
import { useEffect, useMemo, useRef, useState } from 'react';
import Button from '@/components/Button';
import { RotateCcw } from '@/components/icons/rotate-ccw';
import { Text } from '@/components/ui/typography';
import { createRetryableLoader } from '@/lib/create-retryable-loader';
import { useCallback } from 'react';
import { useInView } from 'motion/react';
const knnQuizLayoutAnswer = <KnnQuizChoices />;
const knnQuizLayoutInput = <KnnQuizInputLayout />;
const knnQuizLayoutRestart = <KnnQuizRestart />;

const prepareQuiz = createRetryableLoader(() => import('./KnnQuiz'));

function useQuizLoader() {
  const area = useRef<HTMLFieldSetElement>(null);
  const retry = useRef<HTMLButtonElement>(null);
  const near = useInView(area, { margin: '240px 0px', once: true });
  const [hasIntent, setHasIntent] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [failedAttempt, setFailedAttempt] = useState<number | null>(null);
  const [Quiz, setQuiz] = useState<typeof import('./KnnQuiz').default | null>(null);
  const shouldLoad = near || hasIntent;
  const failed = failedAttempt === attempt;

  useEffect(() => {
    if (!shouldLoad) {
      return;
    }
    let active = true;
    void prepareQuiz().then(
      (module) => {
        if (!active) {
          return;
        }
        if (retry.current === document.activeElement) {
          area.current?.focus({ preventScroll: true });
        }
        setQuiz(() => module.default);
      },
      () => {
        if (active) {
          setFailedAttempt(attempt);
        }
      },
    );
    return () => {
      active = false;
    };
  }, [attempt, shouldLoad]);

  useEffect(() => {
    const container = area.current;
    if (!container || shouldLoad) {
      return;
    }
    const prepare = () => setHasIntent(true);
    const controller = new AbortController();
    for (const event of ['focusin', 'pointerenter', 'pointerdown']) {
      container.addEventListener(event, prepare, { signal: controller.signal });
    }
    return () => controller.abort();
  }, [shouldLoad]);
  return { area, retry, Quiz, failed, attempt, setAttempt, failedAttempt };
}
export default function DeferredKnnQuiz() {
  const { area, retry, Quiz, failed, attempt, setAttempt, failedAttempt } = useQuizLoader();
  const retryQuiz = useCallback(() => {
    if (failed) {
      setAttempt(attempt + 1);
    }
  }, [failed, attempt, setAttempt]);
  const knnQuizFigurePlot = useMemo(
    () => (
      <div className="knn-quiz-plot grid place-items-center">
        <div className="flex min-w-0 max-w-full flex-col items-center gap-3 p-2 text-center">
          <Text aria-live="polite" variant="muted" className={failed ? 'sr-only' : undefined}>
            {!failed && 'Die Übung wird geladen …'}
          </Text>
          {failed && (
            <Alert variant="destructive">
              <AlertDescription>Die Übung konnte nicht geladen werden.</AlertDescription>
            </Alert>
          )}
          {failedAttempt !== null && (
            <Button
              ref={retry}
              variant="outline"
              aria-disabled={!failed || undefined}
              onClick={retryQuiz}
            >
              <RotateCcw data-icon="inline-start" aria-hidden="true" />
              Erneut versuchen
            </Button>
          )}
        </div>
      </div>
    ),
    [failed, failedAttempt, retry, retryQuiz],
  );
  const knnQuizLayoutFigure = useMemo(
    () => <KnnQuizFigure plot={knnQuizFigurePlot} />,
    [knnQuizFigurePlot],
  );
  return (
    <fieldset
      ref={area}

      aria-label="KNN-Übung"
      tabIndex={Quiz ? -1 : 0}
    >
      {Quiz ? (
        <Quiz />
      ) : (
        <KnnQuizLayout
          restart={knnQuizLayoutRestart}
          input={knnQuizLayoutInput}
          figure={knnQuizLayoutFigure}
          answer={knnQuizLayoutAnswer}
        />
      )}
    </fieldset>
  );
}
