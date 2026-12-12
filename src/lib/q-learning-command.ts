import { initialRound, move, type Direction } from './q-learning-grid';

export const directions = {
  up: 'oben',
  right: 'rechts',
  down: 'unten',
  left: 'links',
} satisfies Record<Direction, string>;

export function isDirection(value: unknown): value is Direction {
  return typeof value === 'string' && Object.hasOwn(directions, value);
}

export type MoveCommand = { type: 'move'; direction: Direction; blockId: string };
export type StepRequest = MoveCommand & { runId: number; round: typeof initialRound };
export type StepResult = Pick<StepRequest, 'runId' | 'blockId' | 'round'>;

export function executeStep(request: StepRequest): StepResult | null {
  if (
    request?.type !== 'move' ||
    !isDirection(request.direction) ||
    typeof request.blockId !== 'string' ||
    !request.blockId ||
    !Number.isSafeInteger(request.runId) ||
    !request.round
  )
    return null;

  const { runId, blockId, round, direction } = request;
  return { runId, blockId, round: move(round, direction) };
}
