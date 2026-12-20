import { recipes } from '@/lib/q-learning-course';
import type { serialization } from 'blockly/core';

type BlockState = serialization.blocks.State;
type Draft = { steps: BlockState[]; valid: boolean };
export type Drafts = Map<number, Draft>;
export type Seed = boolean | { mission: number; steps: BlockState[] };

export function courseSeed(mission: number, drafts: Drafts) {
  const draft = drafts.get(mission);
  if (draft || !mission) {
    return { mission, steps: draft?.steps ?? [] };
  }
  const previous = drafts.get(mission - 1);
  const prior = previous?.valid
    ? previous.steps
    : recipes[mission - 1].map((type) => ({ type: 'robot_' + type }));
  const expanded = prior[0]?.type === 'robot_set';
  const steps = prior.filter(({ type }) => {
    if (mission < 5 && expanded && (type === 'robot_set' || type === 'robot_if')) {
      return true;
    }
    return recipes[mission].some((key) => 'robot_' + key === type);
  });
  // In the sixth mission the new policy chooses a direction for a single shared move.
  if (mission === 5 && expanded) {
    steps.unshift({ type: 'robot_act' });
  }
  return { mission, steps };
}
