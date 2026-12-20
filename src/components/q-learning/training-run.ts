import {
  type Batch,
  type Training,
  type TrainingResult,
  emptyTraining,
  maxBatchMoves,
  maxRounds,
  movesPerRound,
  validRounds,
} from '@/lib/q-learning-training';
import { type Command, maxRunMs } from '@/lib/q-learning-command';
import { comparisonStart } from '@/lib/q-learning-grid';
import { courseRounds } from '@/lib/q-learning-course';
import { customStart } from '@/lib/q-learning-layout';
import { openWorker } from './run-worker';

export const speeds = [
  { label: 'Langsam', delay: 700, moves: 1 },
  { label: 'Normal', delay: 250, moves: 1 },
  { label: 'Schnell', delay: 125, moves: 10 },
  { label: 'Sehr schnell', delay: 125, moves: maxBatchMoves },
];
const compareTimelapse = { delay: 60, moves: maxBatchMoves };

function trainingPace(state: TrainingState, expression: Batch['expression']) {
  if (state.round.layout) {
    return compareTimelapse;
  }
  if (!('exploration' in expression)) {
    return speeds[state.speed];
  }
  return state.completed === 0 && state.round.steps < 8 ? speeds[1] : compareTimelapse;
}

type Phase =
  'ready' | 'running' | 'stepping' | 'paused' | 'stopped' | 'complete' | 'error' | 'limit';
export type TrainingState = Training & {
  phase: Phase;
  rounds: number;
  speed: number;
  previous: number;
  previousGoals: number;
};
export const initialTraining: TrainingState = {
  ...emptyTraining,
  phase: 'ready',
  rounds: 10,
  speed: 1,
  previous: 0,
  previousGoals: 0,
};

export function canStartTraining(phase: Phase, rounds: number) {
  return validRounds(rounds) && (phase === 'ready' || phase === 'paused' || phase === 'complete');
}

function nextRun(state: TrainingState, rounds: number): TrainingState {
  return {
    ...state,
    ...emptyTraining,
    round: state.round.layout ? customStart(state.round.layout) : emptyTraining.round,
    learning: { table: state.learning.table },
    previous: state.previous + state.completed,
    previousGoals: state.previousGoals + state.goals,
    lastRound: undefined,
    visits: undefined,
    rounds,
  };
}

export function createTraining(update: (state: TrainingState) => void) {
  let state = initialTraining;
  let worker: ReturnType<typeof openWorker<Batch, TrainingResult>> | undefined;
  let runId = 0;
  let remaining = maxRunMs;
  function dispose() {
    if (worker) {
      remaining = worker.dispose();
      worker = undefined;
    }
  }
  function show(next: TrainingState) {
    state = next;
    update(next);
  }
  function finish(phase: Phase) {
    dispose();
    show({ ...state, phase });
  }
  function reset() {
    dispose();
    show({ ...initialTraining, speed: state.speed, rounds: state.rounds });
  }
  function start(
    expression: Batch['expression'],
    rounds = state.rounds,
    mode: 'running' | 'stepping' = 'running',
  ) {
    if (worker || !canStartTraining(state.phase, rounds)) {
      return;
    }
    if (state.phase !== 'paused') {
      // Allow every move at the slowest pace, including scheduling overhead.
      remaining = maxRunMs + rounds * movesPerRound * (speeds[0].delay + 100);
      state = nextRun(state, rounds);
      if ('exploration' in expression && !state.round.layout) {
        state.round = comparisonStart;
      }
    }
    show({ ...state, phase: mode });
    const pace = () => trainingPace(state, expression);
    const batch = (): Batch => ({
      ...state,
      type: 'train',
      expression,
      batchMoves: mode === 'stepping' ? 1 : pace().moves,
    });
    function receive({ state: result }: TrainingResult) {
      if (!result?.learning?.table || result.commands <= state.commands) {
        return finish('error');
      }
      state = { ...state, ...result };
      if (state.completed === state.rounds) {
        return finish('complete');
      }
      if (mode === 'stepping') {
        return finish('paused');
      }
      update(state);
      worker?.schedule(batch, pace().delay);
    }
    try {
      worker = openWorker<Batch, TrainingResult>(++runId, remaining, receive, finish);
      worker.post(batch());
    } catch {
      finish('error');
    }
  }
  return {
    course: (
      layout: readonly string[],
      program: Command[],
      table: Training['learning']['table'],
    ) => {
      dispose();
      state = { ...initialTraining, round: customStart(layout), learning: { table } };
      start({ program }, courseRounds);
    },
    practice: (layout: readonly string[], table: Training['learning']['table']) => {
      dispose();
      state = { ...initialTraining, round: customStart(layout), learning: { table } };
      start({ exploration: 30 }, maxRounds);
    },
    compare: (exploration: number) => {
      dispose();
      state = { ...initialTraining, speed: speeds.length - 1 };
      start({ exploration }, maxRounds);
    },
    start,
    reset,
    dispose,
    setSpeed: (speed: number) => {
      if (speeds[speed]) {
        show({ ...state, speed });
      }
    },
    pause: () => finish('paused'),
    stop: () => finish('stopped'),
  };
}
