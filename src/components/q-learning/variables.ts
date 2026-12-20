import * as Blockly from 'blockly/core';
import type { Piece } from './catalog';
import { validName } from '@/lib/q-learning-expression';

export function variableName(block: Blockly.Block) {
  return block.getField('VAR')?.getText().trim() ?? '';
}

export function renameVariable(block: Blockly.Block, value: string) {
  const field = block.getField('VAR');
  const model = field instanceof Blockly.FieldVariable ? field.getVariable() : null;
  const name = value.trim();
  if (!model || !name || block.isDisposed()) {
    return;
  }
  const variables = block.workspace.getVariableMap();
  const existing = variables.getVariable(name);
  if (existing && existing.getId() !== model.getId()) {
    field?.setValue(existing.getId());
  } else {
    variables.renameVariable(model, name);
  }
}

export function variablePieces(workspace: Blockly.Workspace, pieces: Piece[]) {
  const setters = workspace.getBlocksByType('robot_set', true);
  const names = new Set(setters.map((block) => variableName(block)).filter(validName));
  let index = setters.length + 1;
  let next = index === 1 ? 'Variable' : 'Variable ' + index;
  while (names.has(next)) {
    next = 'Variable ' + ++index;
  }
  return pieces.flatMap((piece) => {
    if (piece.type === 'set') {
      return [{ ...piece, field: 'VAR', value: next }];
    }
    if (piece.type === 'variable' && names.size) {
      return Array.from(names, (value) => ({ ...piece, field: 'VAR', value }));
    }
    return [piece];
  });
}
