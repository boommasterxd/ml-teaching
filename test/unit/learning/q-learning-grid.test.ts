import { expect, it } from 'vitest';
import { initialRound, move, type Direction } from '@/lib/q-learning-grid';

function walk(...directions: Direction[]) {
  return directions.reduce(move, initialRound);
}

it('counts blocked attempts once and charges for returning to the start', () => {
  expect(initialRound).toMatchObject({ row: 1, column: 1, steps: 0, points: 0 });
  const wall = move(initialRound, 'right');
  expect(wall).toEqual({
    ...initialRound,
    direction: 'right',
    reward: -2,
    outcome: 'wall',
    steps: 1,
    points: -2,
  });
  const left = move(wall, 'left');
  expect(left).toEqual({
    direction: 'left',
    reward: -1,
    row: 1,
    column: 0,
    outcome: 'free',
    steps: 2,
    points: -3,
  });
  const edge = move(left, 'left');
  expect(edge).toEqual({ ...left, reward: -2, outcome: 'edge', steps: 3, points: -5 });
  expect(move(edge, 'right')).toEqual({
    ...initialRound,
    direction: 'right',
    reward: -1,
    outcome: 'free',
    steps: 4,
    points: -6,
  });
});

it('ends the upper route at the goal and ignores further attempts', () => {
  const goal = walk('up', 'right', 'right', 'right', 'down');
  expect(goal).toEqual({
    direction: 'down',
    reward: 10,
    row: 1,
    column: 4,
    steps: 5,
    points: 6,
    outcome: 'goal',
  });
  expect(move(goal, 'left')).toEqual(goal);
});

it('scores the longer route below the wall', () => {
  const goal = walk('down', 'down', 'down', 'right', 'right', 'right', 'up', 'up', 'up');
  expect(goal).toMatchObject({ steps: 9, points: 2, outcome: 'goal' });
});
