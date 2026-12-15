import * as Blockly from 'blockly/core';
import {
  type Expression,
  arithmetic,
  comparisons,
  logical,
  sources,
  validName,
} from '@/lib/q-learning-expression';
import { isDirection, maxBlocks, operations, validCommand } from '@/lib/q-learning-command';
import type { Block } from 'blockly/core';
import type { Instruction } from './program';
import { hasOwnKey } from '@/lib/has-own-key';

function readOperator(item: Block, type: 'logic' | 'compare' | 'math') {
  const op = field(item, 'OP');
  if (
    (type === 'logic' && hasOwnKey(logical, op)) ||
    (type === 'compare' && hasOwnKey(comparisons, op)) ||
    (type === 'math' && hasOwnKey(arithmetic, op))
  ) {
    return op;
  }
  throw Error('Wähle eine Rechenart.');
}

function field(block: Block, name: string): string {
  const value: unknown = block.getFieldValue(name);
  if (typeof value !== 'string' && typeof value !== 'number') {
    throw Error('Prüfe den Wert im Block.');
  }
  return String(value);
}

function variable(block: Block) {
  const name = field(block, 'NAME').trim();
  if (!validName(name)) {
    throw Error('Beginne den Namen mit einem Buchstaben und nutze höchstens 20 Zeichen.');
  }
  return name;
}

export function decimalValue(text: string) {
  const raw = text.trim().replace(',', '.');
  if (!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(raw) || Math.abs(Number(raw)) > 10000) {
    throw Error('Gib eine Zahl zwischen −10.000 und 10.000 ein.');
  }
  return Number(raw);
}

export function readValue(block: Block, name: string): Expression {
  const item = block.getInputTargetBlock(name);
  if (!item) {
    throw Error('Füge einen passenden Wert in die freie Stelle ein.');
  }
  if (!item.isEnabled()) {
    throw Error('Aktiviere den eingesetzten Wert.');
  }
  const type = item.type.slice(6);
  switch (type) {
    case 'decimal':
      return { kind: 'number', value: decimalValue(field(item, 'NUM')) };
    case 'points':
    case 'next':
      return { kind: 'source', key: type === 'points' ? 'reward' : 'future' };
    case 'number':
      return { kind: 'number', value: Number(field(item, 'NUM')) };
    case 'goal':
      return { kind: 'goal' };
    case 'chance':
      return { kind: 'chance', percent: Number(field(item, 'PERCENT')) };
    case 'variable':
      return { kind: 'variable', name: variable(item) };
    case 'combine':
    case 'logic':
    case 'compare':
    case 'math':
      return {
        kind: 'binary',
        op: readOperator(item, type === 'combine' ? 'math' : type),
        left: readValue(item, 'LEFT'),
        right: readValue(item, 'RIGHT'),
      };
    default: {
      const source = type === 'dice' ? 'random' : type;
      const key = type === 'sense' ? field(item, 'KEY') : source;
      if (!hasOwnKey(sources, key)) {
        throw Error('Prüfe den eingesetzten Wert.');
      }
      return { kind: 'source', key };
    }
  }
}

function instruction(block: Block): Instruction {
  const blockId = block.id;
  const type = block.type.slice(6);
  switch (type) {
    case 'move': {
      const direction = field(block, 'DIRECTION');
      if (!isDirection(direction)) {
        throw Error('Wähle eine Richtung.');
      }
      return { type, direction, blockId };
    }
    case 'times':
      return {
        type,
        blockId,
        count: Number(field(block, 'NUM')),
        body: sequence(block.getInputTargetBlock('DO')),
      };
    case 'if':
    case 'until':
      return {
        type,
        blockId,
        expression: readValue(block, 'TEST'),
        body: sequence(block.getInputTargetBlock('DO')),
        otherwise: sequence(block.getInputTargetBlock('ELSE')),
      };
    case 'set':
      return { type, blockId, name: variable(block), expression: readValue(block, 'VALUE') };
    case 'read':
      return { type, blockId, expression: readValue(block, 'VALUE') };
    case 'random':
    case 'greedy':
      return { type, blockId };
    default:
      if (!hasOwnKey(operations, type)) {
        throw Error('Prüfe die verbundenen Blöcke.');
      }
      return {
        type,
        blockId,
        percent: block.getField('PERCENT') ? Number(field(block, 'PERCENT')) : undefined,
      };
  }
}

function sequence(block: Block | null) {
  const commands: Instruction[] = [];
  while (block) {
    const command = instruction(block);
    if (!block.isEnabled() || !validCommand(command)) {
      throw Error('Prüfe die verbundenen Blöcke.');
    }
    commands.push(command);
    block = block.getNextBlock();
  }
  return commands;
}

export function compile(start: Block) {
  if (start.getDescendants(false).length > maxBlocks + 1) {
    return { commands: null, issue: 'Zu viele Blöcke.' };
  }
  try {
    return { commands: sequence(start.getNextBlock()), issue: undefined };
  } catch (error) {
    return { commands: null, issue: error instanceof Error ? error.message : 'Prüfe die Blöcke.' };
  }
}

export function firstSlot(block: Blockly.Block): Blockly.Connection | null {
  for (const { connection, type } of block.inputList) {
    if (!connection || type !== Blockly.inputs.inputTypes.VALUE) {
      continue;
    }
    const value = connection.targetBlock();
    if (!value) {
      return connection;
    }
    const nested = firstSlot(value);
    if (nested) {
      return nested;
    }
  }
  return null;
}
