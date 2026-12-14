# Native Oxlint and TypeScript 7

Use the TypeScript 7 CLI for type checking, including Next.js generated route types.
Resolve the executable from the installed TypeScript package for every project.
An npm alias can also expose a binary named `tsc`, so a bare executable name
does not guarantee the selected compiler.

Use dependency-cruiser for module resolution and architecture rules. Version
18.9.1 cannot analyze TypeScript 7.0 through its compiler API. During analyzer
initialization only, a Node resolution hook directs dependency-cruiser's
TypeScript manifest and API requests to the `typescript-cruiser` development
alias (TypeScript 6). The hook is removed before analysis. The application,
Next.js build and type checks use TypeScript 7. Run `npm run check:boundaries`
to include this setup. The standalone analyzer CLI does not load it.

Remove the alias and hook when stable TypeScript 7.1 or later and the installed
analyzer pass the graph, type-only edge and boundary checks together.
Track the switch in [issue #205](https://github.com/boommasterxd/ml-teaching/issues/205).

Run Oxlint directly with type-aware analysis. Its native React, accessibility,
Next.js and TypeScript rules cover application code. The complexity plugin enforces
both cognitive and cyclomatic limits. The local test rule checks executable lines
against the same function limit while identifying suite callbacks by their lexical
binding. Keep the fixtures in the [CI checks](../ci.md) when updating the plugins.

React Compiler is disabled. Only the TanStack Virtual adapter in
`src/components/ImageGalleryRows.tsx` is exempt from the compiler compatibility
advisory. Hook order and dependency checks still apply.
