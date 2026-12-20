'use client';

import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bot,
  BrickWall,
  CircleDot,
  Gem,
} from 'lucide-react';
import FieldChoice, { type Inspection } from './q-learning/FieldChoice';
import {
  type Learning,
  type Machine,
  cellIndex,
  directions,
  isDirection,
} from '@/lib/q-learning-command';
import { type MouseEvent, type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import {
  comparisonGrid,
  comparisonReward,
  grid,
  initialRound,
  move,
  returnGrid,
  rewards,
  wallIndex,
  wallStart,
} from '@/lib/q-learning-grid';
import { Button } from './ui/button';
import { FieldSet } from './ui/field';
import { Label } from './ui/label';
import LearningTable from './q-learning/LearningTable';
import { Switch } from './ui/switch';
import { Text } from './ui/typography';
import WorkspaceHeading from './q-learning/WorkspaceHeading';
import { cn } from '@/lib/utils';

const controls = [
  ['up', 'Oben', ArrowUp],
  ['right', 'Rechts', ArrowRight],
  ['down', 'Unten', ArrowDown],
  ['left', 'Links', ArrowLeft],
] as const;

const feedback = {
  start: 'Start',
  free: 'Freies Feld',
  wall: 'Mauer',
  edge: 'Rand',
  goal: 'Ziel erreicht!',
};

const landmarks = { S: 'Start', '#': 'Mauer', G: 'Schatz' };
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
const returnCells = boardCells(returnGrid);
const comparisonCells = boardCells(comparisonGrid);
function tileName(tile: string) {
  return tile === 'S' || tile === '#' || tile === 'G' ? landmarks[tile] : 'frei';
}
function describe(layout: readonly string[]) {
  return layout
    .map((line, row) =>
      Array.from(line, (tile, column) =>
        tile === 'S' || tile === '#' || tile === 'G'
          ? `${landmarks[tile]} in Zeile ${row + 1}, Spalte ${column + 1}.`
          : '',
      ).join(' '),
    )
    .join(' ');
}

const returnDescription = describe(returnGrid);

function Cell({
  tile,
  occupied,
  compact,
  trail,
  highlighted,
  children,
}: {
  children?: ReactNode;
  tile: string;
  occupied: boolean;
  compact?: boolean;
  trail?: string;
  highlighted?: boolean;
}) {
  const points = comparisonReward(tile);
  const Marker = tile === 'S' ? CircleDot : Gem;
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
      {children}
    </div>
  );
}

export function Board({
  row,
  column,
  comparison,
  returning,
  visits,
  highlighted,
  inspection,
  layout,
  paint,
}: Pick<typeof initialRound, 'row' | 'column' | 'comparison' | 'returning'> & {
  inspection?: Inspection;
  layout?: readonly string[];
  paint?: (event: MouseEvent<HTMLButtonElement>) => void;
  visits?: Record<number, number>;
  highlighted?: readonly number[];
}) {
  const custom = useMemo(() => layout && boardCells(layout), [layout]);
  const routeCells = custom ?? (returning ? returnCells : cells);
  const peak = visits ? Math.max(0, ...Object.values(visits)) : 0;
  return (
    <div
      className={cn(
        'grid grid-cols-5 gap-1.5',
        layout?.[0].length === 3 && 'grid-cols-3',
        comparison && 'grid-cols-7 gap-1',
      )}
      aria-hidden={inspection || paint ? undefined : true}
    >
      {(comparison ? comparisonCells : routeCells).map((cell) => (
        <Cell
          key={cell.id}
          tile={cell.tile}
          occupied={row === cell.row && column === cell.column}
          compact={comparison}
          trail={visits ? trailShade(visits[cell.index] ?? 0, peak) : undefined}
          highlighted={highlighted?.includes(cell.index)}
        >
          {paint && cell.tile === '.' && highlighted?.includes(cell.index) && (
            <span aria-hidden="true" className="font-bold">
              {highlighted.indexOf(cell.index)}
            </span>
          )}
          {paint && (
            <Button
              variant="ghost"
              className="absolute inset-0 size-full cursor-pointer rounded-lg p-0 hover:bg-primary/25"
              value={cell.index}
              onClick={paint}
              aria-label={`Zeile ${cell.row + 1}, Spalte ${cell.column + 1}, ${tileName(cell.tile)}`}
              aria-description={
                highlighted?.includes(cell.index)
                  ? 'Alter Weg, Schritt ' + highlighted.indexOf(cell.index)
                  : undefined
              }
            />
          )}
          {inspection && cell.tile !== '#' && (
            <FieldChoice
              inspection={inspection}
              field={cell.index}
              tile={cell.tile}
              occupied={row === cell.row && column === cell.column}
            />
          )}
        </Cell>
      ))}
    </div>
  );
}

function Legend() {
  return (
    <figcaption className="flex flex-wrap justify-center gap-x-3 text-xs text-muted-foreground [&_svg]:inline [&_svg]:size-4 [&_svg]:align-text-bottom">
      <span>Schritt −{-rewards.free}</span>
      <span>
        <BrickWall aria-hidden="true" /> Mauer oder Rand −{-rewards.blocked}
      </span>
      <span>
        <Gem aria-hidden="true" /> Schatz +{rewards.goal}
      </span>
    </figcaption>
  );
}

export function RoundResult({ round, compact }: { round: typeof initialRound; compact?: boolean }) {
  const { row, column, steps, points, outcome, direction, reward } = round;
  const lastMove = direction ? `Nach ${directions[direction]}` : 'Keine Richtung';
  const score = `${reward > 0 ? '+' : ''}${String(reward).replace('-', '−')} ${Math.abs(reward) === 1 ? 'Punkt' : 'Punkte'}`;
  return (
    <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-center tabular-nums">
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

type GridProps = {
  machine: Machine;
  onChange?: (round: typeof initialRound) => void;
  clear?: () => void;
  locked: boolean;
  automatic: boolean;
  hideLink?: boolean;
  hideTable?: boolean;
  showQValuesToggle?: boolean;
  selectedField?: number;
  onSelectField?: (index: number) => void;
  predict?: boolean;
  thoughts?: boolean;
  children?: ReactNode;
};

export function DirectionButtons({
  disabled,
  onClick,
  labeled = false,
}: {
  disabled: boolean;
  onClick: (event: MouseEvent<HTMLButtonElement>) => void;
  labeled?: boolean;
}) {
  return (
    <>
      {controls.map(([direction, label, Icon]) => (
        <Button
          key={direction}
          value={direction}
          size={labeled ? 'default' : 'icon-lg'}
          className={labeled ? 'min-h-11' : 'size-11'}
          aria-label={label}
          disabled={disabled}
          focusableWhenDisabled
          onClick={onClick}
        >
          <Icon aria-hidden="true" />
          {labeled && label}
        </Button>
      ))}
    </>
  );
}

function ManualControls({
  round,
  onChange,
  locked,
}: Pick<GridProps, 'onChange' | 'locked'> & { round: Machine['round'] }) {
  const moveRobot = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const { value } = event.currentTarget;
      if (isDirection(value)) {
        onChange?.(move(round, value));
      }
    },
    [onChange, round],
  );
  const reset = useCallback(
    () => onChange?.(wallStart(round.returning)),
    [onChange, round.returning],
  );
  return (
    <details className="border-t text-sm">
      <summary className="control-focus cursor-pointer py-3 font-medium">
        Roboter selbst steuern
      </summary>
      <FieldSet
        aria-label="Roboter bewegen"
        className="min-w-0 flex-row flex-wrap justify-center gap-2 [&_button]:max-w-full"
      >
        <DirectionButtons disabled={locked || round.outcome === 'goal'} onClick={moveRobot} />
        <Button
          variant="outline"
          className="h-auto min-h-11 whitespace-normal max-sm:px-1"
          onClick={reset}
        >
          Neuer Versuch
        </Button>
      </FieldSet>
    </details>
  );
}

export function useValueFlash(learning: Learning, automatic: boolean) {
  const { update, last } = learning;
  const [expired, expire] = useState<Learning['update']>();
  const flash = !automatic && !!update && update !== expired && update.value !== last?.old;
  useEffect(() => {
    if (!flash) {
      return undefined;
    }
    const timer = window.setTimeout(() => expire(update), 1500);
    return () => window.clearTimeout(timer);
  }, [flash, update]);
  return flash;
}

export function useSelectedField(machine: Machine) {
  const { round, learning } = machine;
  const [selection, select] = useState<{ learning: Learning; index: number }>();
  const current = learning.last?.from ?? cellIndex(round);
  const index = selection?.learning === learning ? selection.index : current;
  const choose = useCallback((field: number) => select({ learning, index: field }), [learning]);
  return { index, choose };
}

function useGridField(
  machine: Machine,
  selectedField: number | undefined,
  onSelectField: ((index: number) => void) | undefined,
) {
  const { index: internalIndex, choose: internalChoose } = useSelectedField(machine);
  return {
    index: selectedField ?? internalIndex,
    choose: onSelectField ?? internalChoose,
  };
}

export default function QLearningGrid({
  machine,
  onChange,
  clear,
  locked,
  automatic,
  hideLink,
  hideTable = false,
  showQValuesToggle = true,
  selectedField,
  onSelectField,
  predict = false,
  thoughts = false,
  children,
}: GridProps) {
  const { round, learning } = machine;
  const flash = useValueFlash(learning, automatic);
  const [shown, show] = useState(thoughts);
  const { index, choose } = useGridField(machine, selectedField, onSelectField);
  const inspect = useCallback(
    (field: number) => {
      choose(field);
      show(true);
    },
    [choose],
  );
  const impact = wallIndex(round);
  const highlighted = useMemo(() => (impact === undefined ? undefined : [impact]), [impact]);
  const layout = round.layout ?? grid;
  const inspection = useMemo(
    () =>
      showQValuesToggle
        ? { learning, index, shown, predict, flash, layout, choose: inspect }
        : undefined,
    [showQValuesToggle, learning, index, shown, predict, flash, layout, inspect],
  );
  const hasSecondary = !hideTable || Boolean(children) || Boolean(onChange);
  return (
    <>
      <div className="grid min-w-0 content-start gap-2">
        <WorkspaceHeading hideLink={hideLink || Boolean(children)}>
          {showQValuesToggle && (
            <Label htmlFor="board-values" className="min-h-11 cursor-pointer">
              <Switch id="board-values" checked={shown} onCheckedChange={show} />
              Q-Werte im Feld
            </Label>
          )}
        </WorkspaceHeading>
        <div aria-live={automatic ? 'off' : 'polite'} aria-atomic="true">
          <RoundResult round={round} />
        </div>
        <figure
          className="grid gap-2"
          aria-label={`${grid.length} Zeilen und ${grid[0].length} Spalten. ${round.returning ? returnDescription : describe(layout)}`}
        >
          <div className="mx-auto w-full max-w-[19rem] px-10 py-3 sm:max-w-[clamp(16rem,calc(100svh-29rem),20rem)]">
            <Board
              layout={round.layout}
              returning={round.returning}
              row={round.row}
              column={round.column}
              inspection={inspection}
              highlighted={highlighted}
            />
          </div>
          <Legend />
          {showQValuesToggle && (
            <p className="text-center text-xs text-muted-foreground">
              Wähle ein Feld für seine Q-Werte.
              {!predict && ' Der einzelne Pfeil zeigt die beste Richtung.'}
            </p>
          )}
        </figure>
      </div>
      {hasSecondary && (
        <div className="grid min-w-0 content-start gap-2">
          {children}
          {!hideTable && (
            <LearningTable
              machine={machine}
              index={index}
              select={choose}
              clear={clear}
              disabled={locked}
              flash={flash}
            />
          )}
          {onChange && <ManualControls round={round} onChange={onChange} locked={locked} />}
        </div>
      )}
    </>
  );
}
