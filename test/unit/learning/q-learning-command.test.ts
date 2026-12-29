import { type Machine, type StepRequest, executeStep, valuesAt } from '@/lib/q-learning-command';
import { exampleStart, exampleStep, writeExample } from '@/lib/q-learning-example';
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
  const old = { kind: 'source', key: 'old' } as const;
  const target = {
    kind: 'binary',
    op: 'plus',
    left: { kind: 'source', key: 'reward' },
    right: {
      kind: 'binary',
      op: 'multiply',
      left: { kind: 'number', value: 0.9 },
      right: { kind: 'source', key: 'future' },
    },
  } as const;
  return executeStep({
    ...state,
    type: 'save',
    runId: 1,
    blockId: 'save',
    expression: {
      kind: 'binary',
      op: 'plus',
      left: old,
      right: {
        kind: 'binary',
        op: 'multiply',
        left: { kind: 'number', value: rate / 100 },
        right: { kind: 'binary', op: 'minus', left: target, right: old },
      },
    },
  })!;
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

it('starts every unvisited field at zero without seeding the example', () => {
  for (let index = 0; index < 25; index++) {
    expect(valuesAt(request.learning, index)).toEqual({ up: 0, right: 0, down: 0, left: 0 });
  }
  expect(request.learning.table).toEqual({});
});

it('updates only the right action in row one, column two in the prepared step', () => {
  const moved = exampleStep();
  expect(moved.learning.table).toEqual(exampleStart.learning.table);
  expect(moved.learning.update).toBeUndefined();
  const reward = { kind: 'source', key: 'reward' } as const;
  const first = writeExample(moved, reward)!;
  expect(first.learning.update).toMatchObject({ target: -1, value: -0.5 });
  expect(first.learning.table[1]).toEqual({ up: 0, right: -0.5, down: 0, left: 0 });
  const { round, learning } = writeExample(exampleStep(), {
    kind: 'binary',
    op: 'plus',
    left: reward,
    right: {
      kind: 'binary',
      op: 'multiply',
      left: { kind: 'number', value: 0.5 },
      right: { kind: 'source', key: 'future' },
    },
  })!;
  expect(round).toMatchObject({ row: 0, column: 2, direction: 'right', reward: -1 });
  expect(learning.last).toEqual({ from: 1, direction: 'right', old: 0, best: 6 });
  expect(learning.update).toEqual({ target: 2, value: 1, formula: '−1 + (0,5 × 6)' });
  expect(learning.table).toEqual({
    1: { up: 0, right: 1, down: 0, left: 0 },
    2: { up: 0, right: 6, down: 0, left: 0 },
  });
  expect(exampleStart.learning.table[1]).toBeUndefined();
});

it('preserves adjacent actions and keeps precision across updates', () => {
  const row = { up: 0.12345, right: 7, down: 2, left: 3 };
  const result = executeStep({ ...request, autoLearn: true, learning: { table: { 6: row } } })!;
  expect(result.learning.table[6]).toEqual({ ...row, up: row.up + 0.5 * (-1 - row.up) });
  expect(row.up).toBe(0.12345);
});

it('uses a zero continuation on an automatic goal move even with a nonzero goal row', () => {
  const result = executeStep({
    ...request,
    autoLearn: true,
    direction: 'down',
    round: { ...initialRound, row: 0, column: 4 },
    learning: { table: { 9: { up: 100, right: 0, down: 0, left: 0 } } },
  })!;
  expect(result.learning.last?.best).toBe(0);
  expect(result.learning.table[4].down).toBe(5);
});
