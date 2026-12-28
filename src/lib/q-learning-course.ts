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
  ['random', 'act', 'best', 'reward', 'save'],
  ['random', 'act', ...updates, 'save'],
  ['random', ...body],
  ['greedy', ...body],
  ['choose', ...body],
  ['choose', ...body],
] as const;
type CourseBlock = (typeof recipes)[number][number];
export const courseRounds = 100;
export const trainingCourse = recipes.length - 1;
export const firstPolicyCourse = 6;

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
  if (mission === trainingCourse) {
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

export function coursePattern(mission: number, steps: readonly Step[]) {
  // Multiplying by 100% is equivalent to using the full value directly.
  return mission === 3 && steps.some((step) => step.type === 'discount')
    ? recipes[4]
    : recipes[mission];
}

export function accepts(mission: number, commands: readonly Step[]) {
  const steps = courseBody(mission, commands);
  if (!steps) {
    return false;
  }
  const pattern = coursePattern(mission, steps);
  if (mission < firstPolicyCourse && steps[0]?.type === 'set') {
    const length = choiceLength(steps);
    if (choiceIssue(steps.slice(0, length))) {
      return false;
    }
    return matchesRecipe(mission, steps.slice(length), pattern.slice(2));
  }
  return matchesRecipe(mission, steps, pattern);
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
        if ((mission === 3 || mission === 4) && command.type === 'discount') {
          return command.percent === (mission === 3 ? 100 : percentages.discount);
        }
        if (mission === 5 && command.type === 'rate') {
          return command.percent === percentages.rate;
        }
        if (mission === 7 && command.type === 'choose') {
          return command.percent === percentages.choose;
        }
        return command.percent > 0 && (command.type === 'discount' || command.percent < 100);
      }
      return true;
    })
  );
}

export function courseMove(machine: Machine, commands: Step[], runId: number) {
  const steps = courseBody(trainingCourse, commands);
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
