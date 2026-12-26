import {
  type Command,
  type Machine,
  type StepResult,
  maxCommands,
  maxRunMs,
} from '@/lib/q-learning-command';
import { Program, isMove, programIssue } from './program';
import { type Round, initialRound, wallStart } from '@/lib/q-learning-grid';
import { customStart } from '@/lib/q-learning-layout';
import type { mountEditor } from './editor';
import { openWorker } from './run-worker';

const openStepWorker = openWorker<Command & Machine, StepResult>;
export type Editor = ReturnType<typeof mountEditor>;
export const phases = {
  ready: 'Bereit',
  stepping: 'Einzelschritt läuft',
  stepped: 'Schritt ausgeführt',
  running: 'Programm läuft',
  paused: 'Pausiert',
  stopped: 'Gestoppt',
  end: 'Ziel verfehlt. Prüfe die Reihenfolge deiner Blöcke.',
  goal: 'Ziel erreicht',
  moveLimit: 'Schrittgrenze erreicht',
  commandLimit: `Versuch beendet. Das Programm hat ${maxCommands} Blöcke ausgeführt.`,
  limit: `Versuch beendet. Das Zeitlimit von ${maxRunMs / 1000} Sekunden ist erreicht.`,
  error: 'Fehler',
} as const;
type Phase = keyof typeof phases;
type Result = Pick<Round, 'steps' | 'points'>;
type WallProgress = { completed: boolean; results: Result[] };

function recordSuccess(progress: WallProgress, { steps, points }: Round): WallProgress {
  return { completed: true, results: [...progress.results.slice(-1), { steps, points }] };
}

export type State = Machine & { phase: Phase; progress: WallProgress; otherCompleted: boolean };
export const initialState: State = {
  round: initialRound,
  learning: { table: {} },
  phase: 'ready',
  otherCompleted: false,
  progress: { completed: false, results: [] },
};

export function locked(phase: Phase) {
  return phase === 'running' || phase === 'paused' || phase === 'stepping' || phase === 'moveLimit';
}

function matches(program: Program, machine: Machine, result: StepResult) {
  return (
    result.blockId === program.current.blockId &&
    !!result.learning?.table &&
    result.round?.steps === machine.round.steps + Number(isMove(program.current))
  );
}

type RunEditor = Pick<Editor, 'sync' | 'startId' | 'lock' | 'highlight'> & {
  snapshot: () => Pick<ReturnType<Editor['snapshot']>, 'commands'>;
};

function runnable(editor: RunEditor) {
  editor.sync();
  const { commands } = editor.snapshot();
  if (!commands?.length) {
    editor.highlight(editor.startId);
    return undefined;
  }
  return programIssue(commands) ? undefined : commands;
}

function syncEditor(
  editor: RunEditor | null,
  active: Program | undefined,
  phase: Phase,
  next: Phase,
) {
  if (locked(phase) !== locked(next)) {
    editor?.lock(locked(next));
  }
  editor?.highlight(
    next === 'error' ? (active?.current.blockId ?? null) : (active?.confirmed ?? null),
  );
}

function createTrips() {
  let { progress } = initialState;
  let other = { progress, table: initialState.learning.table };
  return {
    status: () => ({ progress, otherCompleted: other.progress.completed }),
    complete(round: Round) {
      progress = recordSuccess(progress, round);
    },
    swap({ round, learning }: Machine, phase: Phase) {
      if (locked(phase)) {
        return undefined;
      }
      const saved = other;
      other = { progress, table: learning.table };
      ({ progress } = saved);
      return { start: wallStart(!round.returning), table: saved.table };
    },
  };
}

function beginning(round: Round) {
  return round.layout ? customStart(round.layout) : wallStart(round.returning);
}

export function createRun(update: (state: State) => void, guided = false) {
  let editor: RunEditor | null = null;
  let machine: Machine = { round: initialRound, learning: initialState.learning };
  const trips = createTrips();
  let phase: Phase = 'ready';
  let active: Program | undefined;
  let fromStart = true;
  let remaining = maxRunMs;
  let runId = 0;
  let worker: ReturnType<typeof openStepWorker> | undefined;

  function cancel() {
    remaining = worker?.dispose() ?? remaining;
    worker = undefined;
  }

  function show(next: Phase) {
    syncEditor(editor, active, phase, next);
    phase = next;
    update({ ...machine, phase, ...trips.status() });
  }

  function finish(next: Phase) {
    cancel();
    if (next === 'moveLimit') {
      remaining = maxRunMs;
    }
    show(next);
  }

  function reset(value: Round, table = machine.learning.table) {
    cancel();
    active = undefined;
    remaining = maxRunMs;
    machine = { round: value, learning: { table } };
    show(value.outcome === 'goal' ? 'goal' : 'ready');
  }

  function switchMap(replay = true) {
    const trip = trips.swap(machine, phase);
    if (trip) {
      reset(trip.start, trip.table);
      if (replay && trip.start.returning) {
        execute('start');
      }
    }
  }

  function receive(program: Program, result: StepResult) {
    if (!matches(program, machine, result)) {
      return finish('error');
    }
    if (fromStart && result.round.outcome === 'goal' && machine.round.outcome !== 'goal') {
      trips.complete(result.round);
    }
    machine = { round: result.round, learning: result.learning };
    const end = program.advance(machine);
    if (end) {
      return finish(end);
    }
    if (phase === 'stepping') {
      return finish('stepped');
    }
    const delay = guided ? Math.min(program.delay, 180) : program.delay;
    if (delay) {
      show(phase);
    }
    worker?.schedule(() => ({ ...program.command, ...machine }), delay);
  }

  function execute(mode: 'start' | 'resume' | 'step') {
    if (!editor || worker) {
      return;
    }
    const commands = runnable(editor);
    if (!commands) {
      return;
    }
    if (mode === 'start') {
      reset(beginning(machine.round));
    }
    fromStart = active ? fromStart : machine.round.steps === 0;
    const program = active ?? new Program(commands, guided);
    active = program;
    show(mode === 'step' ? 'stepping' : 'running');
    try {
      worker = openStepWorker(++runId, remaining, (result) => receive(program, result), finish);
      worker.post({ ...program.command, ...machine });
    } catch {
      finish('error');
    }
  }

  return {
    execute,
    attach(value: RunEditor | null) {
      cancel();
      editor = value;
    },
    reset,
    edited: () => (guided ? reset(beginning(machine.round), {}) : reset(machine.round)),
    switchMap,
    restart: () => reset(beginning(machine.round)),
    clear: () => reset(beginning(machine.round), {}),
    pause: () => finish('paused'),
    stop: () => finish('stopped'),
  };
}
