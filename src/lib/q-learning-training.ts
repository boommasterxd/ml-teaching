import { type Machine, executeStep } from './q-learning-command';
import type { Expression } from './q-learning-expression';
import { initialRound } from './q-learning-grid';
import { writeExample } from './q-learning-example';

export const maxRounds = 200;
export const movesPerRound = 50;
const commandsPerMove = 3;
const commandLimit = maxRounds * movesPerRound * commandsPerMove;

export type Training = Machine & {
  completed: number;
  goals: number;
  commands: number;
  lastRound?: 'goal' | 'limit';
};
export const maxBatchMoves = 97;
export type Batch = Training & {
  type: 'train';
  expression: Expression;
  rounds: number;
  batchMoves: number;
};
export type TrainingRequest = Batch & { runId: number };
export type TrainingResult = { runId: number; state: Training };

export const emptyTraining: Training = {
  round: initialRound,
  learning: { table: {} },
  completed: 0,
  goals: 0,
  commands: 0,
};

function trainMove(state: Training, request: TrainingRequest): Training | null {
  const { runId, expression } = request;
  const choice = executeStep({ ...state, runId, type: 'random', blockId: 'random' });
  const moved = choice && executeStep({ ...choice, type: 'act', blockId: 'act' });
  const updated = moved && writeExample(moved, expression);
  if (!updated) {
    return null;
  }
  const commands = state.commands + commandsPerMove;
  const goal = updated.round.outcome === 'goal';
  if (!goal && updated.round.steps < movesPerRound) {
    return { ...state, ...updated, commands };
  }
  return {
    round: initialRound,
    learning: { table: updated.learning.table },
    commands,
    completed: state.completed + 1,
    goals: state.goals + Number(goal),
    lastRound: goal ? 'goal' : 'limit',
  };
}

export function validRounds(count: number) {
  return Number.isInteger(count) && count >= 1 && count <= maxRounds;
}

function validBatchSize(moves: number) {
  return Number.isInteger(moves) && moves >= 1 && moves <= maxBatchMoves;
}

export function trainBatch(request: TrainingRequest): TrainingResult | null {
  const { runId, round, learning, completed, goals, commands, lastRound, rounds, batchMoves } =
    request;
  if (
    ![runId, completed, goals, commands, round?.steps].every(Number.isSafeInteger) ||
    completed < 0 ||
    !validRounds(rounds) ||
    completed >= rounds ||
    !validBatchSize(batchMoves) ||
    goals < 0 ||
    goals > completed ||
    round.steps < 0 ||
    round.steps >= movesPerRound ||
    round.outcome === 'goal' ||
    commands < 0 ||
    commands % commandsPerMove !== 0 ||
    !learning?.table
  ) {
    return null;
  }
  let state: Training = { round, learning, completed, goals, commands, lastRound };
  for (let i = 0; i < batchMoves && state.completed < rounds; i++) {
    if (state.commands + commandsPerMove > commandLimit) {
      return null;
    }
    const next = trainMove(state, request);
    if (!next) {
      return null;
    }
    state = next;
  }
  return { runId, state };
}
