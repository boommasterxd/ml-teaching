'use client';

import FieldChoice, { type Inspection } from './q-learning/FieldChoice';
import { type Learning, type Machine, cellIndex, isDirection } from '@/lib/q-learning-command';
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
import { Bot } from '@/components/icons/bot';
import { BrickWall } from '@/components/icons/brick-wall';
import { Button } from './ui/button';
import { CircleDot } from '@/components/icons/circle-dot';
import { Collapsible } from '@/components/ui/collapsible';
import { FieldSet } from './ui/field';
import { Gem } from '@/components/icons/gem';
import { Label } from './ui/label';
import LearningTable from './q-learning/LearningTable';
import { RoundResult } from './q-learning/RoundResult';
import { Switch } from './ui/switch';
import { TreasureNotice } from './q-learning/TreasureNotice';
import WorkspaceHeading from './q-learning/WorkspaceHeading';
import { cn } from '@/lib/utils';
import { directionIcons } from './q-learning/direction-icons';
import { useBoardReveal } from './q-learning/use-board-reveal';

const controls = [
  ['up', 'Oben', directionIcons.up],
  ['right', 'Rechts', directionIcons.right],
  ['down', 'Unten', directionIcons.down],
  ['left', 'Links', directionIcons.left],
] as const;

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

function highlightStyle(tile: string) {
  return tile === 'G'
    ? 'border-warning bg-warning-soft text-warning shadow-lg shadow-warning/25 [&>svg]:size-2/3'
    : 'border-primary ring-2 ring-primary/70';
}

function Cell({
  robot,
  tile,
  occupied,
  compact,
  outline,
  trail,
  highlighted,
  children,
}: {
  children?: ReactNode;
  robot?: ReactNode;
  tile: string;
  occupied: boolean;
  compact?: boolean;
  outline?: 'border-foreground/50' | 'border-foreground/35';
  trail?: string;
  highlighted?: boolean;
}) {
  const points = comparisonReward(tile);
  const Marker = tile === 'S' ? CircleDot : Gem;
  return (
    <div
      className={cn(
        'relative grid aspect-square place-items-center border bg-background',
        compact ? 'rounded-md' : 'rounded-lg',
        outline ?? 'border-foreground/60',
        tile !== '#' && trail,
        highlighted && highlightStyle(tile),
        tile === '#' && 'bg-foreground text-background',
        occupied && !robot && 'border-primary bg-primary text-primary-foreground',
      )}
    >
      {tile === '#' && <BrickWall aria-hidden="true" className="size-4/5" />}
      {occupied &&
        (robot ?? <Bot aria-hidden="true" className={points ? 'size-1/2 self-end' : 'size-3/5'} />)}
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
        <Marker
          aria-hidden="true"
          className={occupied ? 'absolute top-[10%] right-[10%] size-1/4' : 'size-1/2'}
        />
      )}
      {children}
    </div>
  );
}

export function Board({
  robot,
  row,
  column,
  comparison,
  returning,
  visits,
  highlighted,
  inspection,
  layout,
  paint,
  preview,
  outline,
}: Pick<typeof initialRound, 'row' | 'column' | 'comparison' | 'returning'> & {
  inspection?: Inspection;
  robot?: ReactNode;
  preview?: boolean;
  outline?: 'border-foreground/50' | 'border-foreground/35';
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
        preview && 'gap-1 [&>div]:rounded-[20%]',
        layout?.[0].length === 3 && 'grid-cols-3',
        comparison && 'grid-cols-7 gap-1',
      )}
      aria-hidden={inspection || paint ? undefined : true}
    >
      {(comparison ? comparisonCells : routeCells).map((cell) => (
        <Cell
          robot={robot}
          key={cell.id}
          tile={cell.tile}
          occupied={row === cell.row && column === cell.column}
          compact={comparison}
          outline={outline}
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
    <figcaption className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-xs text-muted-foreground [&_svg]:inline [&_svg]:size-4 [&_svg]:align-text-bottom">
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

type GridProps = {
  machine: Machine;
  onChange?: (round: typeof initialRound) => void;
  clear?: () => void;
  locked: boolean;
  automatic: boolean;
  treasureMoved?: boolean;
  onExpand?: () => void;
  tableMode?: 'inline' | 'external' | 'hidden';
  showQValuesToggle?: boolean;
  selectedField?: number;
  onSelectField?: (index: number) => void;
  predict?: boolean;
  thoughts?: boolean;
  children?: ReactNode;
};

function DirectionButtons({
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
          <Icon data-icon={labeled ? 'inline-start' : undefined} aria-hidden="true" />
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
    <Collapsible
      className="border-t border-border/60 px-4 text-sm [&_[data-slot=field-set]]:pb-3"
      label="Roboter selbst steuern"
    >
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
    </Collapsible>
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

function BoardFigure({
  round,
  inspection,
  treasureMoved,
}: {
  round: Machine['round'];
  inspection?: Inspection;
  treasureMoved: boolean;
}) {
  const layout = round.layout ?? (round.returning ? returnGrid : grid);
  const target = treasureMoved ? layout.join('').indexOf('G') : wallIndex(round);
  const highlighted = useMemo(() => (target === undefined ? undefined : [target]), [target]);
  return (
    <figure
      className="flex flex-1 flex-col justify-center gap-1.5 px-3 pb-2"
      aria-label={`${layout.length} Zeilen und ${layout[0].length} Spalten. ${describe(layout)}`}
    >
      <div className="grid place-items-center py-1 md:min-h-40 md:flex-1 md:[container-type:size]">
        <div
          className={cn(
            'relative w-full max-w-80 md:w-[min(100%,100cqh)]',
            inspection && 'max-w-96 px-8 md:w-[min(100%,100cqh+4rem)]',
          )}
        >
          <Board
            layout={round.layout}
            returning={round.returning}
            row={round.row}
            column={round.column}
            outline={inspection ? 'border-foreground/50' : 'border-foreground/35'}
            inspection={inspection}
            highlighted={highlighted}
          />
          {treasureMoved && <TreasureNotice round={round} />}
        </div>
      </div>
      <Legend />
      {inspection && (
        <p className="text-center text-xs text-muted-foreground">
          Wähle ein Feld für seine Q-Werte.
          {!inspection.predict && ' Der einzelne Pfeil zeigt die beste Richtung.'}
        </p>
      )}
    </figure>
  );
}

export default function QLearningGrid({
  machine,
  onChange,
  clear,
  locked,
  automatic,
  treasureMoved = false,
  onExpand,
  tableMode = 'inline',
  showQValuesToggle = true,
  selectedField,
  onSelectField,
  predict = false,
  thoughts = false,
  children,
}: GridProps) {
  const { round, learning } = machine;
  const flash = useValueFlash(learning, automatic);
  const board = useBoardReveal(automatic || treasureMoved, round.steps > 0);
  const [shown, show] = useState(thoughts);
  const { index, choose } = useGridField(machine, selectedField, onSelectField);
  const inspect = useCallback(
    (field: number) => {
      choose(field);
      show(true);
    },
    [choose],
  );
  const layout = round.layout ?? grid;
  const inspection = useMemo(
    () =>
      showQValuesToggle
        ? {
            learning,
            index,
            shown,
            predict,
            flash,
            layout,
            tableVisible: tableMode !== 'hidden',
            choose: inspect,
          }
        : undefined,
    [showQValuesToggle, learning, index, shown, predict, flash, layout, tableMode, inspect],
  );
  const hasSecondary = tableMode === 'inline' || Boolean(children) || Boolean(onChange);
  return (
    <>
      <div ref={board} className="flex min-w-0 flex-1 flex-col scroll-mt-24">
        <WorkspaceHeading onExpand={onExpand}>
          {showQValuesToggle && (
            <Label htmlFor="board-values" className="me-2 min-h-10 cursor-pointer text-xs">
              <Switch id="board-values" checked={shown} onCheckedChange={show} />
              <span>
                Q-Werte<span className="@max-[19rem]/toolbar:sr-only"> im Feld</span>
              </span>
            </Label>
          )}
        </WorkspaceHeading>
        <div aria-live={automatic ? 'off' : 'polite'} aria-atomic="true">
          <RoundResult round={round} />
        </div>
        <BoardFigure round={round} inspection={inspection} treasureMoved={treasureMoved} />
      </div>
      {hasSecondary && (
        <div className="grid min-w-0 content-start gap-2">
          {children}
          {tableMode === 'inline' && (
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
