import { type Expression, Visitor, parseSync } from 'oxc-parser';
import { readFileSync, readdirSync } from 'node:fs';
import { ResolverFactory } from 'oxc-resolver';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const code = /\.[cm]?[jt]sx?$/;
const route = /(?:^|[/\\])app[/\\](?:.*[/\\])?(?:page|layout)\.(?:dev\.ts|[jt]sx?)$/;
const appEntry =
  /(?:^|[/\\])app[/\\](?:.*[/\\])?(?:page|layout|route|template|default|not-found|robots|sitemap|manifest|opengraph-image|twitter-image|icon|apple-icon)\.(?:dev\.ts|[jt]sx?)$/;
const serverAppEntry =
  /(?:^|[/\\])app[/\\](?:.*[/\\])?(?:route|robots|sitemap|manifest|opengraph-image|twitter-image|icon|apple-icon)\.(?:dev\.ts|[jt]sx?)$/;
const nativePage = /^src\/pages\/(?:500|_app|_document)\.(?:dev\.ts|[jt]sx?)$/;
const testSource = /(?:^|\/)__tests__(?:\/|$)|\.(?:test|spec)\./;
const browserMl = /^@tensorflow(?:-models)?\//;
const serverPath = /(?:[/\\]server[/\\]|\.server\.[cm]?[jt]sx?$)/;

function listFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(directory, entry.name);
    return entry.isDirectory() ? listFiles(file) : [file];
  });
}

function parseModule(file: string, text: string) {
  const { program, errors } = parseSync(file, text);
  const directives = [];
  for (const statement of program.body) {
    if (statement.type !== 'ExpressionStatement' || statement.directive === undefined) {
      break;
    }
    directives.push(statement.directive);
  }
  const imports: string[] = [];
  const allImports: string[] = [];
  const unresolvedImports: string[] = [];
  function record(specifier: string, runtime: boolean) {
    allImports.push(specifier);
    if (runtime) {
      imports.push(specifier);
    }
  }
  function dynamic(argument: Expression, node: Expression) {
    if (argument.type === 'Literal' && typeof argument.value === 'string') {
      record(argument.value, true);
    } else if (argument.type === 'TemplateLiteral' && argument.expressions.length === 0) {
      record(argument.quasis[0].value.cooked ?? argument.quasis[0].value.raw, true);
    } else {
      unresolvedImports.push(text.slice(node.start, node.end));
    }
  }
  new Visitor({
    ImportDeclaration({ source, importKind, specifiers }) {
      record(
        source.value,
        importKind !== 'type' &&
          (!specifiers.length ||
            specifiers.some(
              (item) => item.type !== 'ImportSpecifier' || item.importKind !== 'type',
            )),
      );
    },
    ExportNamedDeclaration({ source, exportKind, specifiers }) {
      if (source) {
        record(
          source.value,
          exportKind !== 'type' &&
            (!specifiers.length || specifiers.some((item) => item.exportKind !== 'type')),
        );
      }
    },
    ExportAllDeclaration({ source, exportKind }) {
      record(source.value, exportKind !== 'type');
    },
    TSImportEqualsDeclaration({ moduleReference, importKind }) {
      if (moduleReference.type === 'TSExternalModuleReference') {
        record(moduleReference.expression.value, importKind !== 'type');
      }
    },
    TSImportType({ source }) {
      record(source.value, false);
    },
    ImportExpression(node) {
      dynamic(node.source, node);
    },
    CallExpression(node) {
      const [argument] = node.arguments;
      if (node.callee.type === 'Identifier' && node.callee.name === 'require' && argument) {
        if (argument.type === 'SpreadElement') {
          unresolvedImports.push(text.slice(node.start, node.end));
        } else {
          dynamic(argument, node);
        }
      }
    },
  }).visit(program);
  return { directives, imports, allImports, unresolvedImports, diagnostics: errors };
}

function localTarget(file: string, specifier: string, state: BoundaryState) {
  const { path: target } = state.resolver.sync(path.dirname(file), specifier);
  if (target?.split(path.sep).includes('node_modules')) {
    return undefined;
  }
  return target;
}

interface BoundaryState {
  root: string;
  sourceRoot: string;
  resolver: ResolverFactory;
  modules: Map<string, ReturnType<typeof parseModule>>;
  errors: string[];
  visited: Set<string>;
}

function rejectProxyConsumer(
  file: string,
  context: 'server' | 'client',
  state: BoundaryState,
  chain: string[],
) {
  if (file !== path.join(state.sourceRoot, 'proxy.dev.ts')) {
    return false;
  }
  if (context === 'server' && chain.length === 0) {
    return false;
  }
  state.errors.push(`Application imports development-only Proxy: ${[...chain, file].join(' -> ')}`);
  return true;
}

function canonicalProxyImport(file: string, target: string, state: BoundaryState) {
  if (file !== path.join(state.sourceRoot, 'proxy.dev.ts')) {
    return false;
  }
  return ['csp.config.mjs', 'csp/runtime/policy.mjs'].some(
    (allowed) => target === path.join(state.root, allowed),
  );
}

function traceImports(
  file: string,
  context: 'server' | 'client',
  state: BoundaryState,
  chain: string[] = [],
) {
  if (rejectProxyConsumer(file, context, state, chain)) {
    return;
  }
  const key = `${context}:${file}`;
  if (state.visited.has(key)) {
    return;
  }
  state.visited.add(key);
  const info = state.modules.get(file);
  if (!info) {
    return;
  }
  if (context === 'server' && info.directives.includes('use client')) {
    return;
  }
  if (context === 'client' && (info.imports.includes('server-only') || serverPath.test(file))) {
    state.errors.push(`Client imports server code: ${[...chain, file].join(' -> ')}`);
    return;
  }
  for (const expression of info.unresolvedImports) {
    state.errors.push(`Cannot verify computed ${context} import in ${file}: ${expression}`);
  }
  for (const specifier of info.imports) {
    if (context === 'server' && (browserMl.test(specifier) || specifier === 'client-only')) {
      state.errors.push(`Server imports browser code: ${[...chain, file, specifier].join(' -> ')}`);
    }
    const target = localTarget(file, specifier, state);
    if (!target) {
      continue;
    }
    if (outsideDirectory(state.sourceRoot, target)) {
      if (!canonicalProxyImport(file, target, state)) {
        state.errors.push(`Application imports local module outside src: ${file} -> ${target}`);
      }
    } else {
      traceImports(target, context, state, [...chain, file]);
    }
  }
}

function outsideDirectory(directory: string, file: string) {
  const relative = path.relative(directory, file);
  return relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative);
}

function checkTestImports(file: string, state: BoundaryState) {
  for (const specifier of state.modules.get(file)?.allImports ?? []) {
    const resolved = localTarget(file, specifier, state);
    if (!resolved && (specifier.startsWith('.') || specifier.startsWith('@/'))) {
      state.errors.push(`Unresolved local import: ${file} -> ${specifier}`);
    }
    const target =
      resolved ?? (specifier.startsWith('.') ? path.resolve(path.dirname(file), specifier) : '');
    if (target && !outsideDirectory(path.join(state.root, 'test'), target)) {
      state.errors.push(`Production source imports test code: ${file} -> ${specifier}`);
    }
  }
}

export function checkSourceBoundaries(root = process.cwd()) {
  root = path.resolve(root);
  const sourceRoot = path.join(root, 'src');
  const sourceFiles = listFiles(sourceRoot);
  const files = sourceFiles.filter((file) => code.test(file));
  const modules = new Map(
    files.map((file) => [path.resolve(file), parseModule(file, readFileSync(file, 'utf8'))]),
  );
  const state: BoundaryState = {
    root,
    sourceRoot,
    modules,
    resolver: new ResolverFactory({
      tsconfig: { configFile: path.join(root, 'tsconfig.json') },
      extensions: ['.ts', '.tsx', '.js', '.jsx', '.mts', '.cts', '.mjs', '.cjs', '.json'],
      extensionAlias: {
        '.js': ['.ts', '.tsx', '.js'],
        '.mjs': ['.mts', '.mjs'],
        '.cjs': ['.cts', '.cjs'],
        '.jsx': ['.tsx', '.jsx'],
      },
    }),
    errors: [],
    visited: new Set(),
  };
  const routes = files.filter((file) => appEntry.test(file));
  if (!files.some((file) => route.test(file))) {
    state.errors.push('No App Router pages/layouts discovered.');
  }
  for (const file of sourceFiles) {
    if (testSource.test(path.relative(sourceRoot, file).split(path.sep).join('/'))) {
      state.errors.push(`Test files must live under test/: ${file}`);
    }
  }
  for (const [file, info] of modules) {
    if (info.diagnostics.length) {
      state.errors.push(`Cannot parse source: ${file}`);
    }
    if (route.test(file) && info.directives.includes('use client')) {
      state.errors.push(`App Router page/layout must remain a Server Component: ${file}`);
    }
    if (serverAppEntry.test(file) && info.directives.includes('use client')) {
      state.errors.push(`Server-only route entry must remain server-rendered: ${file}`);
    }
    if (
      nativePage.test(path.relative(root, file).split(path.sep).join('/')) ||
      file === path.join(sourceRoot, 'proxy.dev.ts')
    ) {
      routes.push(file);
      if (info.directives.includes('use client')) {
        state.errors.push(`Native entry must remain server-rendered: ${file}`);
      }
    }
    checkTestImports(file, state);
    if (info.directives.includes('use client')) {
      traceImports(file, 'client', state);
    }
  }
  for (const file of routes) {
    traceImports(path.resolve(file), 'server', state);
  }
  return state.errors;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const errors = checkSourceBoundaries();
  for (const error of errors) {
    console.error(error);
  }
  if (errors.length) {
    process.exitCode = 1;
  }
}
