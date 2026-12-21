import { type Direction, initialRound, move } from '@/lib/q-learning-grid';
import { type StepRequest, executeStep, maxMoves, maxRunMs } from '@/lib/q-learning-command';
import { type TrainingRequest, emptyTraining, trainBatch } from '@/lib/q-learning-training';
import { afterEach, expect, it, vi } from 'vitest';
import { createRun, initialState } from '@/components/q-learning/program-run';
import { createTraining, initialTraining } from '@/components/q-learning/training-run';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function setupRun(directions: Direction[] = Array(maxMoves + 1).fill('up')) {
  vi.useFakeTimers();
  const replies: (() => void)[] = [];
  class DeferredWorker extends EventTarget {
    postMessage(request: StepRequest) {
      replies.push(() =>
        this.dispatchEvent(new MessageEvent('message', { data: executeStep(request) })),
      );
    }
    terminate() {}
  }
  vi.stubGlobal('Worker', DeferredWorker);
  const commands = () =>
    directions.map((direction, index) => ({
      type: 'move' as const,
      direction,
      blockId: String(index),
    }));
  let state = initialState;
  const run = createRun((next) => {
    state = next;
  });
  run.attach({
    sync: vi.fn(),
    snapshot: () => ({ commands: commands() }),
    startId: 'start',
    lock: vi.fn(),
    highlight: vi.fn(),
  });
  return { run, state: () => state, reply: () => replies.shift()?.() };
}

it('keeps only the last two program successes, including blocked moves in the score', () => {
  const path: Direction[] = ['up', 'right', 'right', 'right', 'down'];
  const { run, state, reply } = setupRun(path);
  function finish() {
    for (let i = 0; i < path.length; i++) {
      reply();
      vi.advanceTimersByTime(600);
    }
  }
  run.reset(move(initialRound, 'right'));
  run.execute('step');
  reply();
  run.execute('resume');
  finish();
  expect(state().progress.completed).toBe(false);

  run.execute('start');
  finish();
  expect(state().progress).toEqual({ completed: true, results: [{ steps: 5, points: 6 }] });
  path.unshift('right');
  run.execute('start');
  finish();
  path.splice(0, path.length, 'down', 'down', 'down', 'right', 'right', 'right', 'up', 'up', 'up');
  run.reset(initialRound);
  run.execute('step');
  reply();
  run.execute('resume');
  finish();
  run.edited();
  run.reset(initialRound);
  expect(state().progress.results).toEqual([
    { steps: 6, points: 4 },
    { steps: 9, points: 2 },
  ]);
});

it('isolates a fresh attempt from pending replies and the previous deadline', () => {
  const { run, state, reply } = setupRun();
  run.execute('start');
  vi.advanceTimersByTime(9000);
  reply();
  vi.advanceTimersByTime(9000);
  reply();
  vi.advanceTimersByTime(9000);
  run.reset(initialRound);
  run.execute('step');
  reply();
  expect(state()).toEqual({
    ...initialState,
    phase: 'stepping',
    learning: {
      table: {
        1: { up: -1, right: 0, down: 0, left: 0 },
        6: { up: -0.5, right: 0, down: 0, left: 0 },
      },
    },
  });
  vi.advanceTimersByTime(4000);
  reply();
  expect(state()).toMatchObject({ phase: 'stepped', round: { steps: 1 } });
  expect(state().learning.table[6].up).toBe(-0.75);
});

it('stops at the active time budget while excluding pauses', () => {
  const { run, state, reply } = setupRun();
  run.execute('start');
  reply();
  run.pause();
  vi.advanceTimersByTime(maxRunMs);
  expect(state().phase).toBe('paused');
  run.execute('resume');
  for (let i = 0; i < 3; i++) {
    vi.advanceTimersByTime(9000);
    reply();
  }
  vi.advanceTimersByTime(3000);
  expect(state()).toMatchObject({ phase: 'limit', round: { steps: 4 } });
});

it('ends long chains after the movement budget', () => {
  const { run, state, reply } = setupRun();
  run.execute('start');
  for (let i = 0; i <= maxMoves; i++) {
    reply();
    vi.advanceTimersByTime(600);
  }
  expect(state()).toMatchObject({ phase: 'moveLimit', round: { steps: maxMoves } });
});

const reward = { kind: 'source', key: 'reward' } as const;

it('updates the start cell again in round two and permits all 200 full rounds', () => {
  const random = vi.spyOn(Math, 'random').mockReturnValue(0);
  try {
    const input = {
      type: 'train',
      expression: reward,
      runId: 1,
      rounds: 200,
      batchMoves: 97,
    } as const;
    let { state } = trainBatch({ ...emptyTraining, ...input })!;
    expect(state.completed).toBe(1);
    expect(state.lastRound).toBe('limit');
    // Each round's first upward move earns -1. The first update was -0.5.
    expect(state.learning.table[6].up).toBe(-0.75);
    for (let batch = 1; batch < 1000 && state.completed < 200; batch++) {
      ({ state } = trainBatch({ ...state, ...input })!);
    }
    expect(state).toMatchObject({ completed: 200, commands: 30000, round: initialRound });
    expect(trainBatch({ ...state, ...input })).toBeNull();
  } finally {
    random.mockRestore();
  }
});

function setupTraining() {
  vi.useFakeTimers();
  const replies: (() => void)[] = [];
  class BatchWorker extends EventTarget {
    postMessage(request: TrainingRequest) {
      replies.push(() =>
        this.dispatchEvent(new MessageEvent('message', { data: trainBatch(request) })),
      );
    }
    terminate() {}
  }
  vi.stubGlobal('Worker', BatchWorker);
  let state = initialTraining;
  const run = createTraining((next) => {
    state = next;
  });
  return { run, replies, current: () => state };
}

it('keeps learned values when adding rounds and applies pace changes to the next batch', () => {
  const { run, replies, current } = setupTraining();
  const random = vi.spyOn(Math, 'random').mockReturnValue(0);
  try {
    run.setSpeed(3);
    run.start(reward, 1);
    replies.shift()!();
    expect(current()).toMatchObject({ phase: 'complete', completed: 1, commands: 150 });
    expect(current().learning.table[6].up).toBe(-0.5);
    run.setSpeed(0);
    run.start(reward, 2);
    replies.shift()!();
    expect(current().learning.table[6].up).toBe(-0.75);
    expect(current().round.steps).toBe(1);
    run.setSpeed(3);
    vi.advanceTimersByTime(700);
    replies.shift()!();
    vi.advanceTimersByTime(125);
    replies.shift()!();
    expect(current()).toMatchObject({
      phase: 'complete',
      previous: 1,
      completed: 2,
      commands: 300,
    });
    expect(current().learning.table[6].up).toBe(-0.875);
    run.reset();
    expect(current().learning.table).toEqual({});
    expect(current().previous).toBe(0);
  } finally {
    random.mockRestore();
  }
});

it('resumes only a confirmed training batch and isolates stale replies after reset', () => {
  const { run, replies, current } = setupTraining();
  run.start(reward);
  replies.shift()!();
  vi.advanceTimersToNextTimer();
  run.pause();
  const paused = current();
  replies.shift()!();
  expect(current()).toBe(paused);
  run.start(reward);
  replies.shift()!();
  expect(current().commands).toBeGreaterThan(paused.commands);
  vi.advanceTimersToNextTimer();
  run.reset();
  run.start(reward);
  replies.shift()!();
  expect(current()).toEqual({ ...initialTraining, phase: 'running' });
  run.stop();
  replies.shift()!();
  expect(current()).toEqual({ ...initialTraining, phase: 'stopped' });
});
