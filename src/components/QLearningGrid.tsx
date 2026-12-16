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
import {
  comparisonGrid,
  comparisonReward,
  grid,
  initialRound,
  move,
  rewards,
} from '@/lib/q-learning-grid';
import { directions, isDirection } from '@/lib/q-learning-command';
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
const trailShades = ['bg-primary/10', 'bg-primary/20', 'bg-primary/30', 'bg-primary/40'] as const;

function trailShade(count: number, peak: number) {
  if (!count || !peak) {
    return undefined;
  }
  const ratio = count / peak;
  if (ratio > 0.7) {
    return trailShades[3];
  }
  if (ratio > 0.35) {
    return trailShades[2];
  }
  if (ratio > 0.1) {
    return trailShades[1];
  }
  return trailShades[0];
}

function boardCells(layout: readonly string[]) {
  const columns = layout[0].length;
  return layout.flatMap((line, row) =>
    Array.from(line, (tile, column) => ({
      tile,
      row,
      column,
      index: row * columns + column,
      id: `${row}:${column}`,
    })),
  );
}
const cells = boardCells(grid);
const comparisonCells = boardCells(comparisonGrid);
const description = grid
  .map((line, row) =>
    Array.from(line, (tile, column) =>
      tile === 'S' || tile === '#' || tile === 'G'
        ? `${landmarks[tile]} in Zeile ${row + 1}, Spalte ${column + 1}.`
        : '',
    ).join(' '),
  )
  .join(' ');

function Cell({
  tile,
  occupied,
  compact,
  trail,
  highlighted,
}: {
  tile: string;
  occupied: boolean;
  compact?: boolean;
  trail?: string;
  highlighted?: boolean;
}) {
  const points = comparisonReward(tile);
  const Marker = tile === 'S' ? CircleDot : Flag;
  return (
    <div
      className={cn(
        'relative grid aspect-square place-items-center border border-foreground/60 bg-background',
        compact ? 'rounded-md' : 'rounded-lg',
        tile !== '#' && trail,
        highlighted && 'border-primary ring-2 ring-primary/70',
        tile === '#' && 'bg-foreground text-background',
        occupied && 'border-primary bg-primary text-primary-foreground',
      )}
    >
      {tile === '#' && <BrickWall className="size-4/5" />}
      {occupied && <Bot className={points ? 'size-1/2 self-end' : 'size-3/5'} />}
      {points && (
        <span
          className={cn(
            'font-bold tabular-nums',
            compact ? 'text-xs sm:text-sm' : undefined,
            occupied && 'absolute top-0.5 text-[10px] leading-none',
          )}
        >
          +{points}
        </span>
      )}
      {(tile === 'G' || tile === 'S') && (
        <Marker className={occupied ? 'absolute top-[5%] right-[5%] size-1/4' : 'size-1/2'} />
      )}
    </div>
  );
}

export function Board({
  row,
  column,
  comparison,
  visits,
  highlighted,
}: Pick<typeof initialRound, 'row' | 'column' | 'comparison'> & {
  visits?: Record<number, number>;
  highlighted?: readonly number[];
}) {
  const peak = visits ? Math.max(0, ...Object.values(visits)) : 0;
  return (
    <div
      className={comparison ? 'grid grid-cols-7 gap-1' : 'grid grid-cols-5 gap-1.5'}
      aria-hidden="true"
    >
      {(comparison ? comparisonCells : cells).map((cell) => (
        <Cell
          key={cell.id}
          tile={cell.tile}
          occupied={row === cell.row && column === cell.column}
          compact={comparison}
          trail={visits ? trailShade(visits[cell.index] ?? 0, peak) : undefined}
          highlighted={highlighted?.includes(cell.index)}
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
