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
