// @ts-check
/** @import { CiPlan, CiRevisions, Work, TestGroup } from "./ci-types.d.ts" */
import { execFileSync } from 'node:child_process';
import { isDocumentationPath } from '../../scripts/docs-path.mjs';
import { reusableCheck } from './pr-check-evidence.mjs';
const revision = /^[a-f0-9]{40}$/;
const rawChange =
  /^:(?<previousMode>[0-7]{6}) (?<mode>[0-7]{6}) [a-f0-9]{40} [a-f0-9]{40} (?<status>[ADMT])$/;
const localTools = new Set([
  '.github/dependabot.yml',
  'scripts/check-lighthouse.ts',
  'scripts/lighthouse-runtime.ts',
]);
const learningSources = new Set([
  'src/content/recognition-examples.ts',
  'src/lib/knn-quiz.ts',
  'src/lib/knn.ts',
  'src/lib/recognition-quiz.ts',
]);
const trainingSources = new Set([
  'src/lib/image-input-policy.ts',
  'src/lib/image-upload-queue.ts',
  'src/lib/image-upload.ts',
  'src/lib/mobilenet-embedding.ts',
  'src/lib/training-consent-storage.ts',
]);
const unitTest = /\.test\.(?:ts|tsx|mjs)$/;
const cacheSources = new Set([
  '.github/cache-policy.json',
  '.github/scripts/cache-lifecycle/core.cjs',
  '.github/scripts/cache-lifecycle/github.cjs',
  '.github/scripts/cache-lifecycle/planner.cjs',
  '.github/scripts/cache-lifecycle/recovery.cjs',
  '.github/scripts/cache-lifecycle/types.d.ts',
  'test/unit/cache/cache-fixtures.ts',
]);
export const ciPlanVersion = 5;
export const unitGroups = /** @type {const} */ ([
  'learning',
  'training',
  'tooling',
  'cache',
  'dependabot',
]);
export const browserGroups = /** @type {const} */ (['training-browser', 'delivery']);
export const browserSpecs = /** @type {const} */ ({
  'training-browser': 'test/e2e/training.spec.ts',
  delivery: 'test/e2e/delivery.spec.ts',
});
export const testGroups = /** @type {const} */ ([...unitGroups, ...browserGroups]);
/**
 * @param {string} path
 * @returns {TestGroup[] | undefined}
 */
function affectedGroups(path) {
  if (cacheSources.has(path)) {
    return ['cache'];
  }
  if (
    path === '.github/dependabot-policy.json' ||
    path === '.github/scripts/dependabot/policy.cjs'
  ) {
    return ['dependabot'];
  }
  if (path === 'test/e2e/synthetic-model.ts') {
    return ['training-browser'];
  }
  if (path === 'scripts/architecture.ts' || path === 'scripts/check-source-boundaries.ts') {
    return ['tooling'];
  }
  if (localTools.has(path)) {
    return [];
  }
  if (learningSources.has(path)) {
    return ['learning'];
  }
  if (trainingSources.has(path)) {
    return ['training', 'training-browser'];
  }
  if (unitTest.test(path)) {
    const unit = unitGroups.find((group) => path.startsWith(`test/unit/${group}/`));
    if (unit) {
      return [unit];
    }
  }
  const browser = browserGroups.find((group) => path === browserSpecs[group]);
  if (browser) {
    return [browser];
  }
  // Unknown paths require the full plan. An empty array would skip tests.
  return undefined;
}
/**
 * @param {ReturnType<typeof readChanges>} changes
 * @returns {Work}
 */
function selectWork(changes) {
  if (
    changes.length &&
    changes.every(({ path, document }) => document && isDocumentationPath(path))
  ) {
    return { reason: 'docs', tests: [] };
  }
  /** @type {Set<TestGroup>} */
  const affected = new Set();
  for (const { path, regular, document } of changes) {
    if (document && isDocumentationPath(path)) {
      continue;
    }
    const groups = regular ? affectedGroups(path) : undefined;
    if (!groups) {
      return fullWork();
    }
    for (const group of groups) {
      affected.add(group);
    }
  }
  const tests = testGroups.filter((group) => affected.has(group));
  return { reason: tests.length ? 'affected' : 'no-impact', tests };
}
/**
 * @returns {Work}
 */
function fullWork() {
  return { reason: 'full', tests: [...testGroups] };
}
/**
 * @param {Work} input
 */
export function requiresQuality({ reason }) {
  return reason !== 'docs' && reason !== 'verified-revision';
}
/**
 * @param {string[]} args
 */
function git(args) {
  return execFileSync('git', args, {
    encoding: 'utf8',
    timeout: 10_000,
    maxBuffer: 8 * 1024 * 1024,
  }).trimEnd();
}
/**
 * @param {string} diff
 */
function readChanges(diff) {
  if (!diff) {
    return [];
  }
  const fields = diff.split('\0');
  if (fields.pop() !== '' || fields.length % 2 !== 0) {
    throw new Error('Invalid CI diff.');
  }
  const changes = [];
  for (let index = 0; index < fields.length; index += 2) {
    const change = rawChange.exec(fields[index]);
    const path = fields[index + 1];
    if (!change?.groups || !path) {
      throw new Error('Invalid CI change.');
    }
    const { previousMode, mode, status } = change.groups;
    const regular =
      mode === '100644' &&
      ((status === 'A' && previousMode === '000000') || (status === 'M' && previousMode === mode));
    const document = regular || (status === 'D' && previousMode === '100644' && mode === '000000');
    changes.push({ path, regular, document });
  }
  return changes;
}
/**
 * @param {CiRevisions} input
 * @param {typeof git} readGit
 */
function sameMergeTree({ base, head, merge }, readGit) {
  if (readGit(['rev-list', '--parents', '-n', '1', merge]).trim() !== `${merge} ${base} ${head}`) {
    return false;
  }
  const [headTree, mergeTree] = readGit(['rev-parse', `${head}^{tree}`, `${merge}^{tree}`])
    .trim()
    .split('\n');
  return revision.test(headTree) && headTree === mergeTree;
}
/**
 * @param {CiRevisions} input
 * @param {typeof git} [readGit]
 * @returns {CiPlan}
 */
export function createPlan({ base, head, merge }, readGit = git) {
  if (![base, head, merge].every((value) => revision.test(value))) {
    throw new Error('CI requires complete base, head and merge revisions.');
  }
  let work = fullWork();
  try {
    const ancestor = readGit(['merge-base', base, head]);
    if (!revision.test(ancestor)) {
      throw new Error('Invalid merge base.');
    }
    const changes = readChanges(
      readGit(['diff', '--raw', '--abbrev=40', '--no-renames', '-z', ancestor, head]),
    );
    if (changes.length && ancestor === base && sameMergeTree({ base, head, merge }, readGit)) {
      work = selectWork(changes);
    }
  } catch {
    // Missing history or an oversized diff must select all work.
  }
  return { version: ciPlanVersion, base, head, merge, ...work };
}
export function checkoutRevisions() {
  const revisions = {
    base: process.env.CHANGE_BASE_SHA ?? '',
    head: process.env.CHANGE_HEAD_SHA ?? '',
    merge: git(['rev-parse', 'HEAD']),
  };
  if (revisions.merge !== process.env.CHANGE_MERGE_SHA) {
    throw new Error('Checked-out source differs from the CI revision.');
  }
  return revisions;
}

/** @param {CiRevisions} revisions */
export async function selectPlan(revisions) {
  const { base, head, merge } = revisions;
  if (git(['rev-list', '--parents', '-n', '1', 'HEAD']) !== `${merge} ${base} ${head}`) {
    throw new Error('Unexpected simulated merge parents.');
  }
  /** @type {CiPlan} */
  const plan = (await reusableCheck('ci', revisions))
    ? {
        version: ciPlanVersion,
        ...revisions,
        reason: 'verified-revision',
        tests: [],
      }
    : createPlan(revisions);
  return plan;
}
