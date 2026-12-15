import { type Direction, initialRound, move } from '@/lib/q-learning-grid';
import { type StepRequest, executeStep, maxMoves, maxRunMs } from '@/lib/q-learning-command';
import { afterEach, expect, it, vi } from 'vitest';
import { createRun, initialState } from '@/components/q-learning/program-run';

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
  expect(state()).toMatchObject({ phase: 'limit', round: { steps: maxMoves } });
});
