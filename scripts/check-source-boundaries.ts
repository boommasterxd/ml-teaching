import { type Expression, Visitor, parseSync } from 'oxc-parser';
import { readFileSync, readdirSync } from 'node:fs';
import type { IModule } from 'dependency-cruiser';
import { analyzeSources } from './architecture.ts';
import path from 'node:path';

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
    const file = path.posix.join(directory, entry.name);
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
  // Keep the source-level runtime distinction. The analyzer can label a
  // default import combined with named type imports as entirely type-only.
  const imports = new Set<string>();
  const allImports: string[] = [];
  const unresolvedImports: string[] = [];
  function record(specifier: string, runtime: boolean) {
    allImports.push(specifier);
    if (runtime) {
      imports.add(specifier);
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

const proxy = 'src/proxy.dev.ts';
const proxyTargets = new Set(['csp.config.mjs', 'csp/runtime/policy.mjs']);

function inspectSource(file: string, errors: string[]) {
  const info = parseModule(file, readFileSync(file, 'utf8'));
  const client = info.directives.includes('use client');
  const native = nativePage.test(file) || file === proxy;
  if (info.diagnostics.length) {
    errors.push(`Cannot parse source: ${file}`);
  }
  if (client && route.test(file)) {
    errors.push(`App Router page/layout must remain a Server Component: ${file}`);
  }
  if (client && serverAppEntry.test(file)) {
    errors.push(`Server-only route entry must remain server-rendered: ${file}`);
  }
  if (client && native) {
    errors.push(`Native entry must remain server-rendered: ${file}`);
  }
  return { ...info, client, server: native || appEntry.test(file) };
}

function checkEdges(module: IModule, info: ReturnType<typeof inspectSource>, errors: string[]) {
  const { source, dependencies } = module;
  const targets = new Map(dependencies.map((edge) => [(edge.protocol ?? '') + edge.module, edge]));
  for (const specifier of info.allImports) {
    if (!targets.has(specifier)) {
      errors.push(`Missing dependency: ${source} -> ${specifier}`);
    }
  }
  const runtime: string[] = [];
  for (const specifier of info.imports) {
    const edge = targets.get(specifier);
    if (!edge || edge.coreModule || edge.couldNotResolve) {
      continue;
    }
    const target = edge.resolved;
    if (target.startsWith('src/')) {
      runtime.push(target);
    } else if (
      !target.split('/').includes('node_modules') &&
      !(source === proxy && proxyTargets.has(target))
    ) {
      errors.push(`Application imports local module outside src: ${source} -> ${target}`);
    }
  }
  return runtime;
}

type Source = ReturnType<typeof inspectSource> & { runtime: string[] };

// Reachability depends on directives and runtime edges at every step. A server
// traversal stops at a client boundary even when another route shares its helpers.
function checkContext(
  modules: Map<string, Source>,
  context: 'server' | 'client',
  errors: string[],
) {
  const visited = new Set<string>();
  function visit(file: string, chain: string[]) {
    const info = modules.get(file);
    if (!info || visited.has(file) || (context === 'server' && info.client)) {
      return;
    }
    visited.add(file);
    const trace = [...chain, file];
    if (context === 'client' && (info.imports.has('server-only') || serverPath.test(file))) {
      errors.push(`Client imports server code: ${trace.join(' -> ')}`);
    }
    for (const expression of info.unresolvedImports) {
      errors.push(`Cannot verify computed ${context} import in ${file}: ${expression}`);
    }
    if (context === 'server') {
      for (const specifier of info.imports) {
        if (browserMl.test(specifier) || specifier === 'client-only') {
          errors.push(`Server imports browser code: ${[...trace, specifier].join(' -> ')}`);
        }
      }
    }
    for (const target of info.runtime) {
      visit(target, trace);
    }
  }
  for (const [file, info] of modules) {
    if (info[context]) {
      visit(file, []);
    }
  }
}

async function checkSourceBoundaries() {
  const files = listFiles('src');
  const graph = await analyzeSources();
  const analyzed = new Map(graph.modules.map((module) => [module.source, module]));
  const errors = graph.summary.violations.map(
    ({ rule, from, to }) => `${rule.name}: ${from} -> ${to}`,
  );
  const modules = new Map<string, Source>();
  if (!files.some((file) => route.test(file))) {
    errors.push('No App Router pages/layouts discovered.');
  }
  for (const file of files) {
    if (testSource.test(file)) {
      errors.push(`Test files must live under test/: ${file}`);
    }
    if (!code.test(file)) {
      continue;
    }
    const analyzedModule = analyzed.get(file);
    if (!analyzedModule || analyzedModule.couldNotResolve || analyzedModule.matchesDoNotFollow) {
      errors.push(`Missing dependency-cruiser module: ${file}`);
      continue;
    }
    const info = inspectSource(file, errors);
    modules.set(file, { ...info, runtime: checkEdges(analyzedModule, info, errors) });
  }
  checkContext(modules, 'client', errors);
  checkContext(modules, 'server', errors);
  for (const error of errors) {
    console.error(error);
  }
  if (errors.length) {
    process.exitCode = 1;
  } else {
    console.log(`dependency-cruiser checked ${modules.size} source modules.`);
  }
}

await checkSourceBoundaries();
