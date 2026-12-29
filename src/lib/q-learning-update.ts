import type { Expression } from './q-learning-expression';
import { percentages } from './q-learning-command';

type Match = (node: Expression) => boolean;
const source =
  (key: 'reward' | 'old' | 'future'): Match =>
  (node) =>
    node.kind === 'source' && node.key === key;

function pair(op: 'plus' | 'multiply' | 'minus', a: Match, b: Match): Match {
  return (node) =>
    node.kind === 'binary' &&
    node.op === op &&
    ((a(node.left) && b(node.right)) || (op !== 'minus' && a(node.right) && b(node.left)));
}

const reward = source('reward');
const old = source('old');
const future = source('future');

function factor(percent?: number, allowFull = false): Match {
  return (node) =>
    node.kind === 'number' &&
    (percent === undefined
      ? node.value > 0 && (node.value < 1 || (allowFull && node.value === 1))
      : node.value === percent / 100);
}

const discounts = new Map([
  [3, 100],
  [4, percentages.discount],
]);

export function matchesUpdate(mission: number, expression: Expression) {
  if (mission === 2) {
    return reward(expression);
  }
  const discount = discounts.get(mission);
  const weighted = pair('multiply', factor(discount, true), future);
  const target = pair('plus', reward, (node) => weighted(node) || (mission === 3 && future(node)));
  if (mission <= 4) {
    return target(expression);
  }
  const rate = factor(mission === 5 ? percentages.rate : undefined);
  const change = pair('multiply', rate, pair('minus', target, old));
  return pair('plus', old, change)(expression);
}
