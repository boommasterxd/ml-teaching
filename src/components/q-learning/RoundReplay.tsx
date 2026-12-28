'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Heading, Text } from '@/components/ui/typography';
import {
  type Machine,
  adjustValue,
  executeStep,
  percentages,
  valuesAt,
} from '@/lib/q-learning-command';
import { useMemo, useState } from 'react';
import { Collapsible } from '@/components/ui/collapsible';
import { Item } from '@/components/ui/item';
import { Slider } from '@/components/ui/slider';
import { directionIcons } from './direction-icons';
import { initialRound } from '@/lib/q-learning-grid';
import { number } from '@/lib/q-learning-example';
import { useControlHydrated } from '@/components/ui/use-control-hydration';

const stepElement = <span />;
const path = [
  { field: 2, direction: 'right' },
  { field: 3, direction: 'right' },
  { field: 4, direction: 'down' },
] as const;
const rounds = 12;
const start = { ...initialRound, row: 0, column: 2, outcome: 'free' as const };

function replay(rate: number, future: number) {
  const history: Machine[] = [{ round: start, learning: { table: {} } }];
  for (let i = 0; i < rounds; i++) {
    let machine: Machine = { round: start, learning: { table: history[i].learning.table } };
    for (const { direction } of path) {
      const step = executeStep({
        ...machine,
        type: 'move',
        direction,
        runId: 0,
        blockId: 'replay',
      })!;
      const target = step.round.reward + future * step.learning.last!.best;
      machine = adjustValue(step, target, rate)!;
    }
    history.push(machine);
  }
  return history;
}

function Setting({
  label,
  value,
  change,
}: {
  label: string;
  value: number;
  change: (value: number) => void;
}) {
  return (
    <div>
      <p>
        {label} · {value} %
      </p>
      <Slider
        className="min-h-11"
        aria-label={label}
        aria-valuetext={value + ' Prozent'}
        value={value}
        step={10}
        onValueChange={change}
      />
    </div>
  );
}

function explain(round: number, rate: number, future: number) {
  if (!round) {
    return 'Vor dem ersten Versuch stehen alle Schätzungen auf null.';
  }
  if (!rate) {
    return 'Bei 0 % Lernrate behält der Roboter immer seine alte Schätzung. Auch der Schatz ändert daran nichts.';
  }
  if (!future) {
    return 'Ohne Blick in die Zukunft zählen nur die Punkte des jeweiligen Schritts. Der Schatz hilft den früheren Schritten nie.';
  }
  if (round === 1) {
    return 'Nur beim letzten Schritt bekommt der Roboter die zehn Punkte. Als er die beiden ersten Schritte bewertet hat, wusste er noch nichts vom Schatz.';
  }
  if (round === 2) {
    return 'Jetzt kennt der Roboter den Wert des letzten Schritts. Davon profitiert der zweite Schritt. Beim ersten war diese neue Information noch nicht da.';
  }
  return 'Für den ersten Schritt zählt der beste Wert am zweiten Feld. Erst wenn der Weg zum Schatz dort die anderen Richtungen schlägt, wirkt der Schatz bis zum ersten Schritt zurück.';
}

export default function RoundReplay({
  showLearningRate,
  fullValue,
}: {
  showLearningRate: boolean;
  fullValue: boolean;
}) {
  const hydrated = useControlHydrated();
  const [round, setRound] = useState(1);
  const [learningRate, setRate] = useState(percentages.rate);
  const rate = showLearningRate ? learningRate : 100;
  const [future, setFuture] = useState(fullValue ? 100 : percentages.discount);
  const history = useMemo(() => replay(rate / 100, future / 100), [rate, future]);
  return (
    <section className="mx-auto max-w-4xl py-4" aria-labelledby="round-replay">
      <Heading id="round-replay" className="mb-3 text-2xl">
        Wie weit wirkt der Schatz zurück?
      </Heading>
      <Text>
        Der Roboter fährt immer die letzten drei Schritte über der Mauer. Schiebe den Regler von
        Runde 1 auf 2. Welcher Q-Wert steigt schon vor dem Schatz?
      </Text>
      <Card className="mt-6">
        <CardHeader>
          <CardTitle as="h3">
            Runde {round} von {rounds}
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3">
          {hydrated ? (
            <Slider
              className="min-h-11"
              aria-label="Trainingsrunde"
              aria-valuetext={'Runde ' + round}
              max={rounds}
              value={round}
              onValueChange={setRound}
            />
          ) : (
            <div className="min-h-11" />
          )}
          <output className="grid gap-4">
            <span className="grid gap-2 sm:grid-cols-3">
              {path.map(({ direction, field }, index) => {
                const Icon = directionIcons[direction];
                const value = valuesAt(history[round].learning, field)[direction];
                const old = valuesAt(history[Math.max(0, round - 1)].learning, field)[direction];
                return (
                  <Item
                    key={field}
                    render={stepElement}
                    variant="muted"
                    className="grid gap-1 rounded-xl border-0 bg-muted p-3 tabular-nums"
                  >
                    <strong className="flex items-center gap-1">
                      {index + 1}. <Icon aria-hidden="true" className="size-4" />
                      {direction === 'down' ? 'Zum Schatz' : 'Nach rechts'}
                    </strong>
                    <span>{index === 2 ? '+10 Punkte' : '−1 Punkt'}</span>
                    <span>
                      Q-Wert {number(old)} → <strong>{number(value)}</strong>
                    </span>
                  </Item>
                );
              })}
            </span>
            <span>{explain(round, rate, future)}</span>
          </output>
          {hydrated && !fullValue && (
            <Collapsible className="border-t" label="Experiment · Wie lernt der Roboter?">
              {showLearningRate && (
                <Setting
                  label="Wie stark zählt die neue Erfahrung? (Lernrate)"
                  value={rate}
                  change={setRate}
                />
              )}
              <Setting label="Wie stark zählt die Zukunft?" value={future} change={setFuture} />
              <p>
                Alle Runden werden mit deinen Einstellungen neu berechnet. Probiere 0 % und 100 %
                aus.
              </p>
            </Collapsible>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
