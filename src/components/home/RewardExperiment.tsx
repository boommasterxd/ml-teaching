'use client';

import { Alert, AlertDescription } from '../ui/alert';
import { type Goal, RewardBoard, routes } from './RewardBoard';
import { useCallback, useRef, useState } from 'react';
import { Button } from '../ui/button';
import RewardPath from './RewardPath';
import { useInView } from 'motion/react';
import { usePageVisible } from '@animate-ui/react/utils/use-page-visible';

export default function RewardExperiment() {
  const [goal, setGoal] = useState<Goal | null>(null);
  const [sequence, setSequence] = useState(0);
  const board = useRef<HTMLDivElement>(null);
  const inView = useInView(board, { amount: 0.2 });
  const pageVisible = usePageVisible();
  const firstAction = useRef<HTMLButtonElement>(null);
  const tryGoal = useCallback((next: Goal) => {
    setGoal(next);
    setSequence((value) => value + 1);
  }, []);

  return (
    <div className="reward-experiment">
      <div className="reward-experiment-controls mobile-action-pair">
        <Button
          ref={firstAction}
          variant="outline"
          onClick={useCallback(() => tryGoal('star'), [tryGoal])}
        >
          Stern belohnen
        </Button>
        <Button variant="outline" onClick={useCallback(() => tryGoal('treasure'), [tryGoal])}>
          Schatz belohnen
        </Button>
        <Button
          className="reward-experiment-reset"
          variant="ghost"
          disabled={!goal}
          onClick={useCallback(() => {
            setGoal(null);
            firstAction.current?.focus();
          }, [setGoal, firstAction])}
        >
          Zurücksetzen
        </Button>
      </div>
      <div ref={board} className="reward-experiment-stage">
        <RewardBoard highlightedGoal={goal}>
          {goal && <RewardPath key={sequence} goal={goal} playing={inView && pageVisible} />}
        </RewardBoard>
      </div>
      <Alert role={undefined} aria-live="polite" aria-atomic="true">
        <AlertDescription>
          {goal
            ? `${routes[goal].name}: +10 Belohnung · ${routes[goal].steps} Schritte`
            : 'Noch kein Ziel belohnt'}
        </AlertDescription>
      </Alert>
    </div>
  );
}
