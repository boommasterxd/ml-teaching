// @ts-check
import { canReuseCheckEvidence, readEvent, reusableCheck } from '../pr-check-evidence.mjs';
import { checkoutRevisions, selectPlan } from '../plan-ci.mjs';
import { appendFileSync } from 'node:fs';
import { planOutputs } from '../validate-ci.mjs';

async function run() {
  const expected = checkoutRevisions();
  switch (process.env.CHECK_MODE ?? '') {
    case 'ci':
      return planOutputs(
        await selectPlan(expected),
        expected,
        process.env.PR_NUMBER ?? '',
        canReuseCheckEvidence(readEvent()),
      );
    case 'gitleaks':
      return { reused: await reusableCheck('gitleaks', expected) };
    default:
      throw new Error('Unknown PR check.');
  }
}
const output = process.env.GITHUB_OUTPUT;
if (!output) {
  throw new Error('Missing workflow output.');
}
for (const [key, value] of Object.entries(await run())) {
  appendFileSync(output, `${key}=${value}\n`);
}
