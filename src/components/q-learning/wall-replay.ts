import { type Round, move, wallStart } from '@/lib/q-learning-grid';
import { type Step, maxCommands, maxMoves } from '@/lib/q-learning-command';
import { Program } from './program';
import { customStart } from '@/lib/q-learning-layout';

// Each corridor is walkable in both directions. Try the familiar return trip first.
const alternatives = [
  wallStart(true),
  customStart(['S....', '####.', '.....', '.####', '....G']),
  customStart(['G....', '####.', '.....', '.####', '....S']),
  customStart(['....S', '.####', '.....', '####.', 'G....']),
  customStart(['....G', '.####', '.....', '####.', 'S....']),
];

function reachesTreasure(commands: Step[], start: Round) {
  const program = new Program(commands);
  let round = start;
  for (let count = 0; count < maxCommands; count++) {
    const command = program.current;
    if (command.type === 'move') {
      round = move(round, command.direction);
    } else if (command.type !== 'times') {
      // Conditions and random choices must be evaluated by the real worker.
      return false;
    }
    if (round.outcome === 'goal') {
      return true;
    }
    if (round.steps >= maxMoves || program.advance({ round, learning: { table: {} } })) {
      return false;
    }
  }
  return false;
}

export function replayStart(commands: Step[]) {
  return alternatives.find((start) => !reachesTreasure(commands, start)) ?? alternatives[0];
}
