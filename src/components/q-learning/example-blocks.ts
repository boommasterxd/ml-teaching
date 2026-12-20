import * as Blockly from 'blockly/core';
import { decimalValue, firstSlot, readValue } from './compile';
import type { Expression } from '@/lib/q-learning-expression';
import { exampleMove } from '@/lib/q-learning-example';

const points = { type: 'robot_points' };
const adjust = { type: 'robot_adjust' };
export const preparedMove = {
  type: 'robot_move',
  id: exampleMove.blockId,
  fields: { DIRECTION: exampleMove.direction },
  movable: false,
  deletable: false,
  editable: false,
  next: { block: { ...adjust, inputs: { VALUE: { block: points } } } },
};

export function insertHint(move: Blockly.Block) {
  const { workspace } = move;
  for (const block of workspace.getTopBlocks(false)) {
    if (block !== move.getRootBlock()) {
      block.dispose(false);
    }
  }
  move.getNextBlock()?.dispose(false);
  const product = {
    type: 'robot_combine',
    fields: { OP: 'multiply' },
    inputs: { LEFT: { block: { type: 'robot_decimal' } } },
  };
  const sum = {
    type: 'robot_combine',
    fields: { OP: 'plus' },
    inputs: { LEFT: { block: points }, RIGHT: { block: product } },
  };
  const writer = Blockly.serialization.blocks.append(
    { ...adjust, inputs: { VALUE: { block: sum } } },
    workspace,
    { recordUndo: true },
  );
  move.nextConnection!.connect(writer.previousConnection!);
  return writer.id;
}

export type Draft = {
  expression?: Expression;
  issue?: string;
  problem?: string;
  writer?: string;
  description?: string;
};

export function inspectExample(move: Blockly.Block): Draft {
  const writer = move.getNextBlock();
  if (!writer) {
    return { problem: move.id, issue: 'Füge „Q-Wert anpassen“ nach dem Zug ein.' };
  }
  const draft = { writer: writer.id, description: writer.toString() };
  for (const block of writer.getDescendants(true)) {
    if (block.type === 'robot_decimal') {
      try {
        decimalValue(String(block.getFieldValue('NUM')));
      } catch (error) {
        return {
          ...draft,
          problem: block.id,
          issue: error instanceof Error ? error.message : 'Prüfe die Zahl.',
        };
      }
    }
  }
  const open = firstSlot(writer);
  if (open) {
    return {
      ...draft,
      problem: open.getSourceBlock().id,
      issue: move.workspace.remainingCapacity()
        ? 'Setze einen Wert in die markierte Lücke ein.'
        : 'Das Blocklimit ist erreicht. Entferne einen Block.',
    };
  }
  try {
    return { ...draft, expression: readValue(writer, 'VALUE') };
  } catch {
    return { ...draft, problem: writer.id, issue: 'Prüfe die Blöcke im Zielwert.' };
  }
}

export function wrapTarget(writer: Blockly.Block, state: Blockly.serialization.blocks.State) {
  const { workspace } = writer;
  const value = writer.getInput('VALUE')?.connection;
  const left = value?.targetConnection;
  if (!value || !left || workspace.remainingCapacity() < 2) {
    return undefined;
  }
  const operation = Blockly.serialization.blocks.append(state, workspace, { recordUndo: true });
  value.disconnect();
  value.connect(operation.outputConnection!);
  operation.getInput('LEFT')!.connection!.connect(left);
  return operation.id;
}

// Keep the full reference calculation in view without overriding manual zoom on edits.
export function arrangeExample(workspace: Blockly.WorkspaceSvg, width: number) {
  if (!width) {
    return;
  }
  Blockly.Events.disable();
  try {
    for (const block of workspace.getAllBlocks(false)) {
      if (block.type === 'robot_combine') {
        block.setInputsInline(width >= 550);
      }
    }
  } finally {
    Blockly.Events.enable();
  }
}

export function previewTraining(
  source: Blockly.WorkspaceSvg,
  host: HTMLElement,
  create: (host: HTMLElement, example: boolean, close: () => void) => Blockly.WorkspaceSvg,
  observe: (host: HTMLElement, workspace: Blockly.WorkspaceSvg, example: boolean) => ResizeObserver,
) {
  const writer = source.getBlockById(preparedMove.id)!.getNextBlock()!;
  const target = Blockly.serialization.blocks.save(writer, { saveIds: false })!;
  const preview = create(host, true, () => undefined);
  preview.getFlyout()?.hide();
  const act = { type: 'robot_act', next: { block: target } };
  const choice = { type: 'robot_choose', next: { block: act } };
  Blockly.serialization.blocks.append(
    { type: 'robot_start', x: 18, y: 18, next: { block: choice } },
    preview,
  );
  preview.setIsReadOnly(true);
  preview.scroll(0, 0);
  const resize = observe(host, preview, true);
  return () => {
    resize.disconnect();
    preview.dispose();
  };
}

export function learningProgram() {
  const steps = ['choose', 'act', 'best', 'discount', 'reward', 'subtract', 'rate', 'add', 'save'];
  const body = steps.reduceRight<Blockly.serialization.blocks.State | undefined>(
    (next, operation) => ({
      type: 'robot_' + operation,
      ...(next && { next: { block: next } }),
    }),
    undefined,
  )!;
  return {
    type: 'robot_until',
    inputs: {
      BOOL: { block: { type: 'robot_goal' } },
      DO: { block: body },
    },
  };
}
