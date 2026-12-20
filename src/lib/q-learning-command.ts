import { type Direction, type Round, comparisonGrid, grid, move } from './q-learning-grid';
import { type Expression, evaluate, validName } from './q-learning-expression';
import { hasOwnKey } from './has-own-key';

export const maxBlocks = 50;
export const maxMoves = 40;
export const maxCommands = 400;
export const maxRunMs = 30000;

export const directions = {
  up: 'oben',
  right: 'rechts',
  down: 'unten',
  left: 'links',
} satisfies Record<Direction, string>;
export function isDirection(value: unknown): value is Direction {
  return hasOwnKey(directions, value);
}
export const directionKeys = Object.keys(directions).filter(isDirection);

export const operations = {
  rounds: 'Trainiere 100 Runden',
  take: 'Nimm die Punkte des Zugs',
  choose: 'Wähle Richtung',
  act: 'Gehe in diese Richtung',
  best: 'Nimm den besten Folgewert',
  discount: 'Zukunft: Behalte',
  reward: 'Addiere die Punkte',
  subtract: 'Ziehe den alten Q-Wert ab',
  rate: 'Lernrate: Nimm',
  add: 'Addiere den alten Q-Wert',
  save: 'Speichere den Q-Wert',
  repeat: 'Wiederhole bis zum Ziel',
};

type Operation = keyof typeof operations;
export const percentages = { choose: 20, discount: 90, rate: 50 };
export type Command = { blockId: string } & (
  | { type: 'move'; direction: Direction }
  | { type: Operation; percent?: number }
  | { type: 'random' | 'greedy' }
  | { type: 'if' | 'until' | 'read'; expression: Expression }
  | { type: 'set'; expression: Expression; name: string }
  | { type: 'times'; count: number }
);

type Values = Record<Direction, number>;
type Transition = { from: number; direction: Direction; old: number; best: number };
export type Learning = {
  table: Record<number, Values>;
  variables?: Record<string, number>;
  condition?: boolean;
  chosen?: Direction;
  last?: Transition;
  calculation?: number;
  update?: { value: number; target?: number; formula?: string };
  message?: string;
};
export type Machine = { round: Round; learning: Learning };
export type StepRequest = Command & Machine & { runId: number; autoLearn?: boolean };
export type StepResult = Machine & { runId: number; blockId: string };

function validPercentage(value: unknown) {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 100;
}

function isOperation(command: Command): command is Extract<Command, { type: Operation }> {
  return hasOwnKey(operations, command.type);
}

export function validCommand(command: Command) {
  if (typeof command?.blockId !== 'string' || !command.blockId || command.blockId.length > 128) {
    return false;
  }
  if (isOperation(command)) {
    return hasOwnKey(percentages, command.type)
      ? validPercentage(command.percent)
      : command.percent === undefined;
  }
  switch (command.type) {
    case 'move':
      return isDirection(command.direction);
    case 'random':
    case 'greedy':
      return true;
    case 'times':
      return Number.isInteger(command.count) && command.count > 0 && command.count <= maxMoves;
    case 'set':
      return validName(command.name) && !!command.expression;
    case 'if':
    case 'until':
    case 'read':
      return !!command.expression;
    default:
      return false;
  }
}

export function cellIndex(round: Round) {
  return round.row * (round.comparison ? comparisonGrid : grid)[0].length + round.column;
}

export function valuesAt(learning: Learning, index: number): Values {
  return learning.table[index] ?? { up: 0, right: 0, down: 0, left: 0 };
}

export function displayValue(value: number) {
  return value.toLocaleString('de-DE', { maximumFractionDigits: 3 });
}

function choose(values: Values, exploration: number) {
  const best = Math.max(...Object.values(values));
  const options =
    Math.random() < exploration / 100
      ? directionKeys
      : directionKeys.filter((key) => values[key] === best);
  return options[Math.floor(Math.random() * options.length)];
}

function walk({ round, learning }: Machine, direction: Direction): Machine {
  const from = cellIndex(round);
  const old = valuesAt(learning, from)[direction];
  const next = move(round, direction);
  const best =
    next.outcome === 'goal' ? 0 : Math.max(...Object.values(valuesAt(learning, cellIndex(next))));
  return {
    round: next,
    learning: {
      table: learning.table,
      variables: learning.variables,
      last: { from, direction, old, best },
      message: `Nach ${directions[direction]} · Punkte: ${next.reward}`,
    },
  };
}

export const discount = 0.5;
export const alpha = 0.5;

function save(learning: Learning, last: Transition, value: number, target?: number): Learning {
  const row = { ...valuesAt(learning, last.from), [last.direction]: value };
  return {
    ...learning,
    table: { ...learning.table, [last.from]: row },
    update: { value, target },
    message: `Q-Wert: ${displayValue(last.old)} → ${displayValue(value)}`,
  };
}

export function updatedEstimate(old: number, target: number, rate = alpha) {
  return old + rate * (target - old);
}

export function adjustValue(
  { round, learning }: Machine,
  target: number,
  rate = alpha,
): Machine | null {
  const { last } = learning;
  if (!last || !Number.isFinite(target)) {
    return null;
  }
  const value = updatedEstimate(last.old, target, rate);
  return Number.isFinite(value) ? { round, learning: save(learning, last, value, target) } : null;
}

function calculate(request: StepRequest, last: Transition): Learning | null {
  const { learning, round, type } = request;
  if (type === 'take') {
    return { ...learning, calculation: round.reward, message: 'Punkte des Zugs: ' + round.reward };
  }
  if (type === 'best') {
    return {
      ...learning,
      calculation: last.best,
      message: `Bester Folgewert: ${displayValue(last.best)}`,
    };
  }
  const value = learning.calculation;
  if (value === undefined) {
    return null;
  }
  if (type === 'save') {
    return save(learning, last, value);
  }
  const factor = 'percent' in request ? (request.percent ?? 0) : 0;
  const operands = {
    discount: ['×', factor / 100],
    reward: ['+', round.reward],
    subtract: ['−', last.old],
    rate: ['×', factor / 100],
    add: ['+', last.old],
  } as const;
  if (!hasOwnKey(operands, type)) {
    return null;
  }
  const [operator, operand] = operands[type];
  const result =
    operator === '×' ? value * operand : value + (operator === '+' ? operand : -operand);
  const right = operand < 0 ? `(${displayValue(operand)})` : displayValue(operand);
  const message = `${displayValue(value)} ${operator} ${right} = ${displayValue(result)}`;
  return Number.isFinite(result) ? { ...learning, calculation: result, message } : null;
}

function evaluateBlock(request: Extract<StepRequest, { expression: Expression }>): Machine | null {
  const { round, learning, type, expression } = request;
  const value = evaluate(expression, request);
  if (value === undefined) {
    return null;
  }
  if (type === 'if' || type === 'until') {
    if (typeof value !== 'boolean') {
      return null;
    }
    return {
      round,
      learning: {
        ...learning,
        condition: value,
        message: value ? 'Bedingung erfüllt' : 'Bedingung nicht erfüllt',
      },
    };
  }
  if (type === 'set') {
    if (typeof value !== 'number') {
      return null;
    }
    const variables = { ...learning.variables, [request.name]: value };
    return {
      round,
      learning: { ...learning, variables, message: `${request.name} = ${displayValue(value)}` },
    };
  }
  if (typeof value === 'boolean') {
    return { round, learning: { ...learning, condition: value, message: value ? 'Ja' : 'Nein' } };
  }
  return {
    round,
    learning: { ...learning, calculation: value, message: `Ergebnis: ${displayValue(value)}` },
  };
}

function apply(request: StepRequest): Machine | null {
  const { round, learning, type } = request;
  if (type === 'move') {
    return walk(request, request.direction);
  }
  if ('expression' in request) {
    return evaluateBlock(request);
  }
  if (type === 'rounds') {
    return { round, learning: { ...learning, message: 'Vorschau einer Trainingsrunde' } };
  }
  if (type === 'times') {
    return { round, learning: { ...learning, message: `Wiederhole ${request.count}-mal` } };
  }
  if (type === 'choose' || type === 'random' || type === 'greedy') {
    const defaultChance = type === 'random' ? 100 : 0;
    const chance = type === 'choose' ? (request.percent ?? 0) : defaultChance;
    const chosen = choose(valuesAt(learning, cellIndex(round)), chance);
    return {
      round,
      learning: {
        table: learning.table,
        variables: learning.variables,
        chosen,
        message: `Gewählt: ${directions[chosen]}`,
      },
    };
  }
  if (type === 'act') {
    return learning.chosen ? walk(request, learning.chosen) : null;
  }
  if (type === 'repeat') {
    return {
      round,
      learning: {
        table: learning.table,
        variables: learning.variables,
        message: 'Weiter beim ersten Block',
      },
    };
  }
  const next = learning.last && calculate(request, learning.last);
  return next ? { round, learning: next } : null;
}

export function executeStep(request: StepRequest): StepResult | null {
  if (
    !validCommand(request) ||
    !Number.isSafeInteger(request.runId) ||
    !request.round ||
    !request.learning?.table
  ) {
    return null;
  }
  const { runId, blockId } = request;
  const result = apply(request);
  const automatic = request.autoLearn && (request.type === 'move' || request.type === 'act');
  const next =
    result && automatic && result.learning.last
      ? adjustValue(result, result.round.reward + discount * result.learning.last.best)
      : result;
  return next && { runId, blockId, ...next };
}
