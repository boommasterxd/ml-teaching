import { type Round, grid } from './q-learning-grid';

export const sources = {
  reward: 'Punkte des Zugs',
  steps: 'Schritte',
  total: 'Gesamtpunkte',
  row: 'Zeile',
  column: 'Spalte',
  cell: 'Feldnummer',
  old: 'Alter Q-Wert',
  future: 'Bester Folgewert',
  result: 'Rechenergebnis',
};
export const arithmetic = { plus: '+', minus: '−', multiply: '×', divide: '÷', maximum: 'Maximum' };
export const comparisons = {
  less: '<',
  greater: '>',
  equal: '=',
  unequal: '≠',
  atMost: '≤',
  atLeast: '≥',
};
export const logical = { and: 'und', or: 'oder' };
export type Expression =
  | { kind: 'number'; value: number }
  | { kind: 'source'; key: keyof typeof sources }
  | { kind: 'variable'; name: string }
  | { kind: 'goal' }
  | { kind: 'roll'; min: number; max: number }
  | { kind: 'chance'; percent: number }
  | {
      kind: 'binary';
      op: keyof typeof arithmetic | keyof typeof comparisons | keyof typeof logical;
      left: Expression;
      right: Expression;
    };

type Context = {
  round: Round;
  learning: {
    calculation?: number;
    last?: { old: number; best: number };
    variables?: Record<string, number>;
  };
};

export function validName(name: string) {
  return typeof name === 'string' && /^[\p{L}][\p{L}\d _-]{0,19}$/u.test(name);
}

export function validBounds(min: number, max: number) {
  return (
    Number.isInteger(min) && Number.isInteger(max) && min >= -10000 && max <= 10000 && min <= max
  );
}

function read(key: keyof typeof sources, { round, learning }: Context) {
  const values = {
    reward: round.reward,
    steps: round.steps,
    total: round.points,
    row: round.row + 1,
    column: round.column + 1,
    cell: round.row * grid[0].length + round.column + 1,
    old: learning.last?.old,
    future: learning.last?.best,
    result: learning.calculation,
  };
  if (!Object.hasOwn(values, key)) {
    return undefined;
  }
  return values[key];
}

function combine(op: string, a: unknown, b: unknown) {
  if (typeof a === 'boolean' && typeof b === 'boolean') {
    if (op === 'and') {
      return a && b;
    }
    if (op === 'or') {
      return a || b;
    }
  }
  if (typeof a !== 'number' || typeof b !== 'number') {
    return undefined;
  }
  switch (op) {
    case 'plus':
      return a + b;
    case 'minus':
      return a - b;
    case 'multiply':
      return a * b;
    case 'divide':
      return b === 0 ? undefined : a / b;
    case 'maximum':
      return Math.max(a, b);
    default:
      return compareNumbers(op, a, b);
  }
}

function compareNumbers(op: string, a: number, b: number) {
  switch (op) {
    case 'less':
      return a < b;
    case 'greater':
      return a > b;
    case 'unequal':
      return a !== b;
    case 'atMost':
      return a <= b;
    case 'atLeast':
      return a >= b;
    case 'equal':
      return a === b;
    default:
      return undefined;
  }
}

export function evaluate(expression: Expression, context: Context): number | boolean | undefined {
  let remaining = 50;
  function visit(node: Expression): number | boolean | undefined {
    if (--remaining < 0 || !node) {
      return undefined;
    }
    switch (node.kind) {
      case 'roll':
        return validBounds(node.min, node.max)
          ? node.min + Math.floor(Math.random() * (node.max - node.min + 1))
          : undefined;
      case 'source':
        return read(node.key, context);
      case 'number':
        return Number.isFinite(node.value) ? node.value : undefined;
      case 'variable': {
        const vars = context.learning.variables;
        return vars && validName(node.name) && Object.hasOwn(vars, node.name)
          ? vars[node.name]
          : undefined;
      }
      case 'chance':
        if (!Number.isInteger(node.percent) || node.percent < 0 || node.percent > 100) {
          return undefined;
        }
        return Math.random() * 100 < node.percent;
      case 'goal':
        return context.round.outcome === 'goal';
      case 'binary': {
        const result = combine(node.op, visit(node.left), visit(node.right));
        return typeof result === 'boolean' || Number.isFinite(result) ? result : undefined;
      }
      default:
        return undefined;
    }
  }
  return visit(expression);
}
