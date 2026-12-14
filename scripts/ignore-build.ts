import { execFileSync } from 'node:child_process';
import { isDeepStrictEqual } from 'node:util';
import { isDocumentationPath } from './docs-path.mjs';
import { pathToFileURL } from 'node:url';

const revision = /^[a-f0-9]{40}$/;
const qualityScripts = new Set([
  'lint',
  'format',
  'format:check',
  'typecheck',
  'check:boundaries',
  'check:quality',
  'check:dead-code',
  'check:duplication',
  'audit',
  'audit:production',
  'test',
  'test:watch',
  'test:e2e',
  'audit:lighthouse',
  'ci',
  'ci:quality',
  'ui:audit',
  'ui:info',
  'skills:list',
]);
const nonRuntime = [
  /^(?:README|AGENTS)\.md$/,
  /^test\/(?:unit|e2e)\/.+\.(?:ts|tsx|mjs)$/,
  /^test\/setup\.ts$/,
];
const ciOnlyPaths = new Set([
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
  '.github/scripts/plan-ci.mjs',
  '.github/scripts/pr-check-evidence.mjs',
  '.github/scripts/run-core-tests.ts',
  '.github/scripts/validate-ci.mjs',
  '.github/workflows/cache-lifecycle.yml',
  '.github/workflows/ci.yml',
  '.github/workflows/commit-style-check.yml',
  '.github/workflows/dependabot-auto-merge.yml',
  '.github/workflows/dependency-cache-reconciliation.yml',
  '.github/workflows/dependency-cache.yml',
  '.github/workflows/gitleaks.yml',
  '.github/workflows/update-gitleaks.yml',
  'knip.json',
  'scripts/ignore-build.ts',
  'tsconfig.cache-lifecycle.json',
]);

type ReadGit = (args: string[]) => string;

function git(args: string[]) {
  return execFileSync('git', args, {
    encoding: 'utf8',
    timeout: 5_000,
    maxBuffer: 256 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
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
  const names = new Set([...Object.keys(oldScripts), ...Object.keys(newScripts)]);
  return [...names].every(
    (name) =>
      isDeepStrictEqual(oldScripts[name], newScripts[name]) ||
      (qualityScripts.has(name) &&
        (oldScripts[name] === undefined || typeof oldScripts[name] === 'string') &&
        (newScripts[name] === undefined || typeof newScripts[name] === 'string')),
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

  let failureReason = 'checkout-read-failed';
  try {
    if (readGit(['rev-parse', 'HEAD']).trim() !== current) {
      return 'checkout-mismatch';
    }
    failureReason = 'ancestry-check-failed';
    readGit(['merge-base', '--is-ancestor', previous, current]);
    failureReason = 'diff-read-failed';
    const output = readGit(['diff', '--name-only', '--no-renames', '-z', previous, current]);
    if (!output) {
      return 'empty-diff';
    }
    if (!output.endsWith('\0')) {
      return 'invalid-diff';
    }

    failureReason = 'manifest-check-failed';
    const paths = output.slice(0, -1).split('\0');
    const safe = paths.every((path) => {
      if (path === 'package.json') {
        return qualityManifest(
          readGit(['show', `${previous}:package.json`]),
          readGit(['show', `${current}:package.json`]),
        );
      }
      return (
        isDocumentationPath(path) ||
        ciOnlyPaths.has(path) ||
        nonRuntime.some((pattern) => pattern.test(path))
      );
    });
    return safe ? 'non-runtime-diff' : 'unclassified-or-runtime-change';
  } catch {
    return failureReason;
  }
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
    (reason) => console.log(`[ignore-build] ${reason}`),
  );
}
