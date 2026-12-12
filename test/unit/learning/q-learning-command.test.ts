import { expect, it } from 'vitest';
import { executeStep, type StepRequest } from '@/lib/q-learning-command';
import { initialRound } from '@/lib/q-learning-grid';

const request: StepRequest = {
  type: 'move',
  direction: 'up',
  runId: 7,
  blockId: 'first',
  round: initialRound,
};

it('returns the originating run and block with the single movement result', () => {
  expect(executeStep(request)).toEqual({
    runId: 7,
    blockId: 'first',
    round: { row: 0, column: 1, outcome: 'free', points: -1, steps: 1 },
  });
});

it('rejects unknown commands, inherited direction names and missing block IDs', () => {
  for (const invalid of [{ type: 'script' }, { direction: 'constructor' }, { blockId: '' }]) {
    expect(executeStep({ ...request, ...invalid } as StepRequest)).toBeNull();
  }
});
