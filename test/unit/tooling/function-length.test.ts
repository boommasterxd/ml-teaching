import { expect, it } from 'vitest';
import { join, resolve } from 'node:path';
import { mkdirSync, mkdtempDisposableSync, symlinkSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';

const body = Array(105).fill('consume(value);').join('\n');
const cases = Array.from({ length: 105 }, (_, index) => `it('case ${index}', () => {});`).join(
  '\n',
);
const casesToLint = [
  [`import { it, describe as suite } from 'vitest'; suite('suite', () => { ${cases} });`, 0],
  [
    `import { describe } from 'vitest'; describe('suite', () => { function nested(describe) { describe('shadow', () => { ${body} }); } });`,
    2,
  ],
  [`import { describe, it } from 'vitest'; describe('suite', () => { ${cases} });`, 0],
  [
    `import { describe, it } from 'vitest'; describe('suite', () => { it('actual test', () => { ${body} }); });`,
    1,
  ],
  [
    `const describe = (name, callback) => callback(); describe('local function', () => { ${body} });`,
    1,
  ],
  [
    `import { describe } from 'vitest'; describe('suite', () => { function helper(value) { ${body} } });`,
    1,
  ],
] as const;

it.each(casesToLint)(
  'enforces function limits outside imported Vitest suite containers (case %#)',
  (source, errors) => {
    using fixture = mkdtempDisposableSync(join(tmpdir(), 'ml-teaching-function-limit-'));
    for (const name of [
      'node_modules',
      'scripts',
      '.oxlintrc.json',
      'package.json',
      'tsconfig.json',
    ]) {
      symlinkSync(resolve(name), join(fixture.path, name));
    }
    mkdirSync(join(fixture.path, 'test'));
    const file = join('test', 'fixture.test.ts');
    writeFileSync(join(fixture.path, file), source);
    const result = spawnSync(resolve('node_modules/.bin/oxlint'), ['--format', 'json', file], {
      cwd: fixture.path,
      encoding: 'utf8',
      timeout: 10000,
    });
    expect(result.status, result.error?.message ?? result.stderr + result.stdout).toBe(
      errors > 0 ? 1 : 0,
    );
    expect(result.stdout.match(/quality\(test-function-length\)/gu) ?? []).toHaveLength(errors);
  },
);
