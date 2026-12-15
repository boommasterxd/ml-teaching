'use client';

import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bot,
  BrickWall,
  CircleDot,
  Flag,
} from 'lucide-react';
import { type MouseEvent, useCallback } from 'react';
import { directions, isDirection } from '@/lib/q-learning-command';
import { grid, initialRound, move, rewards } from '@/lib/q-learning-grid';
import { Button } from './ui/button';
import { FieldSet } from './ui/field';
import { Text } from './ui/typography';
import { cn } from '@/lib/utils';

const controls = [
  ['left', 'Links', ArrowLeft],
  ['up', 'Oben', ArrowUp],
  ['down', 'Unten', ArrowDown],
  ['right', 'Rechts', ArrowRight],
] as const;

const feedback = {
  start: 'Start',
  free: 'Freies Feld',
  wall: 'Mauer',
  edge: 'Rand',
  goal: 'Ziel erreicht!',
};

const landmarks = { S: 'Start', '#': 'Mauer', G: 'Ziel' };
const cells = grid.flatMap((line, row) =>
  Array.from(line, (tile, column) => ({ tile, row, column, id: `${row}:${column}` })),
);
const description = grid
  .map((line, row) =>
    Array.from(line, (tile, column) =>
      tile === 'S' || tile === '#' || tile === 'G'
        ? `${landmarks[tile]} in Zeile ${row + 1}, Spalte ${column + 1}.`
        : '',
    ).join(' '),
  )
  .join(' ');

function Cell({ tile, occupied }: { tile: string; occupied: boolean }) {
  const Marker = tile === 'S' ? CircleDot : Flag;
  return (
    <div
      className={cn(
        'relative grid aspect-square place-items-center rounded-lg border border-foreground/60 bg-background',
        tile === '#' && 'bg-foreground text-background',
        occupied && 'border-primary bg-primary text-primary-foreground',
      )}
    >
      {tile === '#' && <BrickWall className="size-4/5" />}
      {occupied && <Bot className="size-3/5" />}
      {(tile === 'G' || tile === 'S') && (
        <Marker className={occupied ? 'absolute top-[5%] right-[5%] size-1/4' : 'size-1/2'} />
      )}
    </div>
  );
}

function Board({ row, column }: { row: number; column: number }) {
  return (
    <div className="grid grid-cols-5 gap-1.5" aria-hidden="true">
      {cells.map((cell) => (
        <Cell
          key={cell.id}
          tile={cell.tile}
          occupied={row === cell.row && column === cell.column}
        />
      ))}
    </div>
  );
}

function Legend() {
  return (
    <figcaption className="grid gap-2 text-center text-sm text-balance">
      <div className="[&_svg]:inline [&_svg]:size-4 [&_svg]:align-text-bottom" aria-hidden="true">
        <span className="whitespace-nowrap">
          <Bot /> Roboter
        </span>{' '}
        ·{' '}
        <span className="whitespace-nowrap">
          <CircleDot /> Start
        </span>{' '}
        ·{' '}
        <span className="whitespace-nowrap">
          <BrickWall /> Mauer
        </span>{' '}
        ·{' '}
        <span className="whitespace-nowrap">
          <Flag /> Ziel
        </span>
      </div>
      <Text variant="muted">
        Freies Feld −{-rewards.free} · Mauer oder Rand −{-rewards.blocked} · Ziel +{rewards.goal}
      </Text>
    </figcaption>
  );
}

export function RoundResult({ round, compact }: { round: typeof initialRound; compact?: boolean }) {
  const { row, column, steps, points, outcome, direction, reward } = round;
  const lastMove = direction ? `Nach ${directions[direction]}` : 'Keine Richtung';
  const score = `${reward > 0 ? '+' : ''}${String(reward).replace('-', '−')} ${Math.abs(reward) === 1 ? 'Punkt' : 'Punkte'}`;
  return (
    <div className="grid gap-1 text-center tabular-nums">
      <Text variant="small">
        {compact
          ? `Z${row + 1} · S${column + 1} · ${lastMove} · ${score}`
          : `${feedback[outcome]} · Zeile ${row + 1}, Spalte ${column + 1}`}
      </Text>
      {!compact && (
        <Text variant="muted">
          {lastMove} · {score}
        </Text>
      )}
      <Text variant="small">
        {steps} {steps === 1 ? 'Schritt' : 'Schritte'} · Gesamt: {String(points).replace('-', '−')}{' '}
        {Math.abs(points) === 1 ? 'Punkt' : 'Punkte'}
      </Text>
    </div>
  );
}

export default function QLearningGrid({
  round,
  onChange,
  locked,
  automatic,
}: {
  round: typeof initialRound;
  onChange?: (round: typeof initialRound) => void;
  locked: boolean;
  automatic: boolean;
}) {
  const { row, column, outcome } = round;
  const moveRobot = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const { value } = event.currentTarget;
      if (isDirection(value)) {
        onChange?.(move(round, value));
      }
    },
    [onChange, round],
  );
  const reset = useCallback(() => onChange?.(initialRound), [onChange]);
  return (
    <div className="mx-auto grid max-w-sm gap-4">
      <div aria-live={automatic ? 'off' : 'polite'} aria-atomic="true">
        <RoundResult round={round} />
      </div>
      <figure
        className="grid gap-3"
        aria-label={`${grid.length} Zeilen und ${grid[0].length} Spalten. ${description}`}
      >
        <Board row={row} column={column} />
        <Legend />
      </figure>
      {onChange && (
        <FieldSet
          aria-label="Roboter bewegen"
          className="min-w-0 flex-row flex-wrap justify-center gap-2"
        >
          {controls.map(([direction, label, Icon]) => (
            <Button
              key={direction}
              value={direction}
              size="icon-lg"
              className="size-11"
              aria-label={label}
              disabled={locked || outcome === 'goal'}
              focusableWhenDisabled
              onClick={moveRobot}
            >
              <Icon aria-hidden="true" />
            </Button>
          ))}
          <Button variant="outline" className="h-11" onClick={reset}>
            Neuer Versuch
          </Button>
        </FieldSet>
      )}
    </div>
  );
}
