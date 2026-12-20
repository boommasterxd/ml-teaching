import { arithmetic, comparisons, logical, sources } from '@/lib/q-learning-expression';
import { directions, operations } from '@/lib/q-learning-command';
import { hasOwnKey } from '@/lib/has-own-key';

export const operatorNames = {
  ADD: 'plus',
  MINUS: 'minus',
  MULTIPLY: 'multiply',
  DIVIDE: 'divide',
  LT: 'less',
  GT: 'greater',
  EQ: 'equal',
  NEQ: 'unequal',
  LTE: 'atMost',
  GTE: 'atLeast',
  AND: 'and',
  OR: 'or',
} as const;

export const categories = {
  movement: { label: 'Bewegung', colour: '#007257' },
  sensing: { label: 'Wahrnehmung', colour: '#2359a1' },
  control: { label: 'Kontrolle', colour: '#a34208' },
  logic: { label: 'Logik', colour: '#7041a0' },
  math: { label: 'Rechnen', colour: '#805d00' },
  learning: { label: 'Lernen', colour: '#b0233c' },
  variables: { label: 'Variablen', colour: '#993471' },
};

export type Category = keyof typeof categories;
export type Piece = {
  type: string;
  label: string;
  category: Category;
  output?: 'Number' | 'Boolean';
  field?: string;
  value?: string;
};
function group(category: Category, labels: Record<string, string>): Piece[] {
  return Object.entries(labels).map(([type, label]) => ({ type, label, category }));
}

function options(
  category: Category,
  type: string,
  field: string,
  labels: Record<string, string>,
  output: Piece['output'],
): Piece[] {
  return Object.entries(labels).map(([key, label]) => ({
    type,
    category,
    field,
    value:
      field === 'OP' && type !== 'combine'
        ? (Object.entries(operatorNames).find(([, name]) => name === key)?.[0] ?? key)
        : key,
    label,
    output,
  }));
}

export const palette: Piece[] = [
  ...options('movement', 'move', 'DIRECTION', directions, undefined),
  ...group('movement', {
    choose: 'Wähle Richtung 20 % Zufall',
    random: 'Wähle eine zufällige Richtung',
    greedy: 'Wähle beste Richtung',
    act: operations.act,
  }),
  ...options('sensing', 'sense', 'KEY', sources, 'Number').filter(
    (item) => !['old', 'future', 'result'].includes(item.value!),
  ),
  { type: 'goal', label: 'Ziel erreicht?', category: 'sensing', output: 'Boolean' },
  { type: 'if', label: 'Falls … dann', category: 'control', value: 'if' },
  { type: 'if', label: 'Falls … dann … sonst', category: 'control', value: 'ifelse' },
  ...group('control', {
    times: 'Wiederhole … mal',
    until: 'Wiederhole bis …',
    repeat: operations.repeat,
  }),
  { type: 'chance', label: 'Zufall mit 20 %', category: 'logic', output: 'Boolean' },
  ...options('logic', 'compare', 'OP', comparisons, 'Boolean'),
  ...options('logic', 'logic', 'OP', logical, 'Boolean'),
  { type: 'roll', label: 'Zufallszahl zwischen … und …', category: 'math', output: 'Number' },
  { type: 'dice', label: 'Zufallszahl von 0 bis 99', category: 'math', output: 'Number' },
  { type: 'number', label: 'Zahl', category: 'math', output: 'Number' },
  ...options('math', 'math', 'OP', arithmetic, 'Number'),
  { type: 'result', label: sources.result, category: 'math', output: 'Number' },
  ...group('math', {
    read: 'Berechne …',
    reward: operations.reward,
    subtract: operations.subtract,
    add: operations.add,
  }),
  { type: 'old', label: sources.old, category: 'learning', output: 'Number' },
  { type: 'future', label: sources.future, category: 'learning', output: 'Number' },
  ...group('learning', {
    best: operations.best,
    discount: 'Zukunft: Behalte 90 %',
    rate: 'Lernrate: Nimm 50 %',
    save: operations.save,
  }),
  ...group('variables', { set: 'Setze Variable' }),
  { type: 'variable', label: 'Wert einer Variablen', category: 'variables', output: 'Number' },
];

export function isCategory(key: unknown): key is Category {
  return hasOwnKey(categories, key);
}

export const choiceCategories: Category[] = ['movement', 'variables', 'control', 'logic', 'math'];
const choicePieces = palette.filter((piece) =>
  ['random', 'act', 'set', 'variable', 'roll', 'if', 'compare'].includes(piece.type),
);
export const choicePalette: Piece[] = [
  ...choicePieces,
  ...options('math', 'number', 'NUM', { '1': '1', '2': '2', '3': '3', '4': '4' }, 'Number'),
  ...palette.filter((piece) => piece.category === 'movement' && !choicePieces.includes(piece)),
];
export const movementPalette = palette.filter((piece) => piece.type === 'move');
export const categoryKeys = Object.keys(categories).filter(isCategory);

export const examplePalette: Piece[] = [
  { type: 'points', label: 'Erhaltene Punkte', category: 'sensing', output: 'Number' },
  { type: 'decimal', label: 'Zahl', category: 'math', output: 'Number' },
  ...options(
    'math',
    'combine',
    'OP',
    { plus: arithmetic.plus, multiply: arithmetic.multiply },
    'Number',
  ),
  { type: 'next', label: 'Bester Q-Wert am neuen Feld', category: 'learning', output: 'Number' },
  { type: 'adjust', label: 'Q-Wert anpassen', category: 'learning' },
];
export const exampleCategories = categoryKeys.filter((key) =>
  examplePalette.some((piece) => piece.category === key),
);
