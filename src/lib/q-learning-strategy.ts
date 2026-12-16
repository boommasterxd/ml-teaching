import { type Machine, cellIndex, directionKeys, valuesAt } from './q-learning-command';
import { move } from './q-learning-grid';

export const explorationRates = [0, 10, 30, 60] as const;
export type Strategy = { exploration: number };

// Mulberry32 indexed by draw number so worker batch boundaries never affect the sequence.
function draw(index: number) {
  let bits = (42 + Math.imul(index + 1, 0x6d2b79f5)) | 0;
  bits = Math.imul(bits ^ (bits >>> 15), bits | 1);
  bits ^= bits + Math.imul(bits ^ (bits >>> 7), bits | 61);
  return ((bits ^ (bits >>> 14)) >>> 0) / 2 ** 32;
}

function bestDirection({ round, learning }: Machine) {
  const values = valuesAt(learning, cellIndex(round));
  // Strict comparison keeps the first maximum in up, right, down, left order.
  return directionKeys.reduce((best, key) => (values[key] > values[best] ? key : best));
}

export function trainingDirection(machine: Machine, strategy: Strategy, turn: number) {
  return draw(turn * 2) < strategy.exploration / 100
    ? directionKeys[Math.floor(draw(turn * 2 + 1) * directionKeys.length)]
    : bestDirection(machine);
}

export function testMove(machine: Machine) {
  return move(machine.round, bestDirection(machine));
}
