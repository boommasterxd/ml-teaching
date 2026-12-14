import {
  type CiPlan,
  type CiRevisions,
  checkoutRevisions,
  ciPlanVersion,
  requiresQuality,
  testGroups,
} from './plan-ci.ts';
import { pathToFileURL } from 'node:url';

const revision = /^[a-f0-9]{40}$/;
const reasons = new Set(['docs', 'no-impact', 'affected', 'full', 'verified-revision']);

export function validatePlan(input: unknown, expected: CiRevisions, allowReuse = false): CiPlan {
  if (!input || typeof input !== 'object') {
    throw new Error('Invalid CI plan.');
  }
  const plan = input as Partial<CiPlan>;
  if (plan.version !== ciPlanVersion || !plan.reason || !reasons.has(plan.reason)) {
    throw new Error('Invalid CI plan.');
  }
  for (const key of ['base', 'head', 'merge'] as const) {
    if (typeof plan[key] !== 'string' || !revision.test(plan[key]) || plan[key] !== expected[key]) {
      throw new Error(`Stale CI ${key} revision.`);
    }
  }
  if (plan.reason === 'verified-revision' && !allowReuse) {
    throw new Error(
      'CI evidence reuse requires the first attempt of a text-only pull request edit.',
    );
  }
  const tests = validateSelection(plan);
  return { ...expected, version: ciPlanVersion, reason: plan.reason, tests };
}

function validateSelection({ reason, tests }: Partial<CiPlan>) {
  if (
    !Array.isArray(tests) ||
    tests.some((group) => !testGroups.includes(group)) ||
    new Set(tests).size !== tests.length
  ) {
    throw new Error('Invalid core test selection.');
  }
  const valid =
    reason === 'affected'
      ? tests.length > 0
      : tests.length === (reason === 'full' ? testGroups.length : 0);
  if (!valid) {
    throw new Error('Core test selection does not match the CI plan.');
  }
  return tests;
}

export function planOutputs(
  input: unknown,
  expected: CiRevisions,
  pr: string,
  allowReuse: boolean,
) {
  if (!/^[1-9][0-9]*$/.test(pr)) {
    throw new Error('Missing PR identity.');
  }
  const validated = validatePlan(input, expected, allowReuse);
  const { base, head, merge, reason } = validated;
  const plan = JSON.stringify(validated);
  const quality = requiresQuality(validated);
  const binding = [pr, base, head, merge, reason, quality, plan].join(':');
  return { plan, quality, reason, binding };
}

export function checkoutPlanInput() {
  const plan: unknown = JSON.parse(process.env.CI_PLAN ?? 'null');
  return { plan, expected: checkoutRevisions() };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { plan, expected } = checkoutPlanInput();
  validatePlan(plan, expected);
}
