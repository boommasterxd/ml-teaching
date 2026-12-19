import { type Round, grid, startRound } from './q-learning-grid';

export type Tool = 'S' | 'G' | '#' | '.';
export const tools = { '#': 'Mauer', '.': 'Radierer', G: 'Schatz', S: 'Start' };

export function customStart(layout: readonly string[]): Round {
  return { ...startRound(layout), layout };
}

function reachable(cells: string[]) {
  const size = grid.length;
  const seen = new Set([cells.indexOf('S')]);
  for (const index of seen) {
    if (cells[index] === 'G') {
      return true;
    }
    const col = index % size;
    const neighbors = [index - size, index + size];
    if (col > 0) {
      neighbors.push(index - 1);
    }
    if (col < size - 1) {
      neighbors.push(index + 1);
    }
    for (const next of neighbors) {
      if (cells[next] && cells[next] !== '#') {
        seen.add(next);
      }
    }
  }
  return false;
}

export function paint(layout: readonly string[], index: number, tool: Tool) {
  const cells = layout.join('').split('');
  if (cells[index] === tool) {
    return 'Wähle ein anderes Feld.';
  }
  if (cells[index] === 'S' || cells[index] === 'G') {
    return 'Start und Schatz brauchen je ein eigenes Feld. Wähle ein anderes Feld.';
  }
  if (tool === 'S' || tool === 'G') {
    cells[cells.indexOf(tool)] = '.';
  }
  cells[index] = tool;
  if (!reachable(cells)) {
    return 'So ist der Weg zum Schatz versperrt. Wähle ein anderes Feld.';
  }
  const size = grid.length;
  return layout.map((_, row) => cells.slice(row * size, (row + 1) * size).join(''));
}
