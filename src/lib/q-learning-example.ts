import { type Expression, arithmetic, evaluate } from './q-learning-expression';
import { type Machine, adjustValue, displayValue, executeStep } from './q-learning-command';
import { initialRound } from './q-learning-grid';

export const exampleStart: Machine = {
  round: { ...initialRound, row: 0, column: 1, outcome: 'free' },
  learning: { table: { 2: { up: 0, right: 6, down: 0, left: 0 } } },
};

export const exampleMove = { type: 'move', direction: 'right', blockId: 'example-right' } as const;

export function exampleStep() {
  return executeStep({ ...exampleStart, ...exampleMove, runId: 0 })!;
}

export function number(n: number) {
  return displayValue(n).replace('-', '−');
}

function formula(node: Expression, machine: Machine, nested = false): string {
  if (node.kind === 'binary' && (node.op === 'plus' || node.op === 'multiply')) {
    const text = [
      formula(node.left, machine, true),
      arithmetic[node.op],
      formula(node.right, machine, true),
    ].join(' ');
    return nested ? '(' + text + ')' : text;
  }
  return number(Number(evaluate(node, machine)));
}

export function writeExample(machine: Machine, expression: Expression) {
  const target = evaluate(expression, machine);
  if (typeof target !== 'number') {
    return null;
  }
  const result = adjustValue(machine, target);
  if (!result?.learning.update) {
    return null;
  }
  result.learning.update.formula = formula(expression, machine);
  return result;
}
