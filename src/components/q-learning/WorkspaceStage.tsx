'use client';

import { Blocks, Columns2, Map as MapIcon, Maximize2, TableProperties } from 'lucide-react';
import { FlowPanel, usePanelChange } from '@/components/ui/flow-panel';
import { type MouseEvent, type ReactNode, useCallback, useMemo, useRef, useState } from 'react';
import { Board } from '@/components/QLearningGrid';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { FieldSet } from '@/components/ui/field';
import type { Machine } from '@/lib/q-learning-command';
import { cn } from '@/lib/utils';
import { wallIndex } from '@/lib/q-learning-grid';

export type ViewMode = 'program' | 'split' | 'board';

const viewOrder = { program: 0, split: 1, board: 2 };

function isDesktop() {
  return typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches;
}

function isViewMode(value: string | undefined): value is ViewMode {
  return value === 'program' || value === 'split' || value === 'board';
}

export function useWorkspaceView(options: {
  qTableAvailable: boolean;
  initialMode?: ViewMode;
  initialTableOpen?: boolean;
}) {
  const { qTableAvailable, initialMode = 'program', initialTableOpen = false } = options;
  const [mode, setMode] = useState<ViewMode>(initialMode);
  const controls = useRef<HTMLFieldSetElement>(null);
  const [tableOpen, setTableOpen] = useState(initialTableOpen);

  const change = usePanelChange('workspace');
  const selectMode = useCallback(
    (next: ViewMode) => {
      if (mode !== next) {
        change(viewOrder[next] < viewOrder[mode], () => setMode(next));
      }
    },
    [change, mode],
  );

  const toggleTable = useCallback(() => {
    change(tableOpen, () => setTableOpen((open) => !open));
  }, [change, tableOpen]);

  const showRun = useCallback(
    (target: ViewMode) => {
      const switchMode = mode === 'program';
      if (!switchMode && (!qTableAvailable || tableOpen)) {
        return;
      }
      change(false, () => {
        if (switchMode) {
          setMode(target);
        }
        if (qTableAvailable) {
          setTableOpen(true);
        }
      });
    },
    [change, mode, qTableAvailable, tableOpen],
  );

  const onStart = useCallback(() => showRun('board'), [showRun]);
  const onStep = useCallback(() => showRun(isDesktop() ? 'split' : 'board'), [showRun]);
  const expand = useCallback(
    (target: ViewMode) => {
      controls.current?.querySelector<HTMLButtonElement>(`[data-mode="${target}"]`)?.focus();
      selectMode(target);
    },
    [selectMode],
  );
  const openBoard = useCallback(() => expand('board'), [expand]);
  const openProgram = useCallback(() => expand('program'), [expand]);

  return {
    controls,
    mode,
    tableOpen: qTableAvailable && tableOpen,
    selectMode,
    toggleTable,
    onStart,
    onStep,
    openBoard,
    expandBoard: mode === 'split' ? openBoard : undefined,
    openProgram,
  };
}

export type WorkspaceView = ReturnType<typeof useWorkspaceView>;

const viewOptions = [
  { id: 'program', label: 'Programm', Icon: Blocks, desktopOnly: false },
  { id: 'split', label: 'Nebeneinander', Icon: Columns2, desktopOnly: true },
  { id: 'board', label: 'Spielfeld', Icon: MapIcon, desktopOnly: false },
] as const;

function ViewModeSwitch({
  controls,
  mode,
  onSelect,
  qTableAvailable,
  tableOpen,
  onToggleTable,
}: {
  controls: WorkspaceView['controls'];
  mode: ViewMode;
  onSelect: (mode: ViewMode) => void;
  qTableAvailable: boolean;
  tableOpen: boolean;
  onToggleTable: () => void;
}) {
  const choose = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const next = event.currentTarget.dataset.mode;
      if (isViewMode(next)) {
        onSelect(next);
      }
    },
    [onSelect],
  );

  return (
    <div className="flex flex-wrap items-center gap-2">
      <FieldSet
        ref={controls}
        aria-label="Ansicht wählen"
        className="flex-row items-center gap-1 rounded-xl bg-muted/70 p-1"
      >
        {viewOptions.map(({ id, label, Icon, desktopOnly }) => {
          const active = mode === id;
          return (
            <Button
              key={id}
              size="sm"
              variant={active ? 'default' : 'ghost'}
              aria-pressed={active}
              data-mode={id}
              className={cn(
                'min-h-9 gap-1.5 rounded-lg px-2.5 text-xs sm:text-sm',
                desktopOnly && 'hidden lg:inline-flex',
              )}
              onClick={choose}
            >
              <Icon data-icon="inline-start" aria-hidden="true" />
              {label}
            </Button>
          );
        })}
      </FieldSet>
      {qTableAvailable && mode !== 'program' && (
        <Button
          size="sm"
          variant={tableOpen ? 'secondary' : 'outline'}
          aria-pressed={tableOpen}
          className="min-h-10 gap-1.5 rounded-xl px-3 text-xs sm:text-sm"
          onClick={onToggleTable}
        >
          <TableProperties data-icon="inline-start" aria-hidden="true" />
          Q-Tabelle
        </Button>
      )}
    </div>
  );
}

export function BoardMiniPreview({
  round,
  onExpand,
  label = 'Spielfeld',
}: {
  round: Machine['round'];
  onExpand: () => void;
  label?: string;
}) {
  const impact = wallIndex(round);
  const highlighted = useMemo(() => (impact === undefined ? undefined : [impact]), [impact]);
  return (
    <div className="mt-2 flex justify-end sm:pointer-events-auto sm:absolute sm:right-6 sm:bottom-4 sm:z-10 sm:mt-0">
      <Card className="w-36 gap-1.5 p-2 shadow-lg transition-transform hover:scale-[1.02] sm:w-44 sm:p-2.5">
        <button
          type="button"
          onClick={onExpand}
          aria-label="Spielfeld vergrößern"
          className="control-focus group grid gap-1.5 rounded-lg text-left"
        >
          <div className="flex items-center justify-between gap-1 text-xs font-medium">
            <span className="truncate">{label}</span>
            <Maximize2
              className="size-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-primary"
              aria-hidden="true"
            />
          </div>
          <div className="pointer-events-none">
            <Board
              layout={round.layout}
              returning={round.returning}
              row={round.row}
              column={round.column}
              highlighted={highlighted}
            />
          </div>
          <span className="text-[11px] tabular-nums text-muted-foreground">
            {round.steps} {round.steps === 1 ? 'Schritt' : 'Schritte'} ·{' '}
            {String(round.points).replace('-', '−')} Pkt.
          </span>
        </button>
      </Card>
    </div>
  );
}

const blockColors = ['bg-[#008963]', 'bg-[#c35414]', 'bg-primary', 'bg-[#3678ce]'] as const;

function ProgramMiniPreview({
  onExpand,
  blockCount = 0,
  label = 'Programm',
}: {
  onExpand: () => void;
  blockCount?: number;
  label?: string;
}) {
  const visibleBlocks = Math.min(Math.max(blockCount, 1), blockColors.length);
  return (
    <div className="mt-2 flex justify-end">
      <Card className="w-40 gap-1.5 p-2 shadow-lg transition-transform hover:scale-[1.02] sm:w-44 sm:p-2.5">
        <button
          type="button"
          onClick={onExpand}
          aria-label="Programm öffnen"
          className="control-focus group grid gap-1.5 rounded-lg text-left"
        >
          <div className="flex items-center justify-between gap-1 text-xs font-medium">
            <span className="flex items-center gap-1 truncate">
              <Blocks className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
              {label}
            </span>
            <Maximize2
              className="size-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-primary"
              aria-hidden="true"
            />
          </div>
          <div
            aria-hidden="true"
            className="robot-canvas grid gap-1 rounded-md border border-border/60 p-2"
          >
            <span className="h-2.5 w-16 rounded-xs bg-[#354569]" />
            {blockColors.slice(0, visibleBlocks).map((color, index) => (
              <span
                key={color}
                className={cn(
                  'h-2.5 rounded-xs',
                  color,
                  index % 2 === 0 ? 'w-24' : 'w-20',
                  !blockCount && 'opacity-35',
                )}
              />
            ))}
          </div>
          <span className="text-[11px] tabular-nums text-muted-foreground">
            {blockCount === 1 ? '1 Block' : `${blockCount} Blöcke`} · Bearbeiten
          </span>
        </button>
      </Card>
    </div>
  );
}

export function WorkspaceBar({
  view,
  qTableAvailable,
  children,
}: {
  view: WorkspaceView;
  qTableAvailable: boolean;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">
      <div className="min-w-0">{children}</div>
      <ViewModeSwitch
        controls={view.controls}
        mode={view.mode}
        onSelect={view.selectMode}
        qTableAvailable={qTableAvailable}
        tableOpen={view.tableOpen}
        onToggleTable={view.toggleTable}
      />
    </div>
  );
}

export function WorkspaceGrid({
  view,
  blockCount,
  showTable,
  children,
}: {
  view: WorkspaceView;
  blockCount?: number;
  showTable: boolean;
  children: ReactNode;
}) {
  const { mode } = view;
  return (
    <FlowPanel scope="workspace" step={mode + (showTable ? '-table' : '')}>
      <div className="grid min-w-0 gap-2">
        {mode !== 'board' && (
          <p className="text-sm text-muted-foreground">
            Tippe auf einen Block oder ziehe ihn ins Programm.
          </p>
        )}
        <div
          className={cn(
            'grid min-w-0 grid-cols-1 items-start gap-4',
            mode === 'split' &&
              'lg:items-stretch lg:grid-cols-[minmax(0,1fr)_clamp(20rem,34vw,26rem)]',
            mode === 'board' && showTable && 'lg:grid-cols-2',
            mode === 'board' && !showTable && 'mx-auto w-full max-w-xl',
          )}
        >
          {children}
        </div>
        {mode === 'board' && (
          <ProgramMiniPreview onExpand={view.openProgram} blockCount={blockCount} />
        )}
      </div>
    </FlowPanel>
  );
}

export function WorkspaceProgram({ hidden, children }: { hidden: boolean; children: ReactNode }) {
  return (
    <section
      id="programm"
      tabIndex={-1}
      hidden={hidden}
      className="control-focus relative flex min-w-0 scroll-mt-24 flex-col gap-2 wrap-anywhere"
    >
      {children}
    </section>
  );
}

export function WorkspaceBoard({ show, children }: { show: boolean; children: ReactNode }) {
  if (!show) {
    return null;
  }
  return (
    <Card
      surface="workspace"
      id="spielfeld"
      tabIndex={-1}
      className="control-focus min-w-0 scroll-mt-24 [&>:first-child]:rounded-t-xl"
    >
      {children}
    </Card>
  );
}

export function WorkspaceQTable({
  show,
  mode,
  children,
}: {
  show: boolean;
  mode: ViewMode;
  children: ReactNode;
}) {
  return show ? (
    <div className={cn('min-w-0', mode === 'split' && 'lg:col-span-full')}>{children}</div>
  ) : null;
}

export default function WorkspaceStage({
  hidden = false,
  children,
}: {
  hidden?: boolean;
  children: ReactNode;
}) {
  return (
    <div hidden={hidden} className="col-span-full grid min-w-0 gap-3">
      {children}
    </div>
  );
}
