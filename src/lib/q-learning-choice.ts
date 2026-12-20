import { type Direction, initialRound } from './q-learning-grid';
import { type Expression, evaluate } from './q-learning-expression';
import type { Command } from './q-learning-command';

type Step = Command & { body?: Step[]; otherwise?: Step[] };

function deterministic(expression: Expression): boolean {
  if (expression.kind === 'binary') {
    return deterministic(expression.left) && deterministic(expression.right);
  }
  return expression.kind === 'number' || expression.kind === 'variable';
}

// Evaluate all four draws without sampling. No board state or second draw may decide a branch.
function trace(steps: Step[], variables: Record<string, number>, moves: Direction[]): boolean {
  for (const step of steps) {
    if (step.type === 'move') {
      moves.push(step.direction);
      continue;
    }
    if (step.type !== 'if' || !deterministic(step.expression)) {
      return false;
    }
    const condition = evaluate(step.expression, { round: initialRound, learning: { variables } });
    const branch = condition ? step.body : step.otherwise;
    if (typeof condition !== 'boolean' || !trace(branch ?? [], variables, moves)) {
      return false;
    }
  }
  return true;
}

export function choiceIssue(steps: Step[]) {
  const [draw, ...branches] = steps;
  if (draw?.type !== 'set' || draw.expression.kind !== 'roll') {
    return 'Setze eine Variable auf „Zufallszahl zwischen … und …“.';
  }
  const { min, max } = draw.expression;
  if (max - min !== 3) {
    return 'Für vier Richtungen brauchst du vier mögliche Zahlen, zum Beispiel 0 bis 3.';
  }
  const directions = new Set<Direction>();
  for (let value = min; value <= max; value++) {
    const moves: Direction[] = [];
    if (!trace(branches, { [draw.name]: value }, moves)) {
      return 'Vergleiche immer dieselbe Variable und setze die Bewegung in den passenden Zweig.';
    }
    if (moves.length !== 1) {
      return (
        'Bei der Zahl ' +
        value +
        ' macht der Roboter ' +
        moves.length +
        ' Schritte. Es soll genau einer sein.'
      );
    }
    if (directions.has(moves[0])) {
      return (
        'Bei der Zahl ' +
        value +
        ' wiederholt sich eine Richtung. Verwende jede Richtung genau einmal.'
      );
    }
    directions.add(moves[0]);
  }
  return undefined;
}
