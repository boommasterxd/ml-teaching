import {
  type Command,
  type Machine,
  executeStep,
  percentages,
  validCommand,
} from './q-learning-command';

import { choiceIssue } from './q-learning-choice';

const updates = ['best', 'discount', 'reward'] as const;
const blend = ['subtract', 'rate', 'add'] as const;
const loop = ['save', 'repeat'] as const;
const body = ['act', ...updates, ...blend, ...loop] as const;
export const recipes = [
  ['random', 'act'],
  ['random', 'act', 'repeat'],
  ['random', 'act', 'take', ...loop],
  ['random', 'act', ...updates, ...loop],
  ['random', ...body],
  ['greedy', ...body],
  ['choose', ...body],
  ['rounds', 'choose', ...body],
] as const;
export type CourseBlock = (typeof recipes)[number][number];
export const courseRounds = 100;

export function choiceLength(commands: readonly Command[]) {
  let index = 1;
  while (commands[index]?.type === 'if') {
    index++;
  }
  return index;
}

export function accepts(mission: number, commands: readonly Command[]) {
  if (mission < 5 && commands[0]?.type === 'set') {
    const length = choiceLength(commands);
    if (choiceIssue(commands.slice(0, length))) {
      return false;
    }
    return matchesRecipe(mission, commands.slice(length), recipes[mission].slice(2));
  }
  return matchesRecipe(mission, commands, recipes[mission]);
}

function matchesRecipe(
  mission: number,
  commands: readonly Command[],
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

export function courseMove(machine: Machine, commands: Command[], runId: number) {
  let state = machine;
  for (const command of commands.slice(1, -1)) {
    const next = executeStep({ ...state, ...command, runId, autoLearn: false });
    if (!next) {
      return null;
    }
    state = { round: next.round, learning: next.learning };
  }
  return state;
}
