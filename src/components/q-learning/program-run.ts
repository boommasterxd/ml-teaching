import {
  type Command,
  type Machine,
  type StepRequest,
  type StepResult,
  maxRunMs,
} from '@/lib/q-learning-command';
import { Program, isMove, programIssue } from './program';
import { type Round, initialRound } from '@/lib/q-learning-grid';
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

function openWorker(
  runId: number,
  budget: number,
  receive: (result: StepResult) => void,
  fail: (phase: 'limit' | 'error') => void,
) {
  const deadline = performance.now() + budget;
  const listeners = new AbortController();
  const { signal } = listeners;
  const worker = new Worker(new URL('./step.worker.ts', import.meta.url));
  let timer: number | undefined;
  const remaining = () => deadline - performance.now();
  function dispose() {
    listeners.abort();
    window.clearTimeout(timer);
    worker.terminate();
    return remaining();
  }
  function post(step: Command & Machine) {
    if (signal.aborted) {
      return;
    }
    const time = remaining();
    if (time <= 0) {
      return fail('limit');
    }
    timer = window.setTimeout(() => fail(time <= 10000 ? 'limit' : 'error'), Math.min(time, 10000));
    const request: StepRequest = { ...step, runId };
    try {
      worker.postMessage(request);
    } catch {
      fail('error');
    }
  }
  function onMessage({ data }: MessageEvent<StepResult | null>) {
    if (data && data.runId !== runId) {
      return;
    }
    window.clearTimeout(timer);
    if (remaining() <= 0) {
      return fail('limit');
    }
    if (!data) {
      return fail('error');
    }
    receive(data);
  }
  const onError = () => fail('error');
  try {
    worker.addEventListener('message', onMessage, { signal });
    worker.addEventListener('error', onError, { signal });
    worker.addEventListener('messageerror', onError, { signal });
  } catch (error) {
    dispose();
    throw error;
  }
  return {
    dispose,
    post,
    schedule(step: Command & Machine, delay: number) {
      timer = window.setTimeout(() => post(step), Math.min(delay, remaining()));
    },
  };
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

export function createRun(update: (state: State) => void) {
  let editor: RunEditor | null = null;
  let machine: Machine = { round: initialRound, learning: initialState.learning };
  let { progress } = initialState;
  let phase: Phase = 'ready';
  let active: Program | undefined;
  let fromStart = true;
  let remaining = maxRunMs;
  let runId = 0;
  let worker: ReturnType<typeof openWorker> | undefined;

  function cancel() {
    if (worker) {
      remaining = worker.dispose();
      worker = undefined;
    }
  }

  function show(next: Phase) {
    if (locked(phase) !== locked(next)) {
      editor?.lock(locked(next));
    }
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

  function receive(program: Program, result: StepResult) {
    if (!matches(program, machine, result)) {
      return finish('error');
    }
    if (fromStart && result.round.outcome === 'goal' && machine.round.outcome !== 'goal') {
      progress = recordSuccess(progress, result.round);
    }
    machine = { round: result.round, learning: result.learning };
    const end = program.advance(machine);
    if (end) {
      return finish(end);
    }
    if (phase === 'stepping') {
      return finish('stepped');
    }
    if (program.delay) {
      show(phase);
    }
    worker?.schedule({ ...program.command, ...machine }, program.delay);
  }

  function execute(mode: 'start' | 'resume' | 'step') {
    if (!editor || worker) {
      return;
    }
    editor.sync();
    const { commands } = editor.snapshot();
    if (!commands?.length) {
      editor.highlight(editor.startId);
      return;
    }
    if (programIssue(commands)) {
      return;
    }
    if (mode === 'start') {
      reset(initialRound);
    }
    if (!active) {
      fromStart = machine.round.steps === 0;
    }
    const program = active ?? new Program(commands);
    active = program;
    show(mode === 'step' ? 'stepping' : 'running');
    try {
      worker = openWorker(++runId, remaining, (result) => receive(program, result), finish);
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
    edited: () => reset(machine.round),
    clear: () => reset(initialRound, true),
    pause: () => finish('paused'),
    stop: () => finish('stopped'),
  };
}
