'use client';

import { KnnQuizAnswer, KnnQuizInput } from './KnnQuizControls';
import { KnnQuizLayout, KnnQuizRestart } from './KnnQuizLayout';
import { useCallback, useMemo, useRef } from 'react';
import KnnQuizPlot from './KnnQuizPlot';
import { useKnnQuiz } from './useKnnQuiz';

export default function KnnQuiz() {
  const state = useKnnQuiz();
  const restartButton = useRef<HTMLButtonElement>(null);
  const knnQuizAnswerOnKeyboardSuccess = useCallback(
    () => restartButton.current?.focus(),
    [restartButton],
  );
  const knnQuizLayoutAnswer = useMemo(
    () => <KnnQuizAnswer state={state} onKeyboardSuccess={knnQuizAnswerOnKeyboardSuccess} />,
    [state, knnQuizAnswerOnKeyboardSuccess],
  );
  const knnQuizLayoutFigure = useMemo(() => <KnnQuizPlot state={state} />, [state]);
  const knnQuizLayoutInput = useMemo(() => <KnnQuizInput state={state} />, [state]);
  const knnQuizLayoutRestart = useMemo(
    () => <KnnQuizRestart ref={restartButton} onClick={state.restart} />,
    [restartButton, state],
  );
  return (
    <KnnQuizLayout
      restart={knnQuizLayoutRestart}
      input={knnQuizLayoutInput}
      figure={knnQuizLayoutFigure}
      answer={knnQuizLayoutAnswer}
    />
  );
}
