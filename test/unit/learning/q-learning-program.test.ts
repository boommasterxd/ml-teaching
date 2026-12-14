import { type Expression, evaluate } from '@/lib/q-learning-expression';
import { type Instruction, Program, programIssue } from '@/components/q-learning/program';
import { type Machine, executeStep, maxCommands } from '@/lib/q-learning-command';
import { expect, it } from 'vitest';
import { initialRound } from '@/lib/q-learning-grid';

const initial: Machine = { round: initialRound, learning: { table: {} } };
const number = (value: number): Expression => ({ kind: 'number', value });
const steps: Expression = { kind: 'source', key: 'steps' };

function run(commands: Instruction[]) {
  expect(programIssue(commands)).toBeUndefined();
  const program = new Program(commands);
  let machine = initial;
  for (let i = 0; i < maxCommands; i++) {
    const result = executeStep({ ...machine, ...program.command, runId: 1 });
    if (!result) {
      throw Error('Rejected ' + program.current.type);
    }
    machine = { round: result.round, learning: result.learning };
    const end = program.advance(machine);
    if (end) {
      return { ...machine, end };
    }
  }
  throw Error('Command limit ignored');
}

it('resumes nested branches and repeats until a sensed value meets the condition', () => {
  const result = run([
    {
      type: 'until',
      blockId: 'loop',
      expression: { kind: 'binary', op: 'equal', left: steps, right: number(4) },
      body: [
        {
          type: 'if',
          blockId: 'branch',
          expression: { kind: 'binary', op: 'less', left: steps, right: number(1) },
          body: [{ type: 'move', direction: 'up', blockId: 'up' }],
          otherwise: [{ type: 'move', direction: 'right', blockId: 'right' }],
        },
      ],
    },
    { type: 'move', direction: 'down', blockId: 'finish' },
    { type: 'best', blockId: 'best' },
    { type: 'reward', blockId: 'reward' },
    { type: 'save', blockId: 'save' },
    { type: 'move', direction: 'left', blockId: 'ignored' },
  ]);
  expect(result.end).toBe('goal');
  expect(result.round.steps).toBe(5);
  expect(result.learning.table[4].down).toBe(10);
});

it('bounds nested loops even without movement and preserves named values', () => {
  const set: Instruction = { type: 'set', blockId: 'store', name: 'Merker', expression: number(6) };
  const read: Instruction = {
    type: 'read',
    blockId: 'load',
    expression: {
      kind: 'binary',
      op: 'divide',
      left: { kind: 'variable', name: 'Merker' },
      right: number(2),
    },
  };
  const loop: Instruction = { type: 'times', count: 40, blockId: 'loop', body: [read] };
  const result = run([set, { type: 'times', count: 40, blockId: 'outer', body: [loop] }]);
  expect(result.end).toBe('limit');
  expect(result.learning.calculation).toBe(3);
  expect(result.round).toEqual(initialRound);
});

it('evaluates logical expressions and rejects missing variables and division by zero', () => {
  const positive: Expression = { kind: 'binary', op: 'greater', left: number(1), right: steps };
  const test: Expression = { kind: 'binary', op: 'or', left: positive, right: { kind: 'goal' } };
  expect(evaluate({ kind: 'binary', op: 'and', left: test, right: positive }, initial)).toBe(true);
  expect(evaluate({ kind: 'variable', name: 'constructor' }, initial)).toBeUndefined();
  expect(
    evaluate({ kind: 'binary', op: 'divide', left: number(1), right: steps }, initial),
  ).toBeUndefined();
});
