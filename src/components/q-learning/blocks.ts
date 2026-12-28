import * as Blockly from 'blockly/core';
import { type Category, categories, palette } from './catalog';
import { directions, operations, percentages } from '@/lib/q-learning-command';
import { arithmetic } from '@/lib/q-learning-expression';
import { hasOwnKey } from '@/lib/has-own-key';
import { standardBlocks } from './standard-blocks';

export const startType = 'robot_start';
const statement = 'robot_move';
const link = { previousStatement: statement, nextStatement: statement };
const input = (name: string, check?: string) => ({ type: 'input_value', name, check });

function dropdown(name: string, values: Record<string, string>) {
  return {
    type: 'field_dropdown',
    name,
    options: Object.entries(values).map(([key, label]) => [label, key]),
  };
}

function block(
  type: string,
  category: Category,
  message0: string,
  args0: object[] = [],
  output?: string,
) {
  return {
    type: 'robot_' + type,
    colour: categories[category].colour,
    message0,
    args0,
    ...(output ? { output } : link),
  };
}

function percent(value: number) {
  const values = new Set([value, 0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
  return {
    type: 'field_dropdown',
    name: 'PERCENT',
    options: Array.from(values, (n) => [`${n} %`, String(n)]),
  };
}

function binary(
  type: string,
  category: Category,
  options: Record<string, string>,
  check: string,
  output: string,
) {
  return {
    ...block(
      type,
      category,
      '%1 %2 %3',
      [input('LEFT', check), dropdown('OP', options), input('RIGHT', check)],
      output,
    ),
    inputsInline: true,
  };
}

function define(piece: (typeof palette)[number]) {
  const { type, category, label, output } = piece;
  if (hasOwnKey(percentages, type)) {
    const args = [percent(percentages[type])];
    return type === 'choose'
      ? block(type, category, operations.choose + ' %1 Zufall', args)
      : block(type, category, label + ' %1', args, output);
  }
  switch (type) {
    case 'move':
      return block(type, category, 'Gehe nach %1', [dropdown('DIRECTION', directions)]);
    case 'save':
      return block(type, category, label + ' %1', [input('VALUE', 'Number')]);
    case 'read':
      return block(type, category, 'Berechne %1', [input('VALUE')]);
    case 'chance':
      return block(type, category, 'Zufall mit %1', [percent(20)], output);
    case 'sense':
      return block(
        type,
        category,
        '%1',
        [
          dropdown(
            'KEY',
            Object.fromEntries(
              palette.filter((p) => p.type === type).map((p) => [p.value, p.label]),
            ),
          ),
        ],
        output,
      );
    default:
      return block(type, category, label, [], output);
  }
}

Blockly.common.defineBlocks(standardBlocks);
Blockly.common.defineBlocksWithJsonArray([
  {
    ...block('adjust', 'learning', 'Q-Wert anpassen auf %1', [input('VALUE', 'Number')]),
    nextStatement: undefined,
  },
  ...['MIN', 'MAX'].map((name) =>
    block('bound_' + name, 'math', '%1', [{ type: 'robot_inline', name }], 'Bound'),
  ),
  block('points', 'sensing', 'Erhaltene Punkte', [], 'Number'),
  block('next', 'learning', 'Bester Q-Wert am neuen Feld', [], 'Number'),

  binary(
    'combine',
    'math',
    { plus: arithmetic.plus, multiply: arithmetic.multiply },
    'Number',
    'Number',
  ),
  { type: startType, message0: 'Wenn du startest', nextStatement: statement, colour: '#354569' },
  ...palette
    .filter((piece, index) => palette.findIndex((p) => p.type === piece.type) === index)
    .filter((piece) => !hasOwnKey(standardBlocks, 'robot_' + piece.type))
    .map(define),
]);
