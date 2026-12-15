import { type Machine, executeStep } from './q-learning-command';
import { initialRound } from './q-learning-grid';

export const exampleStart: Machine = {
  round: { ...initialRound, row: 0, column: 1, outcome: 'free' },
  learning: { table: { 2: { up: 0, right: 6, down: 0, left: 0 } } },
};

export const exampleMove = { type: 'move', direction: 'right', blockId: 'example-right' } as const;

export function exampleStep() {
  return executeStep({ ...exampleStart, ...exampleMove, runId: 0, autoLearn: true })!;
}
