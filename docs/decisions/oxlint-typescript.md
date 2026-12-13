# Native Oxlint and TypeScript 7

Use the TypeScript 7 CLI for type checking, including Next.js generated route types.
Resolve the executable relative to the installed package. The build and tooling use
one compiler major. Source boundaries need syntax and module resolution, so they use
Oxc's parser and resolver without loading a legacy TypeScript compiler API.

Run Oxlint directly with type-aware analysis. Its native React, accessibility,
Next.js and TypeScript rules cover application code. The complexity plugin enforces
both cognitive and cyclomatic limits. The local test rule checks executable lines
against the same function limit while identifying suite callbacks by their lexical
binding. Keep the fixtures in the [CI checks](../ci.md) when updating the plugins.

React Compiler is disabled. Only the TanStack Virtual adapter in
`src/components/ImageGalleryRows.tsx` is exempt from the compiler compatibility
advisory. Hook order and dependency checks still apply.
