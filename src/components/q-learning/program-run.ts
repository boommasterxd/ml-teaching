import {
  type StepRequest,
  type Machine,
  maxRunMs,
  type StepResult,
} from '@/lib/q-learning-command';
import { initialRound, type Round } from '@/lib/q-learning-grid';
import { Program, programIssue, isMove } from './program';
import type { mountEditor } from './editor';

export type Editor = ReturnType<typeof mountEditor>;
export const phases = {
  ready: 'Bereit',
  stepping: 'Einzelschritt läuft',
  stepped: 'Schritt ausgeführt',
  running: 'Programm läuft',
  paused: 'Pausiert',
  stopped: 'Gestoppt',
  end: 'Der Roboter ist noch nicht am Ziel. Ergänze einen Block.',
  goal: 'Ziel erreicht',
  limit: 'Limit erreicht',
  error: 'Fehler',
} as const;
type Phase = keyof typeof phases;
type Result = Pick<Round, 'steps' | 'points'>;
export type WallProgress = { completed: boolean; results: Result[] };

function recordSuccess(progress: WallProgress, { steps, points }: Round): WallProgress {
  return { completed: true, results: [...progress.results.slice(-1), { steps, points }] };
}

export type State = Machine & { phase: Phase; progress: WallProgress };
export const initialState: State = {
  round: initialRound,
  learning: { table: {} },
  phase: 'ready',
  progress: { completed: false, results: [] },
};

export function locked(phase: Phase) {
  return phase === 'running' || phase === 'paused' || phase === 'stepping';
}

function sendStep(
  worker: Worker,
  request: StepRequest,
  time: number,
  fail: (phase: Phase) => void,
) {
  const timer = window.setTimeout(
    () => fail(time <= 10000 ? 'limit' : 'error'),
    Math.min(time, 10000),
  );
  try {
    worker.postMessage(request);
    return timer;
  } catch {
    window.clearTimeout(timer);
    fail('error');
  }
}

function openWorker(receive: (result: StepResult | null) => void) {
  const worker = new Worker(new URL('./step.worker.ts', import.meta.url));
  worker.onerror = worker.onmessageerror = () => receive(null);
  worker.onmessage = ({ data }: MessageEvent<StepResult | null>) => receive(data);
  return worker;
}

function matches(
  program: Program,
  machine: Machine,
  result: StepResult | null,
): result is StepResult {
  return (
    !!result &&
    result.blockId === program.current.blockId &&
    !!result.learning?.table &&
    result.round?.steps === machine.round.steps + Number(isMove(program.current))
  );
}

type RunEditor = Pick<Editor, 'sync' | 'startId' | 'lock' | 'highlight'> & {
  snapshot: () => Pick<ReturnType<Editor['snapshot']>, 'commands'>;
};

export function createRun(update: (state: State) => void) {
  let editor: RunEditor | null = null;
  let machine: Machine = { round: initialRound, learning: initialState.learning };
  let progress = initialState.progress;
  let phase: Phase = 'ready';
  let active: Program | undefined;
  let fromStart = true;
  let remaining = maxRunMs;
  let runId = 0;
  let worker: Worker | undefined;
  let timer: number | undefined;
  let deadline = 0;

  function cancel() {
    runId++;
    window.clearTimeout(timer);
    if (!worker) return;
    remaining = deadline - performance.now();
    worker.terminate();
    worker = undefined;
  }

  function show(next: Phase) {
    if (locked(phase) !== locked(next)) editor?.lock(locked(next));
    editor?.highlight(
      next === 'error' ? (active?.current.blockId ?? null) : (active?.confirmed ?? null),
    );
    phase = next;
    update({ ...machine, phase, progress });
  }

  function finish(next: Phase) {
    cancel();
    show(next);
  }

  function reset(value: Round, clear = false) {
    cancel();
    active = undefined;
    remaining = maxRunMs;
    machine = { round: value, learning: { table: clear ? {} : machine.learning.table } };
    show(value.outcome === 'goal' ? 'goal' : 'ready');
  }

  function send(program: Program, id: number) {
    if (id !== runId || !worker) return;
    const time = deadline - performance.now();
    if (time <= 0) return finish('limit');
    timer = sendStep(worker, { ...program.command, ...machine, runId: id }, time, (failure) => {
      if (id === runId) finish(failure);
    });
  }

  function receive(program: Program, id: number, result: StepResult | null) {
    if (id !== runId || (result && result.runId !== id)) return;
    if (performance.now() >= deadline) return finish('limit');
    if (!matches(program, machine, result)) return finish('error');
    window.clearTimeout(timer);
    if (fromStart && result.round.outcome === 'goal' && machine.round.outcome !== 'goal')
      progress = recordSuccess(progress, result.round);
    machine = { round: result.round, learning: result.learning };
    const end = program.advance(machine);
    if (end) return finish(end);
    if (phase === 'stepping') return finish('stepped');
    if (program.delay) show(phase);
    timer = window.setTimeout(
      () => send(program, id),
      Math.min(program.delay, deadline - performance.now()),
    );
  }

  function execute(mode: 'start' | 'resume' | 'step') {
    if (!editor || worker) return;
    editor.sync();
    const { commands } = editor.snapshot();
    if (!commands?.length) {
      editor.highlight(editor.startId);
      return;
    }
    if (programIssue(commands)) return;
    if (mode === 'start') reset(initialRound);
    if (!active) fromStart = machine.round.steps === 0;
    const program = active ?? new Program(commands);
    active = program;
    const id = ++runId;
    deadline = performance.now() + remaining;
    show(mode === 'step' ? 'stepping' : 'running');
    try {
      worker = openWorker((result) => receive(program, id, result));
      send(program, id);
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
    edited: () => reset(machine.round),
    clear: () => reset(initialRound, true),
    pause: () => finish('paused'),
    stop: () => finish('stopped'),
  };
}
