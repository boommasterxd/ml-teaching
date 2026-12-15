import { execFileSync } from 'node:child_process';
import { isDeepStrictEqual } from 'node:util';
import { pathToFileURL } from 'node:url';

const revision = /^[a-f0-9]{40}$/;
// Pin the complete deployment entry points. Unknown hooks or wrappers can
// reach quality scripts indirectly, so never try to parse arbitrary shell code.
const deploymentCommands = new Map([
  ['dev', 'next dev'],
  ['prebuild', 'node csp/check-build.mjs prepare'],
  ['build', 'next build'],
  ['postbuild', 'node csp/check-build.mjs verify'],
  ['prestart', 'node csp/check-build.mjs verify'],
  ['start', 'next start'],
]);
const qualityCommands = new Map([
  [
    'typecheck',
    [
      'node scripts/generate-route-types.ts && node node_modules/typescript/bin/tsc --project tsconfig.cache-lifecycle.json && node node_modules/typescript/bin/tsc --project tsconfig.build-tooling.json',
    ],
  ],
  ['lint', ['oxlint .', 'oxlint --deny-warnings .']],
  ['format', ['prettier --write .']],
  ['format:check', ['prettier --check .']],
  ['check:boundaries', ['node scripts/check-source-boundaries.ts']],
  ['check:quality', ['node scripts/check-quality-limits.ts']],
  ['check:dead-code', ['knip']],
  ['check:duplication', ['jscpd --config .jscpd.json']],
  ['audit:production', ['npm audit --omit=dev --audit-level=high']],
  ['audit', ['npm audit --include=dev --audit-level=high']],
  ['test', ['vitest run', 'vitest run --reporter=dot']],
  ['test:watch', ['vitest']],
  ['test:e2e', ['playwright test']],
  ['ci', ['npm run ci:quality && npm test']],
  ['ui:audit', ['animate-ui audit src --json']],
  ['ui:info', ['shadcn info --json']],
  ['skills:list', ['skills list --agent codex']],
  [
    'ci:quality',
    [
      'npm run format:check && npm run lint && npm run typecheck && npm run check:boundaries && npm run check:quality && npm run check:dead-code && npm run check:duplication && npm run audit:production',
    ],
  ],
  ['audit:lighthouse', ['node scripts/check-lighthouse.ts']],
]);
const reservedTree = /^(?:docs?|tests?)\//;
const nonRuntimePaths = new Set([
  'README.md',
  'AGENTS.md',
  '.github/cache-policy.json',
  '.github/dependabot.yml',
  '.github/dependabot-policy.json',
  '.github/scripts/dependabot/policy.cjs',
  '.github/scripts/dependabot/run.cjs',
  '.github/workflows/pr-closed.yml',
  '.github/gitleaks-version.json',
  '.github/gitleaks.toml',
  '.github/scripts/cache.ts',
  '.github/scripts/cache-lifecycle/action.yml',
  '.github/scripts/cache-lifecycle/core.cjs',
  '.github/scripts/cache-lifecycle/github.cjs',
  '.github/scripts/cache-lifecycle/planner.cjs',
  '.github/scripts/cache-lifecycle/recovery.cjs',
  '.github/scripts/cache-lifecycle/run.cjs',
  '.github/scripts/cache-lifecycle/types.d.ts',
  '.github/scripts/evidence-payload.ts',
  '.github/scripts/pr-checks/action.ts',
  '.github/scripts/pr-checks/action.yml',
  '.github/scripts/pr-checks/run.mjs',
  '.github/scripts/plan-ci.ts',
  '.github/scripts/pr-check-evidence.ts',
  '.github/scripts/run-core-tests.ts',
  '.github/scripts/validate-ci.ts',
  '.github/workflows/cache-lifecycle.yml',
  '.github/workflows/ci.yml',
  '.github/workflows/commit-style-check.yml',
  '.github/workflows/dependabot-auto-merge.yml',
  '.github/workflows/dependency-cache-reconciliation.yml',
  '.github/workflows/dependency-cache.yml',
  '.github/workflows/gitleaks.yml',
  '.github/workflows/update-gitleaks.yml',
  'knip.json',
  '.jscpd.json',
  '.oxlintrc.json',
  '.prettierignore',
  '.prettierrc.json',
  'playwright.config.ts',
  'vitest.config.ts',
  'scripts/architecture.ts',
  'scripts/check-lighthouse.ts',
  'scripts/check-quality-limits.ts',
  'scripts/check-source-boundaries.ts',
  'scripts/docs-path.ts',
  'scripts/generate-route-types.ts',
  'scripts/lighthouse-runtime.ts',
  'scripts/oxlint-test-rules.ts',
  'tsconfig.build-tooling.json',
  'tsconfig.typecheck.json',
  'tsconfig.cache-lifecycle.json',
]);

type ReadGit = (args: string[]) => string;

function git(args: string[]) {
  const bytes = execFileSync('git', args, {
    env: { ...process.env, GIT_NO_LAZY_FETCH: '1', GIT_TERMINAL_PROMPT: '0' },
    timeout: 5_000,
    maxBuffer: 256 * 1024,
    stdio: ['ignore', 'pipe', 'ignore'],
  });
  // Only ASCII path prefixes and exact names matter. Git filenames are bytes.
  return args[0] === 'diff'
    ? bytes.toString('latin1')
    : new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
}

function qualityManifest(before: string, after: string) {
  const previous: unknown = JSON.parse(before);
  const current: unknown = JSON.parse(after);
  if (!isRecord(previous) || !isRecord(current)) {
    return false;
  }
  const { scripts: oldScripts, ...oldFields } = previous;
  const { scripts: newScripts, ...newFields } = current;
  if (!isDeepStrictEqual(oldFields, newFields)) {
    return false;
  }
  if (!isRecord(oldScripts) || !isRecord(newScripts)) {
    return false;
  }
  if (!reviewedScripts(oldScripts) || !reviewedScripts(newScripts)) {
    return false;
  }
  const names = new Set([...Object.keys(oldScripts), ...Object.keys(newScripts)]);
  const changed = [...names].filter((name) => oldScripts[name] !== newScripts[name]);
  return changed.length > 0 && changed.every((name) => qualityCommands.has(name));
}

function reviewedScripts(scripts: Record<string, unknown>) {
  return Object.entries(scripts).every(
    ([name, command]) =>
      typeof command === 'string' &&
      (deploymentCommands.get(name) === command || qualityCommands.get(name)?.includes(command)),
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function classifyBuild(previous: string, current: string, readGit: ReadGit) {
  if (!previous) {
    return 'previous-revision-missing';
  }
  if (!current) {
    return 'current-revision-missing';
  }
  if (!revision.test(previous) || !revision.test(current)) {
    return 'invalid-revision';
  }

  let failureReason = 'git-unavailable';
  try {
    if (readGit(['rev-parse', '--show-prefix']) !== '\n') {
      return 'unexpected-root';
    }
    failureReason = 'checkout-read-failed';
    if (readGit(['rev-parse', 'HEAD']).trim() !== current) {
      return 'checkout-mismatch';
    }
    failureReason = 'previous-revision-unavailable';
    readGit(['cat-file', '-e', previous + '^{commit}']);
    failureReason = 'ancestry-check-failed';
    readGit(['merge-base', '--is-ancestor', previous, current]);
    failureReason = 'diff-read-failed';
    const output = readGit([
      'diff',
      '--no-ext-diff',
      '--ignore-submodules=none',
      '--name-only',
      '--no-renames',
      '-z',
      previous,
      current,
    ]);
    if (!output) {
      return 'empty-diff';
    }
    if (!output.endsWith('\0')) {
      return 'invalid-diff';
    }

    failureReason = 'manifest-check-failed';
    return safeDiff(output.slice(0, -1), previous, current, readGit)
      ? 'non-runtime-diff'
      : 'unclassified-or-runtime-change';
  } catch {
    return failureReason;
  }
}

function safeDiff(output: string, previous: string, current: string, readGit: ReadGit) {
  const paths = output.split('\0');
  return paths.every((path) => {
    if (path === 'package.json') {
      return qualityManifest(
        readGit(['show', `${previous}:package.json`]),
        readGit(['show', `${current}:package.json`]),
      );
    }
    return reservedTree.test(path) || nonRuntimePaths.has(path);
  });
}

/** Return Vercel's skip code only for a complete, verified non-runtime delta. */
export function ignoreBuild(
  previous: string,
  current: string,
  readGit: ReadGit = git,
  report?: (reason: string) => void,
): 0 | 1 {
  const reason = classifyBuild(previous, current, readGit);
  report?.(reason);
  return reason === 'non-runtime-diff' ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = ignoreBuild(
    process.env.VERCEL_GIT_PREVIOUS_SHA ?? '',
    process.env.VERCEL_GIT_COMMIT_SHA ?? '',
    git,
    (reason) =>
      console.log(`[ignore-build] ${reason === 'non-runtime-diff' ? 'SKIP' : 'BUILD'} ${reason}`),
  );
}
