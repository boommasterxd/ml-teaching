import {
  type ESTree,
  type Scope,
  type SourceCode,
  definePlugin,
  defineRule,
} from '@oxlint/plugins';

type TestFunction = ESTree.Function | ESTree.ArrowFunctionExpression;

function isVitestSuite(node: TestFunction, source: SourceCode) {
  const call = node.parent;
  if (
    call.type !== 'CallExpression' ||
    call.callee.type !== 'Identifier' ||
    call.arguments.at(-1) !== node
  ) {
    return false;
  }
  const { name } = call.callee;
  for (let scope: Scope | null = source.getScope(call); scope; scope = scope.upper) {
    const binding = scope.set.get(name);
    if (!binding) {
      continue;
    }
    return binding.defs.some(
      (definition) =>
        definition.type === 'ImportBinding' &&
        definition.parent?.type === 'ImportDeclaration' &&
        definition.parent.source.value === 'vitest' &&
        definition.node.type === 'ImportSpecifier' &&
        definition.node.imported.type === 'Identifier' &&
        definition.node.imported.name === 'describe',
    );
  }
  return false;
}

const testFunctionLength = defineRule({
  create(context) {
    const { sourceCode } = context;
    function check(node: TestFunction) {
      if (node.loc.end.line - node.loc.start.line < 100 || isVitestSuite(node, sourceCode)) {
        return;
      }
      const lines = new Set<number>();
      for (const token of sourceCode.getTokens(node)) {
        for (let { line } = token.loc.start; line <= token.loc.end.line; line++) {
          if (sourceCode.lines[line - 1].trim()) {
            lines.add(line);
          }
        }
      }
      if (lines.size > 100) {
        context.report({ node, message: 'Test function exceeds 100 code lines.' });
      }
    }
    return {
      FunctionDeclaration: check,
      FunctionExpression: check,
      ArrowFunctionExpression: check,
    };
  },
});
export default definePlugin({
  meta: { name: 'quality' },
  rules: { 'test-function-length': testFunctionLength },
});
