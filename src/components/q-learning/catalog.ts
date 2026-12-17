import { arithmetic, comparisons, logical, sources } from '@/lib/q-learning-expression';
import { directions, operations } from '@/lib/q-learning-command';
import { hasOwnKey } from '@/lib/has-own-key';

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
  return Object.entries(labels).map(([value, label]) => ({
    type,
    category,
    field,
    value,
    label,
    output,
  }));
}

export const palette: Piece[] = [
  ...options('movement', 'move', 'DIRECTION', directions, undefined),
  ...group('movement', {
    choose: 'Wähle Richtung 20 % Zufall',
    random: 'Wähle zufällig',
    greedy: 'Wähle beste Richtung',
    act: operations.act,
  }),
  ...options('sensing', 'sense', 'KEY', sources, 'Number').filter(
    (item) => !['old', 'future', 'result', 'random'].includes(item.value!),
  ),
  { type: 'goal', label: 'Ziel erreicht?', category: 'sensing', output: 'Boolean' },
  ...group('control', {
    if: 'Falls … sonst',
    times: 'Wiederhole … mal',
    until: 'Wiederhole bis …',
    repeat: operations.repeat,
  }),
  { type: 'chance', label: 'Zufall mit 20 %', category: 'logic', output: 'Boolean' },
  { type: 'dice', label: sources.random, category: 'logic', output: 'Number' },
  ...options('logic', 'compare', 'OP', comparisons, 'Boolean'),
  ...options('logic', 'logic', 'OP', logical, 'Boolean'),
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
