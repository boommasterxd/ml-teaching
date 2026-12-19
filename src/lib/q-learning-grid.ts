export const grid = ['.....', '.S#.G', '..#..', '..#..', '.....'] as const;

// The return trip swaps the endpoints and keeps every walkable cell.
export const returnGrid = grid.map((line) =>
  line.replace(/[SG]/g, (tile) => (tile === 'S' ? 'G' : 'S')),
);

export const comparisonGrid = [
  '......#',
  '....#.#',
  '....#.#',
  '....#.#',
  '....#.#',
  '....#.L',
  'S...#H#',
] as const;
export const goalPoints = { L: 20, H: 40 } as const;

const offsets = {
  up: [-1, 0],
  right: [0, 1],
  down: [1, 0],
  left: [0, -1],
} as const;

export type Direction = keyof typeof offsets;

export const rewards = { free: -1, blocked: -2, goal: 10 } as const;

export type Round = {
  layout?: readonly string[];
  comparison?: true;
  returning?: true;
  direction: Direction | null;
  reward: number;
  row: number;
  column: number;
  steps: number;
  points: number;
  outcome: 'start' | 'free' | 'wall' | 'edge' | 'goal';
};

export function startRound(layout: readonly string[]): Round {
  const startRow = layout.findIndex((line) => line.includes('S'));

  return {
    direction: null,
    reward: 0,
    row: startRow,
    column: layout[startRow].indexOf('S'),
    steps: 0,
    points: 0,
    outcome: 'start',
  };
}
function tileIndex(layout: readonly string[], target: string) {
  const row = layout.findIndex((line) => line.includes(target));
  return row * layout[0].length + layout[row].indexOf(target);
}
export const initialRound = startRound(grid);
const returnStart: Round = { ...startRound(returnGrid), returning: true };

export function wallStart(returning = false) {
  return returning ? returnStart : initialRound;
}

export const comparisonStart: Round = { ...startRound(comparisonGrid), comparison: true };
export const comparisonGoals = {
  L: tileIndex(comparisonGrid, 'L'),
  H: tileIndex(comparisonGrid, 'H'),
} as const;

export function comparisonPosition(index: number) {
  const columns = comparisonGrid[0].length;
  return { row: Math.floor(index / columns), column: index % columns };
}

export function comparisonReward(tile: string | undefined) {
  return tile === 'L' || tile === 'H' ? goalPoints[tile] : undefined;
}

function destination(cell: string | undefined) {
  if (cell === undefined) {
    return 'edge';
  }
  if (cell === '#') {
    return 'wall';
  }
  return cell === 'G' || comparisonReward(cell) !== undefined ? 'goal' : 'free';
}

export function wallIndex(round: Round) {
  if (round.outcome !== 'wall' || !round.direction) {
    return undefined;
  }
  const [dy, dx] = offsets[round.direction];
  return (
    (round.row + dy) * (round.comparison ? comparisonGrid : grid)[0].length + round.column + dx
  );
}

export function move(round: Round, direction: Direction): Round {
  if (round.outcome === 'goal') {
    return round;
  }

  const [dy, dx] = offsets[direction];
  const row = round.row + dy;
  const column = round.column + dx;
  const route = round.returning ? returnGrid : grid;
  const layout = round.comparison ? comparisonGrid : (round.layout ?? route);
  const tile = layout[row]?.[column];
  const outcome = destination(tile);
  const blocked = outcome === 'edge' || outcome === 'wall';

  const reward = blocked ? rewards.blocked : (comparisonReward(tile) ?? rewards[outcome]);
  return {
    ...round,
    direction,
    reward,
    row: blocked ? round.row : row,
    column: blocked ? round.column : column,
    steps: round.steps + 1,
    points: round.points + reward,
    outcome,
  };
}
