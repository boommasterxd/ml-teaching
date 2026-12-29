import {
  type Command,
  type Machine,
  type Step,
  maxCommands,
  maxMoves,
} from '@/lib/q-learning-command';

export type Instruction = Step;
type Frame = { sequence: Instruction[]; index: number; remaining: number };

export function programIssue(commands: Instruction[]): string | undefined {
  for (const command of commands) {
    if (command.body) {
      if (!command.body.length) {
        return command.type === 'if'
          ? 'Füge einen Block bei „dann“ ein.'
          : 'Füge einen Block in die Schleife ein.';
      }
      const issue = programIssue(command.body) ?? programIssue(command.otherwise ?? []);
      if (issue) {
        return issue;
      }
    }
  }
  return undefined;
}

export function isMove(command: Command) {
  return command.type === 'move' || command.type === 'act';
}

function savesValues(commands: Instruction[]): boolean {
  return commands.some(
    (command) =>
      command.type === 'save' ||
      savesValues(command.body ?? []) ||
      savesValues(command.otherwise ?? []),
  );
}

function frame(sequence: Instruction[], remaining = 1): Frame {
  return { sequence, index: 0, remaining };
}

export class Program {
  confirmed: string | null = null;
  private stack: Frame[];
  readonly commands: Instruction[];
  private count = 0;
  private moves = 0;
  private looping: boolean;
  private readonly autoLearn: boolean;
  private readonly branchingChoice: boolean;

  constructor(commands: Instruction[], guided = false) {
    // Finish testing the other numbers before saving the reward for the last move.
    const [first] = commands;
    const body = first?.type === 'until' ? (first.body ?? []) : commands;
    this.branchingChoice = guided && body[0]?.type === 'set';
    this.autoLearn = !guided && !savesValues(commands);
    this.commands = commands;
    this.stack = [frame(commands)];
    this.looping = commands.some((item) => item.type === 'until' || item.type === 'times');
  }

  private get top() {
    return this.stack.at(-1)!;
  }
  get current() {
    return this.top.sequence[this.top.index];
  }

  get command(): Command & { autoLearn: boolean } {
    const command = { ...this.current };
    delete command.body;
    delete command.otherwise;
    return { ...command, autoLearn: this.autoLearn };
  }

  private next(condition?: boolean) {
    const command = this.current;
    const parent = this.top;
    parent.index++;
    if (command.type === 'until' && !condition) {
      parent.index--;
    }
    const branch =
      (command.type === 'if' && !condition) || (command.type === 'until' && condition)
        ? command.otherwise
        : command.body;
    if (branch?.length) {
      this.stack.push(frame(branch, command.type === 'times' ? command.count : 1));
    }
    while (this.stack.length && !this.current) {
      if (--this.top.remaining > 0) {
        this.top.index = 0;
      } else {
        this.stack.pop();
      }
    }
  }

  advance({ round, learning }: Machine) {
    this.confirmed = this.current.blockId;
    if (isMove(this.current)) {
      this.moves++;
    }
    this.count++;
    this.next(learning.condition);
    const boundary =
      !this.stack.length ||
      isMove(this.current) ||
      (!this.branchingChoice && this.current.type === 'if') ||
      ['choose', 'random', 'greedy', 'until', 'times'].includes(this.current.type);
    if (round.outcome === 'goal' && boundary) {
      return 'goal';
    }
    if (this.moves >= maxMoves && boundary) {
      // A finite program can end exactly at the limit. Resume from the same field.
      if (!this.stack.length) {
        this.stack.push(frame(this.commands));
      }
      this.moves = 0;
      this.count = 0;
      return 'moveLimit';
    }
    if (!this.stack.length) {
      return 'end';
    }
    if (this.count >= maxCommands) {
      return 'commandLimit';
    }
    return undefined;
  }

  get delay() {
    if (!this.looping) {
      return 550;
    }
    return ['until', 'move', 'choose'].includes(this.current.type) ? 450 : 0;
  }
}
