import { type Policy, eligible } from '../../../.github/scripts/dependabot/policy.cjs';
import { expect, it } from 'vitest';
import policy from '../../../.github/dependabot-policy.json';

const branch = 'dependabot/npm_and_yarn/routine-example';
const lock = { filename: 'package-lock.json', status: 'modified' };

function update(name: string, version: string, kind = 'minor') {
  return `- dependency-name: "${name}"
  dependency-version: ${version}
  dependency-type: direct:production
  update-type: version-update:semver-${kind}
  dependency-group: routine`;
}

function accepts(entries: string[], files = [lock], rules: Policy = policy) {
  const message = `Bump group

---
updated-dependencies:
${entries.join('\n')}
...

Signed-off-by: dependabot[bot] <support@github.com>`;
  return eligible(rules, branch, message, files, () => {
    throw new Error('npm updates must never resolve action tags');
  });
}

// Include each candidate explicitly so the library allowlist cannot mask a broken exclusion.
function acceptsCandidate(name: string, rules: Policy = policy) {
  return accepts([update(name, '1.2.0')], [lock], { ...rules, libraries: [name] });
}

it('preserves the former exact names and anchored prefixes without widening exclusions', () => {
  for (const name of [
    'NEXT',
    'parse5',
    'react',
    'React-DOM',
    'sharp',
    'typescript',
    'TypeScript-cruiser',
    '@tensorflow',
    '@tensorflow/tfjs-core',
    '@TensorFlow-models/knn-classifier',
    '@types/react',
    '@types/react-dom',
    '@types/reactive',
  ]) {
    expect(acceptsCandidate(name), name).toBe(false);
  }
  for (const name of [
    'next-auth',
    'parse50',
    'react-hook-form',
    'react-dom-extra',
    'sharpish',
    'my-typescript',
    'tensorflow',
    '@other/react',
    '@types/preact',
  ]) {
    expect(acceptsCandidate(name), name).toBe(true);
  }
});

it('treats scopes and metacharacters literally with optional case-insensitive prefixes', () => {
  const { excludePrefixes, ...rules } = { ...policy, exclude: ['@UI/', 'pkg.name', '['] };
  expect(acceptsCandidate('@ui/button', rules)).toBe(false);
  expect(acceptsCandidate('@ui-kit/button', rules)).toBe(true);
  expect(acceptsCandidate('PKG.NAME', rules)).toBe(false);
  expect(acceptsCandidate('pkgXname', rules)).toBe(true);
  expect(acceptsCandidate('[', rules)).toBe(false);
  expect(acceptsCandidate('typescript', rules)).toBe(true);
  const prefixes = { ...rules, excludePrefixes: [...excludePrefixes, 'Kit.'] };
  expect(acceptsCandidate('kit.core', prefixes)).toBe(false);
  expect(acceptsCandidate('kitXcore', prefixes)).toBe(true);
});

it('requires a permitted stable version for every member regardless of the group label', () => {
  const first = update('motion', '15.1.0');
  expect(accepts([first, update('@types/node', '26.6.12', 'patch')])).toBe(true);
  for (const other of [
    update('next', '16.5.1', 'patch'),
    update('parse5', '8.1.2', 'patch'),
    update('new-package', '1.2.0'),
    update('motion', '16.0.0', 'major'),
    update('clsx', '0.2.0'),
    update('clsx', '2.1.1-beta.1', 'patch'),
    'invalid',
  ]) {
    expect(accepts([first, other])).toBe(false);
  }
  expect(accepts([first], [lock, { ...lock, filename: '.npmrc' }])).toBe(false);
  expect(accepts([first], [{ ...lock, status: 'renamed' }])).toBe(false);
});

it('checks each explicitly allowed Action subpath and both tags in a pin-only diff', () => {
  const action = 'actions/cache/restore';
  const old = 'a'.repeat(40);
  const next = 'b'.repeat(40);
  const filename = '.github/workflows/ci.yml';
  const patch = `-      - uses: ${action}@${old} # v6.1.0
+      - uses: ${action}@${next} # v6.1.1`;
  const file = { filename, status: 'modified', patch, additions: 1, deletions: 1 };
  const allowed = { ...policy, actions: [action], files: { github_actions: [filename] } };
  const ref = 'dependabot/github_actions/example';
  function resolve(repo: string, tag: string) {
    expect(repo).toBe('actions/cache');
    return tag === '6.1.0' ? old : next;
  }
  expect(eligible(policy, ref, '', [file], resolve)).toBe(false);
  expect(eligible(allowed, ref, '', [file], resolve)).toBe(true);
  expect(eligible(allowed, ref, '', [file], () => next)).toBe(false);
  for (const change of [
    patch.replaceAll('/restore', '/save'),
    patch.replace('6.1.1', '7.0.0'),
    patch + '\n+      - run: echo unexpected',
  ]) {
    expect(eligible(allowed, ref, '', [{ ...file, patch: change }], resolve)).toBe(false);
  }
});
