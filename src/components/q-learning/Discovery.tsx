import { type Direction, initialRound } from '@/lib/q-learning-grid';
import { type Machine, directions, executeStep, isDirection } from '@/lib/q-learning-command';
import { type MouseEvent, useCallback, useState } from 'react';
import QLearningGrid, { DirectionButtons } from '@/components/QLearningGrid';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { FieldSet } from '@/components/ui/field';
import { Heading } from '@/components/ui/typography';
import { number } from '@/lib/q-learning-example';

const start: Machine = { round: initialRound, learning: { table: {} } };

function explain({ round, learning }: Machine) {
  const { last, update } = learning;
  if (!last || !update) {
    return 'Zu Beginn stehen alle vier Q-Werte auf 0.';
  }
  const reason = {
    wall: 'Die Mauer kostet 2 Punkte.',
    edge: 'Am Rand verlierst du 2 Punkte.',
    free: 'Ein Schritt kostet 1 Punkt.',
    goal: 'Der Schatz bringt 10 Punkte!',
    start: '',
  }[round.outcome];
  const trend = update.value > last.old ? 'steigt' : 'sinkt';
  const change = number(update.value) === number(last.old) ? 'bleibt gleich' : trend;
  return `${reason} Der Q-Wert für „nach ${directions[last.direction]}“ am Ausgangsfeld ${change} (${number(last.old)} → ${number(update.value)}).`;
}

function predictionResult(machine: Machine, guess: Direction) {
  const last = machine.learning.last!;
  const correct = guess === last.direction;
  return `${correct ? 'Richtig!' : 'Du hast auf „' + directions[guess] + '“ getippt.'} Der Roboter wählt „${directions[last.direction]}“, weil ${number(last.old)} der höchste Q-Wert war. ${explain(machine)}`;
}

export default function Discovery({
  active,
  step,
  complete,
  advance,
}: {
  active: boolean;
  step: number;
  complete: (task: number) => void;
  advance: () => void;
}) {
  const [manual, setManual] = useState(start);
  const [beforeGoal, remember] = useState<Machine>();
  const [prediction, setPrediction] = useState<Machine>();
  const [guess, setGuess] = useState<Direction>();
  const predict = step === 2;
  const machine = predict ? (prediction ?? beforeGoal ?? start) : manual;
  const goal = machine.round.outcome === 'goal';
  const reset = useCallback(() => {
    if (predict) {
      setPrediction(undefined);
      setGuess(undefined);
    } else {
      setManual(start);
    }
  }, [predict]);
  const choose = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const direction = event.currentTarget.value;
      if (!isDirection(direction) || goal) {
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
      setManual(next);
      if (next.round.outcome === 'goal') {
        complete(1);
        setPrediction(undefined);
        setGuess(undefined);
        remember({ round: machine.round, learning: { table: next.learning.table } });
      }
    },
    [machine, goal, predict, complete],
  );
  if (!active) {
    return null;
  }
  const prompt = predict ? 'Vergleiche die vier Werte in der Tabelle.' : explain(machine);
  return (
    <Card
      id="spielfeld"
      tabIndex={-1}
      className="control-focus col-span-full mx-auto grid w-full max-w-5xl min-w-0 grid-cols-1 gap-3 p-3 sm:p-5 md:grid-cols-[2fr_3fr] md:gap-8"
    >
      <QLearningGrid machine={machine} locked={false} automatic={false} predict={predict && !guess}>
        <Heading className="control-focus scroll-mt-24 border-0 pb-0 text-xl" aria-live="polite">
          {predict ? 'Aufgabe 2 · Was wählt der Roboter?' : 'Aufgabe 1 · Punkte sammeln'}
        </Heading>
        <p className="text-sm">
          {predict
            ? 'Zurück vor dem Schatz! Der Roboter wählt den höchsten Q-Wert. Tippe auf die Richtung, die er nehmen wird.'
            : 'Fahre zuerst nach rechts gegen die Mauer. Beobachte den Q-Wert. Finde dann den Weg zum Schatz.'}
        </p>
        <FieldSet
          aria-label={predict ? 'Richtung vorhersagen' : 'Roboter bewegen'}
          className="grid grid-cols-4 gap-1 [&_button]:flex-col [&_button]:gap-1 [&_button]:px-1 [&_button]:py-2 [&_button]:h-auto"
        >
          <DirectionButtons labeled onClick={choose} disabled={goal} />
        </FieldSet>
        <output className="text-sm font-medium">
          {predict && guess ? predictionResult(machine, guess) : prompt}
        </output>
        <div className="flex flex-wrap gap-2">
          {goal && (
            <Button className="min-h-11 h-auto whitespace-normal" onClick={advance}>
              Nächste Aufgabe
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
