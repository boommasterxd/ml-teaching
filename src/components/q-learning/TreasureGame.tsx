'use client';

import { type MouseEvent, useCallback, useState } from 'react';
import { move, startRound } from '@/lib/q-learning-grid';
import { ArrowRight } from '@/components/icons/arrow-right';
import { ArrowUp } from '@/components/icons/arrow-up';
import { Board } from '@/components/QLearningGrid';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { FieldSet } from '@/components/ui/field';
import { RotateCcw } from '@/components/icons/rotate-ccw';
import { updatedEstimate } from '@/lib/q-learning-command';
import { useDrive } from './strategy-run';

const layout = ['...', 'S#G', '...'];
const wall = [layout.join('').indexOf('#')];
const start = { ...startRound(layout), layout };
type Choice = 'up' | 'right';

function route(first: Choice) {
  const steps = [start];
  const directions =
    first === 'up' ? (['up', 'right', 'right', 'down'] as const) : (['right'] as const);
  for (const direction of directions) {
    steps.push({ ...move(steps.at(-1)!, direction), layout });
  }
  return steps;
}

const paths = { up: route('up'), right: route('right') };

// One terminal action per route. Intermediate tiles only show the journey.
function preferred(first: Choice): Choice {
  const scores = { up: 0, right: 0 };
  scores[first] = updatedEstimate(0, paths[first].at(-1)!.reward);
  return scores.up > scores.right ? 'up' : 'right';
}

function Result({ first, guess }: { first: Choice; guess: Choice }) {
  const choice = preferred(first);
  return (
    <>
      <p className="text-xl font-semibold">
        {guess === choice ? 'Richtig getippt!' : 'Der Roboter hat anders gewählt.'}
      </p>
      <p>
        {first === 'right'
          ? 'Rechts hat der Roboter Punkte verloren. Darum probiert er jetzt den Weg nach oben.'
          : 'Oben hat der Roboter den Schatz gefunden. Deshalb fährt er wieder nach oben.'}
      </p>
      <p>
        Für jeden Weg merkt sich der Roboter eine Zahl. Sie zeigt, wie sehr sich der Weg für ihn
        lohnt. Diese Schätzung heißt <strong>Q-Wert</strong>.
      </p>
    </>
  );
}

function focusRestart(button: HTMLButtonElement | null) {
  if (button && document.activeElement === document.body) {
    button.focus({ preventScroll: true });
  }
}

export default function TreasureGame() {
  const [first, setFirst] = useState<Choice>();
  const [guess, setGuess] = useState<Choice>();
  const path = paths[first && guess ? preferred(first) : (first ?? 'up')];
  const {
    step,
    moving,
    start: drive,
    reset,
    finished,
  } = useDrive(path.length - 1, undefined, 0, 360);
  const position = path[step];

  const done = finished && !!guess;
  const choose = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const { value } = event.currentTarget;
      if (moving || (value !== 'up' && value !== 'right')) {
        return;
      }
      if (first) {
        setGuess(value);
      } else {
        setFirst(value);
      }
      drive();
    },
    [first, moving, drive],
  );
  const restart = useCallback(() => {
    setFirst(undefined);
    setGuess(undefined);
    reset();
  }, [reset]);
  return (
    <Card className="mx-auto grid max-w-4xl grid-cols-1 items-center gap-5 p-5 sm:grid-cols-[2fr_3fr] sm:gap-8 sm:p-8">
      <figure
        className="mx-auto w-full max-w-56 sm:max-w-64"
        aria-label="Der Roboter startet links. Rechts vor ihm steht eine Mauer, dahinter liegt der Schatz. Oben ist der Weg frei."
      >
        <Board
          layout={layout}
          row={position.row}
          column={position.column}
          highlighted={position.outcome === 'wall' ? wall : undefined}
        />
      </figure>
      <div className="grid min-w-0 gap-4">
        <div aria-live="polite" aria-atomic="true" className="grid gap-2">
          {moving && (
            <p className="font-semibold">
              {guess ? 'Der Roboter entscheidet sich …' : 'Der Roboter fährt los …'}
            </p>
          )}
          {!first && <p className="text-xl font-semibold">Welchen Weg wählst du?</p>}
          {finished && !guess && (
            <>
              <p className="font-semibold text-primary">
                {first === 'right'
                  ? 'Autsch! Mauer getroffen. −2 Punkte'
                  : 'Schatz gefunden! +10 Punkte'}
              </p>
              <p className="text-xl font-semibold">Was tippst du? Wohin fährt der Roboter jetzt?</p>
            </>
          )}
          {done && first && guess && <Result first={first} guess={guess} />}
        </div>
        {done ? (
          <Button
            variant="outline"
            className="min-h-11 justify-self-start"
            onClick={restart}
            ref={focusRestart}
          >
            <RotateCcw data-icon="inline-start" aria-hidden="true" />
            Noch einmal
          </Button>
        ) : (
          <FieldSet
            aria-label={first ? 'Dein Tipp' : 'Weg wählen'}
            className="grid grid-cols-2 gap-2 [&_button]:h-auto [&_button]:min-h-12 [&_button]:px-1 max-sm:[&_button]:flex-col"
          >
            <Button value="up" disabled={moving} focusableWhenDisabled onClick={choose}>
              <ArrowUp data-icon="inline-start" aria-hidden="true" />
              Nach oben
            </Button>
            <Button value="right" disabled={moving} focusableWhenDisabled onClick={choose}>
              <ArrowRight data-icon="inline-start" aria-hidden="true" />
              Nach rechts
            </Button>
          </FieldSet>
        )}
      </div>
    </Card>
  );
}
