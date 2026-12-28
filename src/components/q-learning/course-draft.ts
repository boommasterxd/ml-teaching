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

function priorBody(mission: number, drafts: Drafts) {
  const previous = drafts.get(mission - 1);
  const steps = previous?.solution ?? (previous?.valid ? previous.steps : undefined);
  if (!steps) {
    return recipes[mission - 1].map((type) => ({ type: 'robot_' + type }));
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
  const steps: BlockState[] =
    mission === 1
      ? body
      : [
          {
            type: 'robot_until',
            inputs: {
              BOOL: { block: { type: 'robot_goal' } },
              DO: { block: chain(body) },
            },
          },
        ];
  return { mission, steps };
}
