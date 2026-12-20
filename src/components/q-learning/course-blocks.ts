import * as Blockly from 'blockly/core';
import type { Seed } from './course-draft';
import { learningProgram } from './example-blocks';

export function firstBlock(seed: Seed): Blockly.serialization.blocks.State | undefined {
  if (typeof seed === 'boolean') {
    return seed ? learningProgram() : { type: 'robot_move', fields: { DIRECTION: 'up' } };
  }
  return seed.steps.reduceRight<Blockly.serialization.blocks.State | undefined>(
    (next, step) => ({
      ...step,
      ...(next && { next: { block: next } }),
    }),
    undefined,
  );
}

export function saveSteps(start: Blockly.Block) {
  const first = start.getNextBlock();
  const steps: Blockly.serialization.blocks.State[] = [];
  let block = first ? Blockly.serialization.blocks.save(first, { saveIds: false }) : undefined;
  while (block) {
    const { next, ...state } = block;
    steps.push(state);
    block = next?.block;
  }
  return steps;
}

// Insert at the current lesson's gap, preserving the child's order within it.
const anchors = ['', '', 'repeat', 'save', 'save', 'act', 'act', 'choose'];
export function insertCourse(root: Blockly.Block, type: string, mission: number) {
  if (!root.workspace.remainingCapacity()) {
    return undefined;
  }
  let previous = root;
  while (previous.getNextBlock() && previous.getNextBlock()?.type !== 'robot_' + anchors[mission]) {
    previous = previous.getNextBlock()!;
  }
  const block = Blockly.serialization.blocks.append({ type: 'robot_' + type }, root.workspace, {
    recordUndo: true,
  });
  previous.nextConnection!.connect(block.previousConnection!);
  return block.id;
}
