import { type IRegularForbiddenRuleType, cruise } from 'dependency-cruiser';

const workspaceLoader = '^src/components/training/training-workspace-loader\\.ts$';
const forbidden: IRegularForbiddenRuleType[] = [
  { name: 'Circular dependency', from: {}, to: { circular: true } },
  { name: 'Production source imports test code', from: {}, to: { path: '^test/' } },
  {
    name: 'Application imports development-only Proxy',
    from: {},
    to: { path: '^src/proxy\\.dev\\.ts$' },
  },
  { name: 'Unresolved local import', from: {}, to: { couldNotResolve: true, path: '^(?:\\.|@/)' } },
  {
    name: 'Route entries cannot be imported by shared code',
    from: { pathNot: '^src/(app|pages)/' },
    to: { path: '^src/(app|pages)/' },
  },
  {
    name: 'Core modules cannot import UI or hooks',
    from: { path: '^src/((lib|types)/|constants\\.ts$)' },
    to: { path: '^src/(components|screens|hooks)/' },
  },
  {
    name: 'Shared code cannot import screens',
    from: {
      path: '^src/(components|content|hooks)/',
      pathNot: workspaceLoader,
    },
    to: { path: '^src/screens/' },
  },
  {
    name: 'Workspace loader can only prepare the training screen',
    from: { path: workspaceLoader },
    to: { path: '^src/screens/', pathNot: '^src/screens/TrainingWorkspace\\.tsx$' },
  },
];

export async function analyzeSources() {
  const { output, exitCode } = await cruise(
    ['src'],
    {
      validate: true,
      ruleSet: {
        forbidden: forbidden.map(({ name, from, to }) => ({ name, from, to, severity: 'error' })),
      },
      tsPreCompilationDeps: true,
      tsConfig: { fileName: 'tsconfig.json' },
      doNotFollow: { path: '^(?!src/)' },
    },
    {
      extensions: ['.ts', '.tsx', '.js', '.jsx', '.mts', '.cts', '.mjs', '.cjs', '.json', '.d.ts'],
      exportsFields: ['exports'],
      conditionNames: ['import', 'node', 'default'],
      extensionAlias: {
        '.js': ['.ts', '.tsx', '.js'],
        '.mjs': ['.mts', '.mjs'],
        '.cjs': ['.cts', '.cjs'],
        '.jsx': ['.tsx', '.jsx'],
      },
    },
  );
  if (exitCode || typeof output === 'string' || !output.modules.length) {
    throw new Error('Missing dependency-cruiser graph');
  }
  return output;
}
