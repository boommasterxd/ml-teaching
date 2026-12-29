import * as Blockly from 'blockly/core';
import * as german from 'blockly/msg/de';
import { type Expression, evaluate } from '@/lib/q-learning-expression';
import { type Instruction, Program, programIssue } from '@/components/q-learning/program';
import { type Machine, executeStep, maxCommands } from '@/lib/q-learning-command';
import { expect, it } from 'vitest';
import { accepts } from '@/lib/q-learning-course';
import { choiceIssue } from '@/lib/q-learning-choice';
import { compile } from '@/components/q-learning/compile';
import { initialRound } from '@/lib/q-learning-grid';
import { startType } from '@/components/q-learning/blocks';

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
    {
      type: 'save',
      blockId: 'save',
      expression: {
        kind: 'binary',
        op: 'plus',
        left: { kind: 'source', key: 'future' },
        right: { kind: 'source', key: 'reward' },
      },
    },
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
  expect(result.end).toBe('commandLimit');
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

function eqVariable(name: string, value: number) {
  return {
    type: 'robot_compare',
    fields: { OP: 'EQ' },
    inputs: {
      A: { block: { type: 'robot_variable', fields: { VAR: { name, type: '' } } } },
      B: { block: { type: 'robot_number', fields: { NUM: value } } },
    },
  };
}

function moveBlock(direction: 'up' | 'right' | 'down' | 'left') {
  return { type: 'robot_move', fields: { DIRECTION: direction } };
}

function compileBlocks(next: Blockly.serialization.blocks.State) {
  const messages: Record<string, string> = {};
  for (const [key, value] of Object.entries(german)) {
    if (typeof value === 'string') {
      messages[key] = value;
    }
  }
  Blockly.setLocale(messages);
  const workspace = new Blockly.Workspace();
  try {
    const start = Blockly.serialization.blocks.append(
      { type: startType, next: { block: next } },
      workspace,
    );
    return compile(start);
  } finally {
    workspace.dispose();
  }
}

it('compiles extendable else-if chains for all four choice directions', () => {
  const compiled = compileBlocks({
    type: 'robot_set',
    fields: { VAR: { name: 'Richtung', type: '' } },
    inputs: {
      VALUE: {
        block: {
          type: 'robot_roll',
          inputs: {
            FROM: { block: { type: 'robot_number', fields: { NUM: 1 } } },
            TO: { block: { type: 'robot_number', fields: { NUM: 4 } } },
          },
        },
      },
    },
    next: {
      block: {
        type: 'robot_if',
        extraState: { elseIfCount: 2, hasElse: true },
        inputs: {
          IF0: { block: eqVariable('Richtung', 1) },
          DO0: { block: moveBlock('up') },
          IF1: { block: eqVariable('Richtung', 2) },
          DO1: { block: moveBlock('right') },
          IF2: { block: eqVariable('Richtung', 3) },
          DO2: { block: moveBlock('down') },
          ELSE: { block: moveBlock('left') },
        },
      },
    },
  });
  expect(compiled.issue).toBeUndefined();
  expect(choiceIssue(compiled.commands!)).toBeUndefined();
});

it('skips an if-only block without else when its condition is false', () => {
  const compiled = compileBlocks({
    type: 'robot_if',
    inputs: {
      IF0: {
        block: {
          type: 'robot_compare',
          fields: { OP: 'EQ' },
          inputs: {
            A: { block: { type: 'robot_number', fields: { NUM: 1 } } },
            B: { block: { type: 'robot_number', fields: { NUM: 2 } } },
          },
        },
      },
      DO0: { block: moveBlock('up') },
    },
  });
  expect(compiled.issue).toBeUndefined();
  const result = run(compiled.commands!);
  expect(result.end).toBe('end');
  expect(result.round.steps).toBe(0);
});

it('compiles and runs robot_until with robot_goal and a mache body', () => {
  const untilGoal = compileBlocks({
    type: 'robot_until',
    inputs: {
      BOOL: { block: { type: 'robot_goal' } },
      DO: {
        block: {
          type: 'robot_random',
          next: { block: { type: 'robot_act' } },
        },
      },
    },
  });
  expect(untilGoal.issue).toBeUndefined();
  expect(accepts(1, untilGoal.commands!)).toBe(true);
  const result = run(untilGoal.commands!);
  expect(['goal', 'moveLimit']).toContain(result.end);
  expect(result.round.steps).toBeGreaterThan(0);
});
