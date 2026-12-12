import { afterEach, expect, it, vi } from 'vitest';
import { createRun, initialState } from '@/components/q-learning/program-run';
import { executeStep, maxMoves, maxRunMs, type StepRequest } from '@/lib/q-learning-command';
import { initialRound } from '@/lib/q-learning-grid';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function setupRun() {
  vi.useFakeTimers();
  const replies: (() => void)[] = [];
  class DeferredWorker {
    onmessage?: (event: { data: ReturnType<typeof executeStep> }) => void;
    postMessage(request: StepRequest) {
      replies.push(() => this.onmessage?.({ data: executeStep(request) }));
    }
    terminate() {}
  }
  vi.stubGlobal('Worker', DeferredWorker);
  const commands = Array.from({ length: maxMoves + 1 }, (_, index) => ({
    type: 'move' as const,
    direction: 'up' as const,
    blockId: String(index),
  }));
  let state = initialState;
  const run = createRun((next) => {
    state = next;
  });
  run.attach({
    sync: vi.fn(),
    snapshot: () => ({ commands }),
    startId: 'start',
    lock: vi.fn(),
    highlight: vi.fn(),
  });
  return { run, state: () => state, reply: () => replies.shift()?.() };
}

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
  expect(state()).toEqual({ phase: 'stepping', round: initialRound, learning: { table: {} } });
  vi.advanceTimersByTime(4000);
  reply();
  expect(state()).toMatchObject({ phase: 'stepped', round: { steps: 1 } });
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
