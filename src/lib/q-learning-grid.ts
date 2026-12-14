export const grid = ['.....', '.S#.G', '..#..', '..#..', '.....'] as const;

const offsets = {
  up: [-1, 0],
  right: [0, 1],
  down: [1, 0],
  left: [0, -1],
} as const;

export type Direction = keyof typeof offsets;

export const rewards = { free: -1, blocked: -2, goal: 10 } as const;

export type Round = {
  direction: Direction | null;
  reward: number;
  row: number;
  column: number;
  steps: number;
  points: number;
  outcome: 'start' | 'free' | 'wall' | 'edge' | 'goal';
};

const startRow = grid.findIndex((line) => line.includes('S'));

export const initialRound: Round = {
  direction: null,
  reward: 0,
  row: startRow,
  column: grid[startRow].indexOf('S'),
  steps: 0,
  points: 0,
  outcome: 'start',
};

function destination(cell: string | undefined) {
  if (cell === undefined) {
    return 'edge';
  }
  if (cell === '#') {
    return 'wall';
  }
  return cell === 'G' ? 'goal' : 'free';
}

export function move(round: Round, direction: Direction): Round {
  if (round.outcome === 'goal') {
    return round;
  }

  const [dy, dx] = offsets[direction];
  const row = round.row + dy;
  const column = round.column + dx;
  const outcome = destination(grid[row]?.[column]);
  const blocked = outcome === 'edge' || outcome === 'wall';

  const reward = blocked ? rewards.blocked : rewards[outcome];
  return {
    direction,
    reward,
    row: blocked ? round.row : row,
    column: blocked ? round.column : column,
    steps: round.steps + 1,
    points: round.points + reward,
    outcome,
  };
}
