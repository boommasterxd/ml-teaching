'use client';

import { FlowPanel, usePanelChange } from '@/components/ui/flow-panel';
import {
  type MouseEvent,
  type ReactNode,
  createContext,
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { isMediumViewport, subscribeToMediumViewport } from '@/lib/media-queries';
import { Blocks } from '@/components/icons/blocks';
import { Board } from '@/components/QLearningGrid';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Columns2 } from '@/components/icons/columns-2';
import { FieldSet } from '@/components/ui/field';
import type { Machine } from '@/lib/q-learning-command';
import { Map as MapIcon } from '@/components/icons/map';
import { Maximize2 } from '@/components/icons/maximize-2';
import { Separator } from '@/components/ui/separator';
import { TableProperties } from '@/components/icons/table-properties';
import { cn } from '@/lib/utils';
import { wallIndex } from '@/lib/q-learning-grid';

export type ViewMode = 'program' | 'split' | 'board';

export const WorkspaceModeContext = createContext<ViewMode>('program');

const viewOrder = { program: 0, split: 1, board: 2 };

const serverSplit = () => false;

function isViewMode(value: string | undefined): value is ViewMode {
  return value === 'program' || value === 'split' || value === 'board';
}

export function useWorkspaceView(options: {
  qTableAvailable: boolean;
  initialMode?: ViewMode;
  initialTableOpen?: boolean;
}) {
  const { qTableAvailable, initialMode = 'split', initialTableOpen = false } = options;
  const canSplit = useSyncExternalStore(subscribeToMediumViewport, isMediumViewport, serverSplit);
  const [selected, setMode] = useState<ViewMode>(initialMode);
  const mode = selected === 'split' && !canSplit ? 'program' : selected;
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
  const onStep = useCallback(() => showRun(canSplit ? 'split' : 'board'), [canSplit, showRun]);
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

const viewButton =
  'min-h-10 gap-1.5 rounded-lg border border-transparent text-xs aria-pressed:border-foreground/60 aria-pressed:bg-card sm:text-sm';

const viewOptions = [
  { id: 'program', label: 'Programm', Icon: Blocks, splitOnly: false },
  { id: 'split', label: 'Nebeneinander', Icon: Columns2, splitOnly: true },
  { id: 'board', label: 'Spielfeld', Icon: MapIcon, splitOnly: false },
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
    <div className={cn(controlGroup, 'flex flex-wrap items-center gap-1')}>
      <FieldSet
        ref={controls}
        aria-label="Ansicht wählen"
        className="min-w-0 flex-row items-center gap-1 max-sm:flex-1"
      >
        {viewOptions.map(({ id, label, Icon, splitOnly }) => {
          const active = mode === id;
          return (
            <Button
              key={id}
              size="sm"
              variant={active ? 'outline' : 'ghost'}
              aria-pressed={active}
              data-mode={id}
              title={label}
              className={cn(
                viewButton,
                'md:max-lg:has-[>svg]:px-2 max-sm:flex-1',
                splitOnly && 'hidden md:inline-flex',
              )}
              onClick={choose}
            >
              <Icon data-icon="inline-start" aria-hidden="true" />
              <span
                className={cn(
                  !splitOnly && 'md:max-lg:sr-only',
                  !splitOnly && qTableAvailable && 'lg:max-xl:sr-only',
                )}
              >
                {label}
              </span>
            </Button>
          );
        })}
      </FieldSet>
      {qTableAvailable && mode !== 'program' && (
        <>
          <Separator orientation="vertical" className="mx-1 data-[orientation=vertical]:h-6" />
          <Button
            size="sm"
            variant={tableOpen ? 'outline' : 'ghost'}
            aria-pressed={tableOpen}
            className={viewButton}
            title="Q-Tabelle"
            onClick={onToggleTable}
          >
            <TableProperties data-icon="inline-start" aria-hidden="true" />
            <span className="max-lg:sr-only">Q-Tabelle</span>
          </Button>
        </>
      )}
    </div>
  );
}

function MiniPreview({
  kind,
  label,
  onExpand,
  children,
}: {
  kind: 'board' | 'program';
  label: string;
  onExpand: () => void;
  children: ReactNode;
}) {
  const Icon = kind === 'board' ? MapIcon : Blocks;
  return (
    <Card className="w-40 rounded-lg py-0 shadow-lg sm:w-44">
      <Button
        variant="ghost"
        onClick={onExpand}
        className="group grid h-auto w-full grid-cols-1 justify-stretch gap-2 rounded-[inherit] p-3 text-left text-xs whitespace-normal"
      >
        <span className="flex items-center gap-1.5">
          <Icon className="size-3.5 text-primary" aria-hidden="true" />
          <span className="me-auto truncate">{label}</span>
          <span className="sr-only">{kind === 'board' ? 'vergrößern' : 'öffnen'}</span>
          <Maximize2
            className="size-3.5 text-muted-foreground transition-colors group-hover:text-primary"
            aria-hidden="true"
          />
        </span>
        {children}
      </Button>
    </Card>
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
      <MiniPreview kind="board" label={label} onExpand={onExpand}>
        <Board
          preview
          layout={round.layout}
          returning={round.returning}
          row={round.row}
          column={round.column}
          highlighted={highlighted}
        />
        <span className="font-normal tabular-nums text-muted-foreground">
          {round.steps} {round.steps === 1 ? 'Schritt' : 'Schritte'} ·{' '}
          {String(round.points).replace('-', '−')} Pkt.
        </span>
      </MiniPreview>
    </div>
  );
}

// The editor stays mounted while hidden. Fit its connected stack without cloning
// Blockly controls, duplicating SVG IDs or mounting another editor.
function fitProgram(stack: SVGUseElement | null) {
  const svg = stack?.ownerSVGElement;
  if (!stack || !svg) {
    return undefined;
  }
  const fit = () => {
    const { x, y, width, height } = stack.getBBox();
    if (width && height) {
      svg.setAttribute('viewBox', [x - 3, y - 3, width + 6, height + 6].join(' '));
    }
  };
  fit();
  const observer = new ResizeObserver(fit);
  observer.observe(stack);
  return () => observer.disconnect();
}

function ProgramMiniPreview({
  onExpand,
  blockCount,
}: {
  onExpand: () => void;
  blockCount?: number;
}) {
  const count = blockCount === 1 ? '1 Block' : `${blockCount} Blöcke`;
  return (
    <div className="row-start-2 justify-self-end self-end sm:col-start-[-2] sm:row-start-1 sm:me-6 sm:mb-4">
      <MiniPreview kind="program" label="Programm" onExpand={onExpand}>
        <div
          aria-hidden="true"
          className="robot-canvas pointer-events-none grid aspect-square w-full place-items-center rounded-[0.375rem] border border-border/60 p-2"
        >
          {blockCount === undefined ? (
            <Blocks aria-hidden="true" className="size-6 text-muted-foreground" />
          ) : (
            <svg
              className="size-full min-h-0 min-w-0 fill-white text-base font-bold"
              focusable="false"
            >
              <use ref={fitProgram} href="#robot-program-stack" />
            </svg>
          )}
        </div>
        <span className="font-normal tabular-nums text-muted-foreground">
          {blockCount === undefined ? 'Zum Editor' : count}
        </span>
      </MiniPreview>
    </div>
  );
}

const controlGroup = 'min-w-0 rounded-xl bg-muted/70 px-1 py-0.5 ring-1 ring-inset ring-border/70';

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
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between lg:gap-x-4">
      <div className={cn(controlGroup, '[&_button]:min-h-10 [&_button]:rounded-lg')}>
        {children}
      </div>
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
  const workspaceId = useId();
  return (
    <FlowPanel scope="workspace" step={workspaceId + '-' + mode + (showTable ? '-table' : '')}>
      <div
        className={cn(
          'grid min-w-0 flex-1 grid-cols-1 items-start gap-4 md:items-stretch',
          mode === 'split' && 'md:grid-cols-[minmax(0,1fr)_clamp(17rem,28vw,21rem)]',
          mode === 'board' && 'sm:grid-cols-[minmax(0,1fr)_12.5rem]',
          mode === 'board' && showTable && 'lg:grid-cols-[repeat(2,minmax(0,1fr))_12.5rem]',
          mode === 'board' &&
            !showTable &&
            'lg:ps-[13.5rem] [&_#spielfeld]:mx-auto [&_#spielfeld]:w-full [&_#spielfeld]:max-w-xl',
        )}
      >
        <WorkspaceModeContext value={mode}>{children}</WorkspaceModeContext>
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
    <div className={cn('min-w-0', mode === 'split' ? 'md:col-span-full' : 'max-lg:col-span-full')}>
      {children}
    </div>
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
    <div hidden={hidden} className="col-span-full flex min-w-0 flex-1 flex-col gap-2">
      {children}
    </div>
  );
}
