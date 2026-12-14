import { dirname, join, resolve } from 'node:path';
import { expect, it } from 'vitest';
import { mkdirSync, mkdtempDisposableSync, writeFileSync } from 'node:fs';
import { checkQualityLimits } from '../../../scripts/check-quality-limits.ts';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';

function writeSources(root: string, files: Record<string, string>) {
  for (const [name, source] of Object.entries(files)) {
    const path = join(root, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, source);
  }
}

function checkBoundaries(cwd: string, status = 1) {
  const result = spawnSync(process.execPath, [resolve('scripts/check-source-boundaries.ts')], {
    cwd,
    encoding: 'utf8',
    timeout: 10_000,
  });
  expect(result.status, result.error?.message ?? result.stderr).toBe(status);
  return result.stderr.trim().split('\n').filter(Boolean);
}

it('allows browser ML behind an explicit client boundary but rejects a server route importing the same transitive module', () => {
  using fixture = mkdtempDisposableSync(join(tmpdir(), 'ml-teaching-boundaries-'));
  writeSources(fixture.path, {
    'tsconfig.json':
      '{"compilerOptions":{"paths":{"@/*":["./src/*"]},"moduleResolution":"bundler"}}',
    'src/app/lernen/page.tsx':
      "import type { Tensor } from '@tensorflow/tfjs-core'; import Client from '@/ui'; export default function Page(){ return <Client/> }",
    'src/ui.tsx':
      "'use client'; import { train } from '@/barrel'; export default function Client(){ return <button onClick={train}>Train</button> }",
    'src/barrel.ts':
      "export { train, train as default } from './train'; export type Label = string;",
    'src/train.ts': "export const train = () => import('@tensorflow/tfjs-core');",
  });
  expect(checkBoundaries(fixture.path, 0)).toEqual([]);

  writeSources(fixture.path, {
    'src/app/lernen/page.tsx':
      "import train, { type Label } from '@/barrel'; export default function Page(){ return <button onClick={train}>Train</button> }",
  });
  expect(checkBoundaries(fixture.path).join('\n')).toContain('Server imports browser code');
});

it('rejects browser code reaching a server-only module and production code importing test fixtures', () => {
  using fixture = mkdtempDisposableSync(join(tmpdir(), 'ml-teaching-boundaries-'));
  writeSources(fixture.path, {
    'tsconfig.json': '{}',
    'src/app/page.tsx':
      "import Client from '../ui'; export default function Page(){ return <Client/> }",
    'src/ui.tsx': "'use client'; import './data'; export default function Client(){ return null }",
    'src/data.ts':
      "import 'server-only'; import type { Sample } from '../test/sample'; export type Data = Sample;",
    'test/sample.ts': 'export type Sample = string;',
  });
  expect(checkBoundaries(fixture.path)).toEqual(
    expect.arrayContaining([
      expect.stringContaining('Client imports server code'),
      expect.stringContaining('Production source imports test code'),
    ]),
  );
});

it('rejects broken aliases, dynamic server imports and syntax errors without accepting lint directives', () => {
  using fixture = mkdtempDisposableSync(join(tmpdir(), 'ml-teaching-boundaries-'));
  writeSources(fixture.path, {
    'tsconfig.json': '{"compilerOptions":{"paths":{"@/*":["./src/*"]}}}',
    'src/app/page.tsx':
      "// oxlint-disable\nimport {} from '@/missing'; export const load = (name:string) => import(name);",
    'src/invalid.ts': 'export const value = ;',
    'src/value.ts': "export const literal = '// oxlint-disable';",
  });
  const errors = checkBoundaries(fixture.path);
  expect(errors).toEqual(
    expect.arrayContaining([
      expect.stringContaining('Unresolved local import'),
      expect.stringContaining('Cannot parse source'),
      expect.stringContaining('import(name)'),
    ]),
  );
  expect(checkQualityLimits(fixture.path)).toEqual([
    expect.stringContaining('Inline lint configuration'),
  ]);
});

it('rejects type-only cycles and reverse layer imports through aliases even outside the route tree', () => {
  using fixture = mkdtempDisposableSync(join(tmpdir(), 'ml-teaching-boundaries-'));
  writeSources(fixture.path, {
    'tsconfig.json': '{"compilerOptions":{"paths":{"@/*":["./src/*"]}}}',
    'src/app/page.tsx': 'export default function Page(){ return null }',
    'src/lib/a.ts': "import type { B } from '@/lib/b'; export interface A { next?: B }",
    'src/lib/b.ts': "import type { A } from './a.js'; export interface B { next?: A }",
    'src/lib/other.ts': "export type { Props } from '@/components/view';",
    'src/components/view.ts': 'export type Props = string;',
  });
  const errors = checkBoundaries(fixture.path);
  expect(errors).toEqual(
    expect.arrayContaining([
      expect.stringContaining('Circular dependency'),
      expect.stringContaining('Core modules cannot import UI or hooks'),
    ]),
  );
});

it('limits the native Proxy to its two external CSP imports and blocks consumers', () => {
  using fixture = mkdtempDisposableSync(join(tmpdir(), 'ml-teaching-boundaries-'));
  writeSources(fixture.path, {
    'tsconfig.json': '{}',
    'src/app/page.tsx': 'export default function Page(){ return null }',
    'src/proxy.dev.ts': "import '../csp.config.mjs'; import '../csp/runtime/policy.mjs';",
    'csp.config.mjs': 'export default {};',
    'csp/runtime/policy.mjs': 'export default {};',
    'csp/other.mjs': 'export default {};',
  });
  expect(checkBoundaries(fixture.path, 0)).toEqual([]);
  writeSources(fixture.path, {
    'src/lib/other.ts': "import '../proxy.dev';",
    'src/proxy.dev.ts': "import '../csp/other.mjs';",
  });
  expect(checkBoundaries(fixture.path)).toEqual(
    expect.arrayContaining([
      expect.stringContaining('Application imports development-only Proxy'),
      expect.stringContaining('Application imports local module outside src'),
    ]),
  );
});
