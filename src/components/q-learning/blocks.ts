import * as Blockly from 'blockly/core';
import { directions, operations, percentages, maxMoves } from '@/lib/q-learning-command';
import { arithmetic, comparisons, logical } from '@/lib/q-learning-expression';
import { categories, palette, type Category } from './catalog';

export const startType = 'robot_start';
const statement = 'robot_move';
const link = { previousStatement: statement, nextStatement: statement };
const nameField = { type: 'field_input', name: 'NAME', text: 'Merker' };
const numberField = (value: number) => ({
  type: 'field_number',
  name: 'NUM',
  value,
  min: -10000,
  max: 10000,
});
const input = (name: string, check?: string) => ({ type: 'input_value', name, check });
const branch = (name: string) => ({ type: 'input_statement', name, check: statement });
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
  const key = type as keyof typeof percentages;
  if (Object.hasOwn(percentages, key)) {
    const suffix = type === 'choose' ? ' Zufall' : '';
    return block(type, category, operations[key] + ' %1' + suffix, [percent(percentages[key])]);
  }
  switch (type) {
    case 'move':
      return block(type, category, 'Gehe nach %1', [dropdown('DIRECTION', directions)]);
    case 'read':
      return block(type, category, 'Berechne %1', [input('VALUE')]);
    case 'if':
      return block(type, category, 'Falls %1 dann %2 sonst %3', [
        input('TEST', 'Boolean'),
        branch('DO'),
        branch('ELSE'),
      ]);
    case 'until':
      return block(type, category, 'Wiederhole bis %1 %2', [
        input('TEST', 'Boolean'),
        branch('DO'),
      ]);
    case 'times':
      return block(type, category, 'Wiederhole %1 mal %2', [
        { ...numberField(3), min: 1, max: maxMoves, precision: 1 },
        branch('DO'),
      ]);
    case 'set':
      return block(type, category, 'Setze %1 auf %2', [nameField, input('VALUE', 'Number')]);
    case 'variable':
      return block(type, category, '%1', [nameField], output);
    case 'chance':
      return block(type, category, 'Zufall mit %1', [percent(20)], output);
    case 'number':
      return block(type, category, '%1', [numberField(1)], output);
    case 'math':
      return binary(type, category, arithmetic, 'Number', 'Number');
    case 'compare':
      return binary(type, category, comparisons, 'Number', 'Boolean');
    case 'logic':
      return binary(type, category, logical, 'Boolean', 'Boolean');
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

Blockly.common.defineBlocksWithJsonArray([
  { type: startType, message0: 'Wenn du startest', nextStatement: statement, colour: '#354569' },
  ...palette
    .filter((piece, index) => palette.findIndex((p) => p.type === piece.type) === index)
    .map(define),
]);
