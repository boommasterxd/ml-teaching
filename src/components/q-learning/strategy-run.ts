import { type TrainingState, createTraining, initialTraining } from './training-run';
import { comparisonGoals, comparisonPosition, comparisonStart } from '@/lib/q-learning-grid';
import { useCallback, useEffect, useState } from 'react';
import { movesPerRound } from '@/lib/q-learning-training';
import { testMove } from '@/lib/q-learning-strategy';
import { useAfterRobotStep } from './use-after-robot-step';
import { useShouldReduceMotion } from '@animate-ui/react/utils/motion';

function goalDelta(previous: TrainingState, next: TrainingState) {
  if (next.phase !== 'running') {
    return { hits: [] as number[], spot: undefined };
  }
  const hits: number[] = [];
  const nextLow = next.visits?.[comparisonGoals.L] ?? 0;
  const nextHigh = next.visits?.[comparisonGoals.H] ?? 0;
  const hitLow = nextLow > (previous.visits?.[comparisonGoals.L] ?? 0);
  const hitHigh = nextHigh > (previous.visits?.[comparisonGoals.H] ?? 0);
  if (hitLow) {
    hits.push(comparisonGoals.L);
  }
  if (hitHigh) {
    hits.push(comparisonGoals.H);
  }
  if (hitHigh && nextHigh <= 3) {
    return { hits, spot: comparisonPosition(comparisonGoals.H) };
  }
  if (hitLow && nextLow <= 3) {
    return { hits, spot: comparisonPosition(comparisonGoals.L) };
  }
  return { hits, spot: undefined };
}

export type Contestant = {
  rate: number;
  training: TrainingState;
  path: (typeof comparisonStart)[];
};

export function contestant(rate: number, training: TrainingState): Contestant {
  return { rate, training, path: testPath(comparisonStart, training.learning) };
}
export function testPath(start: typeof comparisonStart, learning: TrainingState['learning']) {
  const path = [start];
  let round = start;
  while (round.outcome !== 'goal' && round.steps < movesPerRound) {
    round = testMove({ round, learning });
    const repeated =
      !!start.layout &&
      path.some((previous) => previous.row === round.row && previous.column === round.column);
    path.push(round);
    if (repeated) {
      break;
    }
  }
  return path;
}

export function useComparison(saved?: Contestant) {
  const [feedback, setFeedback] = useState<{
    training: TrainingState;
    hits: number[];
    spot?: { row: number; column: number };
  }>({ training: saved?.training ?? initialTraining, hits: [] });
  const update = useCallback((next: TrainingState) => {
    setFeedback((prev) => ({ training: next, ...goalDelta(prev.training, next) }));
  }, []);
  const [trainer] = useState(() => createTraining(update));
  useEffect(() => trainer.dispose, [trainer]);
  return { ...feedback, trainer };
}

export function useDrive(length: number, finish?: () => void, initial = 0, delay = 180) {
  const [step, setStep] = useState(initial);
  const [moving, move] = useState(false);
  const reduce = useShouldReduceMotion();
  const reset = useCallback(() => {
    move(false);
    setStep(0);
  }, []);
  const start = useCallback(() => {
    setStep(0);
    move(true);
  }, []);
  const arriving = moving && step === length && !!finish;
  useAfterRobotStep(arriving, () => {
    move(false);
    finish?.();
  });
  useEffect(() => {
    if (!moving || arriving) {
      return undefined;
    }
    const timer = window.setTimeout(
      () => {
        const next = reduce ? length : step + 1;
        setStep(next);
        if (next >= length && !finish) {
          move(false);
        }
      },
      reduce ? 0 : delay,
    );
    return () => window.clearTimeout(timer);
  }, [moving, arriving, step, length, reduce, finish, delay]);
  return { step, moving, start, reset, finished: !moving && length > 0 && step === length };
}
