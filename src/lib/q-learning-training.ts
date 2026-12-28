import {
  type Machine,
  type Step,
  cellIndex,
  executeStep,
  maxMoves,
  percentages,
} from './q-learning-command';
import { type Strategy, trainingDirection } from './q-learning-strategy';
import { accepts, courseBody, courseMove, courseRounds, trainingCourse } from './q-learning-course';
import { comparisonStart, initialRound } from './q-learning-grid';
import type { Expression } from './q-learning-expression';
import { customStart } from './q-learning-layout';
import { writeExample } from './q-learning-example';

export const maxRounds = 200;
export const movesPerRound = 50;
const commandsPerMove = 3;
function commandBudget(expression: Batch['expression']) {
  if (expression && typeof expression === 'object' && 'program' in expression) {
    // The worker handles the outer training loop and the end-of-move check.
    const perMove = courseBody(trainingCourse, expression.program)?.length ?? 0;
    return { perMove, limit: courseRounds * maxMoves * perMove };
  }
  return { perMove: commandsPerMove, limit: maxRounds * movesPerRound * commandsPerMove };
}

export type Training = Machine & {
  completed: number;
  goals: number;
  commands: number;
  lastRound?: 'goal' | 'limit';
  visits?: Record<number, number>;
};
export const maxBatchMoves = 97;
export type Batch = Training & {
  type: 'train';
  expression: Expression | Strategy | { program: Step[] };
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

function learnMove(state: Training, request: TrainingRequest) {
  const { runId, expression } = request;
  if (!expression || typeof expression !== 'object') {
    return null;
  }
  if ('program' in expression) {
    return courseMove(state, expression.program, runId);
  }
  if ('exploration' in expression) {
    const direction = trainingDirection(state, expression, state.commands / commandsPerMove);
    return executeStep({
      ...state,
      runId,
      type: 'move',
      direction,
      blockId: 'act',
      autoLearn: true,
    });
  }
  const choice = executeStep({
    ...state,
    runId,
    type: 'choose',
    percent: percentages.choose,
    blockId: 'choose',
  });
  const moved = choice && executeStep({ ...choice, type: 'act', blockId: 'act' });
  return moved && writeExample(moved, expression);
}

function copyVisits(visits: Training['visits']) {
  const copy: Record<number, number> = {};
  if (!visits || typeof visits !== 'object') {
    return copy;
  }
  for (const [key, value] of Object.entries(visits)) {
    const index = Number(key);
    if (Number.isInteger(index) && index >= 0 && Number.isSafeInteger(value) && value >= 0) {
      copy[index] = value;
    }
  }
  return copy;
}

function recordVisit(
  visits: Record<number, number>,
  previous: Training['round'],
  current: Training['round'],
) {
  if (previous.steps === 0) {
    const start = cellIndex(previous);
    visits[start] = (visits[start] ?? 0) + 1;
  }
  if (current.row !== previous.row || current.column !== previous.column) {
    const next = cellIndex(current);
    visits[next] = (visits[next] ?? 0) + 1;
  }
}

function beginning({ round }: Training) {
  if (round.layout) {
    return customStart(round.layout);
  }
  return round.comparison ? comparisonStart : initialRound;
}

function trainMove(state: Training, request: TrainingRequest): Training | null {
  const updated = learnMove(state, request);
  if (!updated) {
    return null;
  }
  if (state.visits) {
    recordVisit(state.visits, state.round, updated.round);
  }
  const commands = state.commands + commandBudget(request.expression).perMove;
  const goal = updated.round.outcome === 'goal';
  const limit = 'program' in request.expression ? maxMoves : movesPerRound;
  if (!goal && updated.round.steps < limit) {
    return { ...state, round: updated.round, learning: updated.learning, commands };
  }
  return {
    round: beginning(state),
    learning: { table: updated.learning.table },
    commands,
    completed: state.completed + 1,
    goals: state.goals + Number(goal),
    lastRound: goal ? 'goal' : 'limit',
    visits: state.visits,
  };
}

export function validRounds(count: number) {
  return Number.isInteger(count) && count >= 1 && count <= maxRounds;
}

function validBatchSize(moves: number) {
  return Number.isInteger(moves) && moves >= 1 && moves <= maxBatchMoves;
}

function validRequest(request: TrainingRequest) {
  const { runId, round, learning, completed, goals, commands, rounds, batchMoves } = request;
  return (
    [runId, completed, goals, commands, round?.steps].every(Number.isSafeInteger) &&
    completed >= 0 &&
    validRounds(rounds) &&
    completed < rounds &&
    validBatchSize(batchMoves) &&
    goals >= 0 &&
    goals <= completed &&
    round.steps >= 0 &&
    round.steps < movesPerRound &&
    round.outcome !== 'goal' &&
    commands >= 0 &&
    Boolean(learning?.table)
  );
}

function initialVisits(request: TrainingRequest) {
  const { expression, visits } = request;
  return expression && typeof expression === 'object' && 'exploration' in expression
    ? copyVisits(visits)
    : undefined;
}

export function trainBatch(request: TrainingRequest): TrainingResult | null {
  if (!validRequest(request)) {
    return null;
  }
  const { expression } = request;
  if (
    expression &&
    typeof expression === 'object' &&
    'program' in expression &&
    (!Array.isArray(expression.program) ||
      !accepts(trainingCourse, expression.program) ||
      request.rounds !== courseRounds ||
      request.round.steps >= maxMoves)
  ) {
    return null;
  }
  const { runId, round, learning, completed, goals, commands, lastRound, rounds, batchMoves } =
    request;
  const { perMove, limit } = commandBudget(expression);
  if (commands % perMove !== 0) {
    return null;
  }
  let state: Training = {
    round,
    learning,
    completed,
    goals,
    commands,
    lastRound,
    visits: initialVisits(request),
  };
  for (let i = 0; i < batchMoves && state.completed < rounds; i++) {
    if (state.commands + perMove > limit) {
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
