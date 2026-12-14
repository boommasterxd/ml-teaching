import { type Machine, type StepRequest, executeStep } from '@/lib/q-learning-command';
import { expect, it } from 'vitest';
import { initialRound } from '@/lib/q-learning-grid';

const request: StepRequest = {
  type: 'move',
  direction: 'up',
  runId: 7,
  blockId: 'first',
  round: initialRound,
  learning: { table: {} },
};

it('returns the originating run and block with the single movement result', () => {
  expect(executeStep(request)).toMatchObject({
    runId: 7,
    blockId: 'first',
    round: {
      direction: 'up',
      reward: -1,
      row: 0,
      column: 1,
      outcome: 'free',
      points: -1,
      steps: 1,
    },
  });
});

it('rejects unknown commands, inherited direction names and missing block IDs', () => {
  for (const invalid of [
    { type: 'script' },
    { direction: 'constructor' },
    { blockId: '' },
    { blockId: 'x'.repeat(129) },
  ]) {
    const malformed = { ...request };
    Object.assign(malformed, invalid);
    expect(executeStep(malformed)).toBeNull();
  }
});

it('uses the programmed arithmetic, including the previous estimate and the next maximum', () => {
  const start = {
    ...request,
    learning: {
      table: {
        6: { up: 2, right: 0, left: 0, down: 0 },
        1: { up: -1, right: 4, left: 1, down: 0 },
      },
    },
  };
  const moved = executeStep(start)!;
  expect(moved.learning.table[6].up).toBe(2);
  const updated = runFormula(moved);
  expect(updated.learning.table[6].up).toBeCloseTo(2.3);
  expect(updated.learning.table[1]).toEqual(start.learning.table[1]);
  expect(runFormula(moved, 100).learning.table[6].up).toBeCloseTo(2.6);
});

it('learns from the goal without adding a future reward', () => {
  const terminal = executeStep({
    ...request,
    direction: 'down',
    round: { ...initialRound, row: 0, column: 4 },
    learning: { table: { 9: { up: 100, right: 0, left: 0, down: 0 } } },
  })!;
  expect(runFormula(terminal).learning.table[4].down).toBe(5);
});

function runFormula(state: Machine, rate = 50) {
  for (const type of ['best', 'discount', 'reward', 'subtract', 'rate', 'add', 'save'] as const) {
    const discount = type === 'discount' ? 90 : undefined;
    const percent = type === 'rate' ? rate : discount;
    state = executeStep({ ...state, type, percent, runId: 1, blockId: type })!;
  }
  return state;
}

it('uses the learned best direction without exploration and rejects invalid probabilities', () => {
  const choice = {
    ...request,
    type: 'choose' as const,
    percent: 0,
    learning: { table: { 6: { up: -1, right: -1, left: 0, down: 2 } } },
  };
  const selected = executeStep(choice)!;
  expect(selected.learning.chosen).toBe('down');
  expect(executeStep({ ...selected, type: 'act' })?.round.direction).toBe('down');
  expect(executeStep({ ...choice, percent: 101 })).toBeNull();
});
