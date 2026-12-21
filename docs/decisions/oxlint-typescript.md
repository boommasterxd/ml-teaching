# Native Oxlint and TypeScript 7

Use the TypeScript 7 CLI for type checking, including Next.js generated route types.
Resolve the executable from the installed TypeScript package for every project.
An npm alias can also expose a binary named `tsc`, so a bare executable name
does not guarantee the selected compiler.

Use dependency-cruiser 18.9.1 with the native TypeScript 7.1 compiler API for
module resolution and architecture rules. The analyzer and type checks use the
same compiler installation. Run `npm run check:boundaries` to check the complete
source graph, including type-only dependencies and independent modules.

Run Oxlint directly with type-aware analysis. Its native React, accessibility,
Next.js and TypeScript rules cover application code. The complexity plugin enforces
both cognitive and cyclomatic limits. The local test rule checks executable lines
against the same function limit while identifying suite callbacks by their lexical
binding. Keep the fixtures in the [CI checks](../ci.md) when updating the plugins.

React Compiler is disabled. Only the TanStack Virtual adapter in
`src/components/ImageGalleryRows.tsx` is exempt from the compiler compatibility
advisory. Hook order and dependency checks still apply.
