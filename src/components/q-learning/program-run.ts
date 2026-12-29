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
import { replayStart } from './wall-replay';

const openStepWorker = openWorker<Command & Machine, StepResult>;
export type Editor = ReturnType<typeof mountEditor>;
export const phases = {
  ready: 'Bereit',
  arrived: 'Schatz gefunden! Mission 1 geschafft.',
  mapReady: 'Neues Ziel. Gleich geht’s wieder los.',
  replayEnd: 'Das Programm ist zu Ende.',
  replayGoal: 'Auch auf der neuen Karte am Ziel!',
  replayInterrupted: 'Die Wiederholung wurde beendet. Mission 1 bleibt geschafft.',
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

export type State = Machine & { phase: Phase; progress: WallProgress; replaying: boolean };
export const initialState: State = {
  round: initialRound,
  learning: { table: {} },
  phase: 'ready',
  replaying: false,
  progress: { completed: false, results: [] },
};

export function locked(phase: Phase) {
  return [
    'running',
    'paused',
    'stepping',
    'moveLimit',
    'arrived',
    'mapReady',
    'replayEnd',
    'replayGoal',
    'replayInterrupted',
  ].includes(phase);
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

function replayPhase(phase: Phase): Phase {
  if (phase === 'goal') {
    return 'replayGoal';
  }
  if (phase === 'end') {
    return 'replayEnd';
  }
  return ['error', 'commandLimit', 'limit'].includes(phase) ? 'replayInterrupted' : phase;
}

function beginning(round: Round) {
  return round.layout ? customStart(round.layout) : wallStart(round.returning);
}

function stepWorker(finish: (phase: Phase) => void) {
  let remaining = maxRunMs;
  let runId = 0;
  let worker: ReturnType<typeof openStepWorker> | undefined;
  return {
    get active() {
      return worker;
    },
    cancel(reset: boolean) {
      const time = worker?.dispose() ?? remaining;
      remaining = reset ? maxRunMs : time;
      worker = undefined;
    },
    start(program: Program, machine: Machine, receive: (result: StepResult) => void) {
      try {
        worker = openStepWorker(++runId, remaining, receive, finish);
        worker.post({ ...program.command, ...machine });
      } catch {
        finish('error');
      }
    },
  };
}

export function createRun(
  update: (state: State) => void,
  lesson: 'wall' | 'course' | 'practice' = 'practice',
) {
  const guided = lesson === 'course';
  let editor: RunEditor | null = null;
  let machine: Machine = { round: initialRound, learning: initialState.learning };
  let { progress } = initialState;
  let replaying = false;
  let surprise = lesson === 'wall';
  let phase: Phase = 'ready';
  let active: Program | undefined;
  let fromStart = true;
  const worker = stepWorker(finish);

  function show(next: Phase) {
    syncEditor(editor, active, phase, next);
    phase = next;
    update({ ...machine, phase, progress, replaying });
  }

  function finish(next: Phase) {
    worker.cancel(next === 'moveLimit');
    show(replaying ? replayPhase(next) : next);
  }

  function reset(value: Round, table = machine.learning.table) {
    worker.cancel(true);
    active = undefined;
    replaying = false;
    machine = { round: value, learning: { table } };
    show(value.outcome === 'goal' ? 'goal' : 'ready');
  }

  function switchMap() {
    if (phase === 'arrived' && active) {
      machine = { round: replayStart(active.commands), learning: { table: {} } };
      worker.cancel(true);
      active = new Program(active.commands);
      replaying = true;
      show('mapReady');
    }
  }

  function receive(program: Program, result: StepResult) {
    if (!matches(program, machine, result)) {
      return finish('error');
    }
    machine = { round: result.round, learning: result.learning };
    const end = program.advance(machine);
    if (end === 'goal' && fromStart && !replaying) {
      progress = recordSuccess(progress, result.round);
      if (surprise) {
        surprise = false;
        return finish('arrived');
      }
    }
    if (end) {
      return finish(end);
    }
    if (phase === 'stepping') {
      return finish('stepped');
    }
    const delay = guided && machine.round.steps > 0 ? Math.min(program.delay, 180) : program.delay;
    if (delay) {
      show(phase);
    }
    worker.active?.schedule(() => ({ ...program.command, ...machine }), delay);
  }

  function execute(mode: 'start' | 'resume' | 'step') {
    if (!editor || worker.active || (mode === 'resume' && !active)) {
      return;
    }
    const commands = mode === 'start' || !active ? runnable(editor) : active.commands;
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
    worker.start(program, machine, (result) => receive(program, result));
  }

  return {
    execute,
    attach(value: RunEditor | null) {
      worker.cancel(true);
      editor = value;
    },
    reset,
    edited: () => (guided ? reset(beginning(machine.round), {}) : reset(machine.round)),
    switchMap,
    restart: () => (replaying ? reset(initialRound, {}) : reset(beginning(machine.round))),
    clear: () => reset(beginning(machine.round), {}),
    pause: () => finish('paused'),
    stop: () => (replaying ? reset(initialRound, {}) : finish('stopped')),
  };
}
