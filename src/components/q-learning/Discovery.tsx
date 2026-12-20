import { type Direction, initialRound } from '@/lib/q-learning-grid';
import { type Machine, directions, executeStep, isDirection } from '@/lib/q-learning-command';
import { type MouseEvent, useCallback, useMemo, useState } from 'react';
import QLearningGrid, { DirectionButtons } from '@/components/QLearningGrid';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { FieldSet } from '@/components/ui/field';
import { Heading } from '@/components/ui/typography';
import StepFeedback from './StepFeedback';
import { number } from '@/lib/q-learning-example';

const start: Machine = { round: initialRound, learning: { table: {} } };

function predictionExample(): Machine {
  const round = { ...initialRound, row: 0, column: 4, outcome: 'free' as const };
  const result = executeStep({
    ...start,
    round,
    type: 'move',
    direction: 'down',
    autoLearn: true,
    runId: 0,
    blockId: 'prediction',
  })!;
  return { round, learning: { table: result.learning.table } };
}

const example = predictionExample();

function predictionResult(machine: Machine, guess: Direction) {
  const last = machine.learning.last!;
  const correct = guess === last.direction;
  return `${correct ? 'Richtig!' : 'Du hast auf „' + directions[guess] + '“ getippt.'} Der Roboter wählt „${directions[last.direction]}“, weil ${number(last.old)} der höchste Q-Wert war.`;
}

function useManualSteps(complete: (step: number) => void) {
  const [manual, setManual] = useState(start);
  const [pending, pause] = useState<Machine>();
  const [correct, report] = useState<boolean>();
  const [beforeGoal, remember] = useState<Machine>();
  const visible = useMemo(
    () =>
      pending
        ? {
            round: pending.round,
            learning: { table: manual.learning.table, last: pending.learning.last },
          }
        : manual,
    [manual, pending],
  );
  const reset = useCallback(() => {
    setManual(start);
    pause(undefined);
    report(undefined);
  }, []);
  const move = useCallback((next: Machine) => {
    report(undefined);
    if (next.round.steps === 1 || next.round.outcome === 'goal') {
      pause(next);
    } else {
      setManual(next);
    }
  }, []);
  const answer = useCallback(
    (higher: boolean) => {
      if (!pending?.learning.update || !pending.learning.last) {
        return;
      }
      const increased = pending.learning.update.value > pending.learning.last.old;
      report(higher === increased);
      if (pending.round.outcome === 'goal') {
        remember({ round: manual.round, learning: { table: pending.learning.table } });
        complete(1);
      }
      setManual(pending);
      pause(undefined);
    },
    [pending, manual, complete],
  );
  return { visible, beforeGoal, correct, reset, move, answer: pending ? answer : undefined };
}

function instruction(predict: boolean, machine: Machine) {
  if (machine === example) {
    return 'Hier siehst du ein Beispiel mit vorbereiteten Q-Werten. Welche Richtung hat den höchsten Wert?';
  }
  if (predict) {
    return 'Der Roboter wählt die Richtung mit dem höchsten Q-Wert. Tippe auf die Richtung, die er nehmen wird.';
  }
  if (!machine.round.steps) {
    return 'Fahre zuerst nach rechts gegen die Mauer. Was lernt der Roboter dabei?';
  }
  if (machine.round.outcome === 'goal') {
    return 'Wie bewertet der Roboter den letzten Schritt zum Schatz?';
  }
  return 'Finde den Weg zum Schatz. Beobachte, wie sich die Q-Werte ändern.';
}

type DiscoveryProps = {
  active: boolean;
  step: number;
  complete: (task: number) => void;
  advance: () => void;
};

export default function Discovery({ active, step, complete, advance }: DiscoveryProps) {
  const { visible, beforeGoal, correct, reset: restart, move, answer } = useManualSteps(complete);
  const [prediction, setPrediction] = useState<Machine>();
  const [guess, setGuess] = useState<Direction>();
  const predict = step === 2;
  const machine = predict ? (prediction ?? beforeGoal ?? example) : visible;
  const asking = !predict && !!answer;
  const goal = !asking && machine.round.outcome === 'goal';
  const reset = useCallback(() => {
    if (predict) {
      setPrediction(undefined);
      setGuess(undefined);
    } else {
      restart();
    }
  }, [predict, restart]);
  const choose = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const direction = event.currentTarget.value;
      if (!isDirection(direction) || goal || asking) {
        return;
      }
      const request = { ...machine, runId: 0, blockId: 'discovery' };
      const choice = predict && executeStep({ ...request, type: 'greedy' });
      const next = choice
        ? executeStep({ ...choice, type: 'act', autoLearn: true })
        : executeStep({ ...request, type: 'move', direction, autoLearn: true });
      if (!next) {
        return;
      }
      if (predict) {
        setGuess(direction);
        setPrediction(next);
        complete(2);
        return;
      }
      move(next);
      if (next.round.outcome === 'goal') {
        setPrediction(undefined);
        setGuess(undefined);
      }
    },
    [machine, goal, asking, predict, complete, move],
  );
  if (!active) {
    return null;
  }

  return (
    <Card
      id="spielfeld"
      tabIndex={-1}
      className="control-focus col-span-full mx-auto grid w-full max-w-5xl min-w-0 grid-cols-1 gap-3 p-3 sm:p-5 md:grid-cols-[2fr_3fr] md:gap-8"
    >
      <QLearningGrid
        machine={machine}
        locked={false}
        automatic={false}
        thoughts
        predict={predict && !guess}
      >
        <Heading className="control-focus scroll-mt-24 border-0 pb-0 text-xl" aria-live="polite">
          {predict ? 'Was wählt der Roboter?' : 'Was merkt sich der Roboter?'}
        </Heading>
        <p className="text-sm">{instruction(predict, machine)}</p>
        {!predict && <StepFeedback machine={machine} answer={answer} correct={correct} />}
        {!asking && !goal && (
          <FieldSet
            aria-label={predict ? 'Richtung vorhersagen' : 'Roboter bewegen'}
            className="grid grid-cols-4 gap-1 [&_button]:flex-col [&_button]:gap-1 [&_button]:px-1 [&_button]:py-2 [&_button]:h-auto"
          >
            <DirectionButtons labeled onClick={choose} disabled={false} />
          </FieldSet>
        )}
        {predict && (
          <output className="text-sm font-medium">
            {guess ? predictionResult(machine, guess) : 'Vergleiche die vier Werte in der Tabelle.'}
          </output>
        )}
        {predict && guess && <StepFeedback machine={machine} />}
        <div className="flex flex-wrap gap-2">
          {goal && (
            <Button className="min-h-11 h-auto whitespace-normal" onClick={advance}>
              Nächste Übung
            </Button>
          )}
          <Button className="min-h-11" variant="ghost" onClick={reset}>
            {predict ? 'Noch einmal tippen' : 'Von vorn beginnen'}
          </Button>
        </div>
      </QLearningGrid>
    </Card>
  );
}
