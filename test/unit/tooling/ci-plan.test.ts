import { createPlan, testGroups } from '../../../.github/scripts/plan-ci';
import { execFileSync, spawnSync } from 'node:child_process';
import { expect, it } from 'vitest';
import { mkdirSync, mkdtempDisposableSync, readFileSync, writeFileSync } from 'node:fs';
import { planOutputs, validatePlan } from '../../../.github/scripts/validate-ci';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const base = '1'.repeat(40);
const head = '2'.repeat(40);
const merge = '3'.repeat(40);
const tree = '4'.repeat(40);
const revisions = { base, head, merge };

function planFor(paths: string[], mergeTree = tree) {
  return createPlan(revisions, ([command]) => {
    switch (command) {
      case 'merge-base':
        return base;
      case 'diff':
        return paths.map((path) => `:100644 100644 ${base} ${head} M\0${path}\0`).join('');
      case 'rev-list':
        return `${merge} ${base} ${head}`;
      case 'rev-parse':
        return `${tree}\n${mergeTree}`;
      default:
        throw new Error('Unexpected Git request.');
    }
  });
}

it('skips substantive checks only for docs and skips tests only for proven no-impact changes', () => {
  const docs = planFor(['docs/guide.md']);
  expect(docs).toMatchObject({ reason: 'docs', tests: [] });
  expect(() => gate(docs, { QUALITY: 'skipped', BUILD: 'skipped' })).not.toThrow();
  expect(() => gate(docs)).toThrow();

  const tooling = planFor(['docs/guide.md', 'scripts/check-lighthouse.ts']);
  expect(tooling).toMatchObject({ reason: 'no-impact', tests: [] });
  expect(() => gate(tooling)).not.toThrow();
  expect(() => gate(tooling, { QUALITY: 'skipped', BUILD: 'skipped' })).toThrow();
});

it('selects each affected group once and falls back when the merge tree or impact is uncertain', () => {
  expect(planFor(['scripts/architecture.ts', 'scripts/check-source-boundaries.ts'])).toMatchObject({
    reason: 'affected',
    tests: ['tooling'],
  });
  const paths = [
    'docs/guide.md',
    'src/lib/knn.ts',
    'test/unit/learning/quiz.test.ts',
    'test/e2e/delivery.spec.ts',
  ];
  expect(planFor(paths)).toMatchObject({ reason: 'affected', tests: ['learning', 'delivery'] });
  expect(planFor(['test/e2e/q-learning.spec.ts'])).toMatchObject({
    reason: 'affected',
    tests: ['q-learning-browser'],
  });
  const policy = planFor([
    '.github/scripts/cache-lifecycle/recovery.cjs',
    'test/unit/cache/cache-fixtures.ts',
    '.github/dependabot-policy.json',
  ]);
  expect(policy.tests).toEqual(['cache', 'dependabot']);
  expect(() => gate(policy, { BUILD: 'skipped' })).toThrow();
  expect(planFor(['test/e2e/synthetic-model.ts']).tests).toEqual(['training-browser']);

  for (const plan of [
    planFor(paths, base),
    planFor([...paths, 'test/e2e/unknown-fixture.ts']),
    planFor(['package-lock.json']),
    planFor([]),
    createPlan(revisions, () => {
      throw new Error('History unavailable.');
    }),
  ]) {
    expect(plan).toMatchObject({ reason: 'full', tests: [...testGroups] });
  }
});

it('includes paths renamed out of docs in an earlier PR commit', () => {
  using directory = mkdtempDisposableSync(join(tmpdir(), 'ml-teaching-ci-plan-'));
  const git = (args: string[]) =>
    execFileSync(
      'git',
      [
        '-c',
        'user.name=CI fixture',
        '-c',
        'user.email=fixture@example.invalid',
        '-c',
        'commit.gpgsign=false',
        ...args,
      ],
      { cwd: directory.path, encoding: 'utf8' },
    ).trimEnd();
  git(['init', '-q', '--template=', '--initial-branch=main']);
  mkdirSync(join(directory.path, 'docs'));
  writeFileSync(join(directory.path, 'docs/guide.md'), 'Initial guide.');
  git(['add', '.']);
  git(['commit', '-qm', 'Add guide']);
  const localBase = git(['rev-parse', 'HEAD']);
  git(['switch', '-qc', 'feature']);
  git(['mv', 'docs/guide.md', 'guide.md']);
  git(['commit', '-qm', 'Rename guide']);
  mkdirSync(join(directory.path, 'docs'), { recursive: true });
  writeFileSync(join(directory.path, 'docs/new.md'), 'New guide.');
  git(['add', '.']);
  git(['commit', '-qm', 'Add documentation']);
  const localHead = git(['rev-parse', 'HEAD']);
  git(['switch', '-q', 'main']);
  git(['merge', '-q', '--no-ff', 'feature', '-m', 'Simulated PR merge']);
  const localMerge = git(['rev-parse', 'HEAD']);
  expect(createPlan({ base: localBase, head: localHead, merge: localMerge }, git)).toMatchObject({
    reason: 'full',
    tests: [...testGroups],
  });
});

function workflowScript(name: string) {
  const workflow = readFileSync('.github/workflows/ci.yml', 'utf8');
  const [, block] = workflow.split(`      - name: ${name}\n`)[1].split('        run: |\n');
  return block.match(/^(?: {10}[^\n]*\n)+/)?.[0] ?? '';
}

it.each([
  [0, 0],
  [7, 0],
  [0, 9],
  [7, 9],
])('requires quality and unit exits (%i, %i)', (quality, unit) => {
  const script = workflowScript('Run quality checks and selected unit tests');
  const commands = `npm() { return ${quality}; }\nnode() { return ${unit}; }`;
  const result = spawnSync('bash', ['-eo', 'pipefail', '-c', `${commands}\n${script}`], {
    encoding: 'utf8',
    timeout: 5000,
  });
  expect(result.stdout).toContain(`Quality exit ${quality}, unit exit ${unit}`);
  expect(result.status).toBe(quality || unit ? 1 : 0);
});

function gate(input: unknown, overrides: Record<string, string> = {}) {
  const script = workflowScript('Require every selected check');
  const outputs = planOutputs(input, revisions, '214', true);
  execFileSync('bash', ['-c', script], {
    env: {
      NODE_ENV: 'test',
      PR: '214',
      BASE: base,
      HEAD: head,
      MERGE: merge,
      CI_PLAN: outputs.plan,
      MODE: outputs.reason,
      WORK: String(outputs.quality),
      BINDING: outputs.binding,
      PLAN: 'success',
      QUALITY: 'success',
      BUILD: 'success',
      GITHUB_EVENT_NAME: 'pull_request',
      GITHUB_RUN_ATTEMPT: '1',
      ...overrides,
    },
  });
}

it('rejects stale or malformed plans before publishing any results', () => {
  const plan = planFor(['test/e2e/delivery.spec.ts']);
  for (const tests of [[], ['unknown'], ['delivery', 'delivery'], null]) {
    expect(() => validatePlan({ ...plan, tests }, revisions)).toThrow();
  }
  expect(() => validatePlan({ ...plan, base: head }, revisions)).toThrow();
});

it('requires both jobs and the exact validated PR plan in the final workflow step', () => {
  const plan = planFor(['test/e2e/delivery.spec.ts']);
  expect(() => gate(plan)).not.toThrow();
  expect(() => gate(planFor(['package.json']))).not.toThrow();
  for (const result of ['skipped', 'failure', 'cancelled', '']) {
    for (const job of ['PLAN', 'QUALITY', 'BUILD']) {
      expect(() => gate(plan, { [job]: result })).toThrow();
    }
  }
  for (const field of ['PR', 'BASE', 'HEAD', 'MERGE', 'CI_PLAN', 'MODE', 'WORK', 'BINDING']) {
    expect(() => gate(plan, { [field]: tree })).toThrow();
  }
});

it('rejects partial reruns of an earlier evidence-only plan', () => {
  const plan = { ...planFor(['docs/guide.md']), reason: 'verified-revision' };
  const skipped = { QUALITY: 'skipped', BUILD: 'skipped' };
  expect(() => gate(plan, skipped)).not.toThrow();
  expect(() => gate(plan, { ...skipped, GITHUB_RUN_ATTEMPT: '2' })).toThrow();
  expect(() => gate(plan, { ...skipped, GITHUB_EVENT_NAME: 'push' })).toThrow();
});
