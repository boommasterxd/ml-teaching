import { firstPolicyCourse, recipes } from '@/lib/q-learning-course';
import type { serialization } from 'blockly/core';

type BlockState = serialization.blocks.State;
type Draft = { steps: BlockState[]; valid: boolean; solution?: BlockState[] };
export type Drafts = Map<number, Draft>;
export type Seed = boolean | { mission: number; steps: BlockState[] };

function chain(steps: BlockState[]) {
  return steps.reduceRight<BlockState | undefined>(
    (next, step) => ({
      ...step,
      ...(next && { next: { block: next } }),
    }),
    undefined,
  );
}

function unchain(block: BlockState | undefined) {
  const steps: BlockState[] = [];
  let current = block;
  while (current) {
    const { next, ...step } = current;
    steps.push(step);
    current = next?.block;
  }
  return steps;
}

function math(OP: string, left: BlockState, right: BlockState): BlockState {
  return {
    type: 'robot_math',
    fields: { OP },
    inputs: { A: { block: left }, B: { block: right } },
  };
}

function updateValue(mission: number): BlockState {
  const reward = { type: 'robot_sense', fields: { KEY: 'reward' } };
  if (mission === 2) {
    return reward;
  }
  const future = { type: 'robot_future' };
  const weighted = mission === 3 ? future : math('MULTIPLY', { type: 'robot_discount' }, future);
  const target = math('ADD', reward, weighted);
  if (mission <= 4) {
    return target;
  }
  const old = { type: 'robot_old' };
  const change = math('MULTIPLY', { type: 'robot_rate' }, math('MINUS', target, old));
  return math('ADD', old, change);
}

function standardBody(mission: number): BlockState[] {
  return recipes[mission].map((type) =>
    type === 'save'
      ? { type: 'robot_save', inputs: { VALUE: { block: updateValue(mission) } } }
      : { type: 'robot_' + type },
  );
}

export function learningProgram() {
  return goalLoop(standardBody(firstPolicyCourse + 1));
}

function goalLoop(body: BlockState[]): BlockState {
  return {
    type: 'robot_until',
    inputs: {
      BOOL: { block: { type: 'robot_goal' } },
      DO: { block: chain(body) },
    },
  };
}

function priorBody(mission: number, drafts: Drafts) {
  const previous = drafts.get(mission - 1);
  const steps = previous?.solution ?? (previous?.valid ? previous.steps : undefined);
  if (!steps) {
    return standardBody(mission - 1);
  }
  if (mission === 1) {
    return steps;
  }
  const loop = steps.find((step) => step.type === 'robot_until');
  return unchain(loop?.inputs?.DO?.block);
}

export function courseSeed(mission: number, drafts: Drafts) {
  const draft = drafts.get(mission);
  if (draft || !mission) {
    return { mission, steps: draft?.steps ?? [] };
  }
  const prior = priorBody(mission, drafts);
  const expanded = prior[0]?.type === 'robot_set';
  const body = prior.filter(({ type }) => {
    if (mission < firstPolicyCourse && expanded && (type === 'robot_set' || type === 'robot_if')) {
      return true;
    }
    return recipes[mission].some((key) => 'robot_' + key === type);
  });
  // Mission 8 replaces the branching choice with a policy and a single shared move.
  if (mission === firstPolicyCourse && expanded) {
    body.unshift({ type: 'robot_act' });
  }
  const steps = mission === 1 ? body : [goalLoop(body)];
  return { mission, steps };
}
