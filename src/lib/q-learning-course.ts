import {
  type Machine,
  type Step,
  executeStep,
  percentages,
  validCommand,
} from './q-learning-command';

import { choiceIssue } from './q-learning-choice';

const updates = ['best', 'discount', 'reward'] as const;
const blend = ['subtract', 'rate', 'add'] as const;
const body = ['act', ...updates, ...blend, 'save'] as const;
export const recipes = [
  ['random', 'act'],
  ['random', 'act'],
  ['random', 'act', 'take', 'save'],
  ['random', 'act', ...updates, 'save'],
  ['random', ...body],
  ['greedy', ...body],
  ['choose', ...body],
  ['choose', ...body],
] as const;
type CourseBlock = (typeof recipes)[number][number];
export const courseRounds = 100;

function isGoalLoop(step: Step | undefined) {
  return step?.type === 'until' && step.expression.kind === 'goal';
}

export function courseBody(
  mission: number,
  commands: readonly Step[],
): readonly Step[] | undefined {
  if (mission === 0) {
    return commands;
  }
  if (mission === 7) {
    return commands.length === 2 && commands[0]?.type === 'rounds' && isGoalLoop(commands[1])
      ? commands[1].body
      : undefined;
  }
  return commands.length === 1 && isGoalLoop(commands[0]) ? commands[0].body : undefined;
}

export function choiceLength(commands: readonly Step[]) {
  let index = 1;
  while (commands[index]?.type === 'if') {
    index++;
  }
  return index;
}

export function accepts(mission: number, commands: readonly Step[]) {
  const steps = courseBody(mission, commands);
  if (!steps) {
    return false;
  }
  if (mission < 5 && steps[0]?.type === 'set') {
    const length = choiceLength(steps);
    if (choiceIssue(steps.slice(0, length))) {
      return false;
    }
    return matchesRecipe(mission, steps.slice(length), recipes[mission].slice(2));
  }
  return matchesRecipe(mission, steps, recipes[mission]);
}

function matchesRecipe(
  mission: number,
  commands: readonly Step[],
  pattern: readonly CourseBlock[],
) {
  return (
    commands.length === pattern.length &&
    commands.every((command, index) => {
      if (!validCommand(command) || pattern[index] !== command.type) {
        return false;
      }
      if ('percent' in command && command.percent !== undefined) {
        if (mission === 3 && command.type === 'discount') {
          return command.percent === percentages.discount;
        }
        if (mission === 4 && command.type === 'rate') {
          return command.percent === percentages.rate;
        }
        if (mission === 6 && command.type === 'choose') {
          return command.percent === percentages.choose;
        }
        return command.percent > 0 && (command.type === 'discount' || command.percent < 100);
      }
      return true;
    })
  );
}

export function courseMove(machine: Machine, commands: Step[], runId: number) {
  const steps = courseBody(7, commands);
  if (!steps) {
    return null;
  }
  let state = machine;
  for (const command of steps) {
    const next = executeStep({ ...state, ...command, runId, autoLearn: false });
    if (!next) {
      return null;
    }
    state = { round: next.round, learning: next.learning };
  }
  return state;
}
