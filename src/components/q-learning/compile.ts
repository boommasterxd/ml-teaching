import type { Block } from 'blockly/core';
import { isDirection, maxBlocks, validCommand, type Command } from '@/lib/q-learning-command';
import {
  arithmetic,
  comparisons,
  logical,
  sources,
  validName,
  type Expression,
} from '@/lib/q-learning-expression';
import type { Instruction } from './program';

function field(block: Block, name: string): string {
  const value: unknown = block.getFieldValue(name);
  if (typeof value !== 'string' && typeof value !== 'number')
    throw Error('Prüfe den Wert im Block.');
  return String(value);
}

function variable(block: Block) {
  const name = field(block, 'NAME').trim();
  if (!validName(name))
    throw Error('Beginne den Namen mit einem Buchstaben und nutze höchstens 20 Zeichen.');
  return name;
}

function readValue(block: Block, name: string): Expression {
  const item = block.getInputTargetBlock(name);
  if (!item) throw Error('Füge einen passenden Wert in die freie Stelle ein.');
  if (!item.isEnabled()) throw Error('Aktiviere den eingesetzten Wert.');
  const type = item.type.slice(6);
  switch (type) {
    case 'number':
      return { kind: 'number', value: Number(field(item, 'NUM')) };
    case 'goal':
      return { kind: 'goal' };
    case 'chance':
      return { kind: 'chance', percent: Number(field(item, 'PERCENT')) };
    case 'variable':
      return { kind: 'variable', name: variable(item) };
    case 'logic':
    case 'compare':
    case 'math': {
      const op = field(item, 'OP');
      const allowed = type === 'logic' ? logical : type === 'compare' ? comparisons : arithmetic;
      if (!Object.hasOwn(allowed, op)) throw Error('Wähle eine Rechenart.');
      return {
        kind: 'binary',
        op: op as keyof typeof arithmetic | keyof typeof comparisons | keyof typeof logical,
        left: readValue(item, 'LEFT'),
        right: readValue(item, 'RIGHT'),
      };
    }
    default: {
      const key = type === 'sense' ? field(item, 'KEY') : type === 'dice' ? 'random' : type;
      if (!Object.hasOwn(sources, key)) throw Error('Prüfe den eingesetzten Wert.');
      return { kind: 'source', key: key as keyof typeof sources };
    }
  }
}

function instruction(block: Block): Instruction {
  const blockId = block.id;
  const type = block.type.slice(6);
  switch (type) {
    case 'move': {
      const direction = field(block, 'DIRECTION');
      if (!isDirection(direction)) throw Error('Wähle eine Richtung.');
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
    default:
      return {
        type,
        blockId,
        percent: block.getField('PERCENT') ? Number(field(block, 'PERCENT')) : undefined,
      } as Command;
  }
}

function sequence(block: Block | null) {
  const commands: Instruction[] = [];
  while (block) {
    const command = instruction(block);
    if (!block.isEnabled() || !validCommand(command)) throw Error('Prüfe die verbundenen Blöcke.');
    commands.push(command);
    block = block.getNextBlock();
  }
  return commands;
}

export function compile(start: Block) {
  if (start.getDescendants(false).length > maxBlocks + 1)
    return { commands: null, issue: 'Zu viele Blöcke.' };
  try {
    return { commands: sequence(start.getNextBlock()), issue: undefined };
  } catch (error) {
    return { commands: null, issue: error instanceof Error ? error.message : 'Prüfe die Blöcke.' };
  }
}
