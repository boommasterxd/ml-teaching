# Continuous integration

The `CI` workflow validates pull requests targeting `main` or `bachelor-thesis`
against GitHub's simulated merge commit. Both branches use the same required
checks: `CI`, `gitleaks` and `Validate PR Title`. CI uses the supported Node.js
`26.x` major with `check-latest: true` and installs the lockfile with `npm ci --no-audit`.

## Check selection

The dependency-free planner reads the complete merge-base-to-head Git diff, including
both rename endpoints and deletions. It narrows the selection only when the head is
up to date and the simulated merge tree matches it. The plan records the base, head
and merge revisions. Consumers require the current checkout and event revisions.

| Complete changed scope                                                                                               | Selected work                                             |
| -------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| Regular Markdown files under root `docs/` only                                                                       | Successful final gate on Slim                             |
| Local Lighthouse scripts or the Dependabot schedule, optionally with docs                                            | Quality, production audit and build                       |
| Known learning, training or architecture modules, or core test files                                                 | Quality, production audit, build and affected core groups |
| Shared inputs, unclassified fixtures or configuration, test deletions, dependencies, empty diffs or uncertain impact | Quality, production audit, build and all core groups      |

The affected groups accumulate across the diff. New and modified unit test files
select their own group. Changes to `test/e2e/training.spec.ts`,
`test/e2e/q-learning.spec.ts` or `test/e2e/delivery.spec.ts` select the matching
group. The explicit source mapping
in the [planner](../.github/scripts/plan-ci.ts) covers the quiz data and logic
(`learning`) plus owned image import, model embedding and consent storage modules
(`training` and `training-browser`). Changes to `scripts/architecture.ts` or
`scripts/check-source-boundaries.ts` select `tooling`. Cache lifecycle modules and their
private fixture select `cache`, and the Dependabot policy and its evaluator select
`dependabot`. The synthetic model fixture selects only `training-browser`.
Workflow edits and automation entrypoints still select the full suite.
A shared or unclassified input selects the
full suite. Only the standalone Lighthouse scripts and Dependabot schedule are
allowlisted for code-bearing changes without test impact. The docs-only path uses
the same Markdown predicate as the Vercel build filter.

| Group                | Critical outcomes                                                                                                                         |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `learning`           | Quiz feedback, nearest-neighbor voting, Q-learning movement, program limits and worker isolation                                          |
| `training`           | Bounded local image import, consent expiry and revocation, safe camera, model and tensor disposal                                         |
| `training-browser`   | Consent before any model or camera access, local training and prediction, cleanup on withdrawal and actual back-forward cache restoration |
| `q-learning-browser` | Local Blockly interaction and worker execution under CSP, goal completion and learned values across attempts                              |
| `delivery`           | Strict policy and cache headers on native HTTP responses, including errors and navigation payloads                                        |
| `tooling`            | Revision-bound CI and release decisions, source boundaries and CSP integrity                                                              |
| `cache`              | Safe cache retirement and recovery                                                                                                        |
| `dependabot`         | Eligibility for automated dependency updates                                                                                              |

Selection and the final result gate use `ubuntu-slim`, as does Gitleaks. The
planner and Gitleaks evidence lookup share a dependency-free local action. Its JavaScript
entry point loads TypeScript directly with the runner's Node 24 action runtime.
Neither job installs Node or restores
packages. Substantive jobs retain the project Node 26 setup. Two standard runners work in parallel. One runs quality
checks and selected unit tests, the other builds and runs selected browser tests.
The docs-only and verified-revision paths skip both jobs.
CI and Gitleaks group code and base-change runs by PR number. GitHub cancels an
in-progress run or replaces a pending run in the same
group when another run arrives. GitHub schedules by concurrency queue arrival,
which can differ from revision order. Required checks still apply to the current
revision. PR edits without a base change use a separate group for each simulated
merge revision, allowing a running check to finish. Explicit PR reruns use their
original run ID in a separate group and require fresh checks. A partial rerun
cannot approve a reuse plan from the first attempt. Manual Gitleaks scans use a separate
group per ref and supersede earlier manual scans on that ref.
The unconditional final `CI` check requires successful planning and the exact
result expected from each substantive job. Invalid or stale plans, test failures,
cancellations and unexpected skips fail.
Before publishing outputs, the planner checks the simulated merge checkout and
both parents, validates the complete plan and restricts reuse to eligible edits.
It binds the serialized plan, mode and work selection to the PR number and all
three revisions. The final job needs no repository permissions, checkout or Node
setup. Bash compares that binding with the event and job outputs, rejects reuse
on reruns and allows a revision marker only after both results match the mode.
After an edit limited to the title or description, CI and Gitleaks can each reuse
a successful result from the same repository, pull request, workflow and target
branch for the exact base, head and simulated merge revisions. The required job must contain
a successful verification step less than seven days old for those revisions, and
the workflow must still report the same successful attempt. A metadata run that
completed the regular checks can supply that proof. A reuse step does not extend
that window. Multiple successful verification or reuse markers make the attempt
ambiguous.

A metadata run can wait for an active code run for the exact pull request and
revision set. The first eligible attempt reads evidence through the GitHub
Actions API with a read-only job token. Active code runs are checked every five
seconds for up to four minutes for CI (55 requests) or one minute for Gitleaks
(17 requests), including verification requests.
Metadata runs in the same revision group may be queued behind each other, so a
metadata run never waits for another.
A missing match gets a short initial retry. Missing, failed, expired or unavailable
evidence, including expiry of the lookup budget, falls back to ordinary check
selection or scanning. Changes to the base run the regular checks.

## Dependency cache lifecycle

Each substantive PR job restores only npm's `_cacache` content store.
`.github/scripts/cache.ts` computes the same install-input digest for PR jobs,
the producer and reconciliation from `.npmrc`, `package.json` and `package-lock.json`.
The `mlteaching-npm-v1-` prefix retains Linux x64, Node.js 26 and the active npm
major. Older keys with the same compatible prefix can still supply downloaded
packages. Every consuming job runs `npm ci --no-audit`, including on a cold cache.
PR jobs never save caches, and installed `node_modules`, build output and browser
profiles are not cached.

The separate `Dependency cache` workflow runs on trusted `main` when install
inputs or cache producer and lifecycle configuration change. Its manual entry
point also requires `main`. Changes confined to the PR CI workflow do not trigger
warming. An exact native hit reuses the immutable store without an install.
On a miss, the producer restores a compatible fallback when available and
installs locked dependencies. The producer publishes a receipt for later recovery,
including on exact hits. A separate cleanup job requires a successful warmup,
a native miss or fallback, a successful save step and a new nonempty exact
`main` cache in the API inventory. The save action can report success without
writing. Cleanup independently verifies creation within the successful warmup
job's time window before processing any candidates. Exact hits and unconfirmed
writes do not schedule cleanup.
Cache availability does not establish a hit-rate or duration improvement.

The `Dependency cache reconciliation` workflow checks the exact key daily at 11:23 UTC
without downloading the cache. It confirms an apparent miss against the current
`main` revision and cache inventory before dispatching the trusted producer. This
independent fallback also covers missed dispatches after a token-authored merge.

`.github/cache-policy.json` declares the managed family, producer and input
boundaries. Both cleanup jobs check out the trusted event SHA without persisting
credentials and require that checkout to match the live default branch. The local
cache action uses the runner's Node 24 action runtime for dependency-free
administration. Project checks, cache key calculation and installs keep Node 26.

Only completion of the permissionless `PR closed` signal wakes `Cache lifecycle`,
regardless of conclusion. Its concurrency group coalesces pending runs without
interrupting active cleanup. Each run considers all cached PR refs, so a later
close can recover work deferred by active consumers or a superseded signal.
Ordinary CI, scanner and producer completions do not trigger retries. There is
no cleanup schedule. Deferred caches may remain until another eligible run
or provider eviction.

After checking the source and complete cache inventory, a non-producer run
returns early if there are no PR refs, possible managed or CodeQL generation
pairs, or applicable retired prefixes. This only rules out work. A possible
candidate still needs all live checks. Cleanup uses live PR state, verifies
replacement receipts and active runs, reads and validates the returned inventory pages,
and refreshes the inventory, active runs and trusted branch identity before
deletion. Each run deletes up to 100 revalidated cache IDs and checks the
inventory again to confirm their removal.
Inventory checks require complete counts and unique identities. A count mismatch
allows up to two fresh, fully paginated reads after short delays. Malformed pages,
duplicate identities or a persistent count mismatch stop the affected cleanup.
Deletions run once per eligible cache ID. Count mismatch errors name the inventory
type. Diagnostics omit the underlying command and response.
After pull request cache cleanup, each group of up to 20 default-branch cache
deletions rechecks the cache inventory, replacement provenance, active workflow
runs and current default-branch revision.

For large inventories, the GitHub workflow run number rotates the window of
identities checked. Planning verifies up to 100 distinct pull requests and 25
CodeQL runs. Before deletion, cleanup rechecks up to 100
pull request cache candidates. The summary counts deferred candidates separately
from unverified pull request identities and CodeQL runs. Later lifecycle events
plan from the current inventory and apply the same safeguards.

PR closures can resume deferred main rotation using
a verified producer receipt. Recovery queries each approved producer workflow
directly so other workflow runs cannot displace eligible receipts from the bounded
search. It selects the newest producer and checks that its inputs are unchanged
before using a receipt from an ancestor. It verifies the producer's terminal
attempt, its unique successful warmup job and the receipt's repository, branch,
revision and attempt. A failed producer workflow can supply the receipt if the
subsequent cache cleanup was its only failed job. A newer unverified producer
prevents reuse of earlier receipts. An expired npm receipt leaves the npm
generations in place while independently verified closed-PR and CodeQL cleanup can
proceed.
For main rotation, the active lifecycle workflow
can proceed past queued or pending runs with the same verified GitHub workflow
identity because the shared concurrency group serializes them. Other active runs
still block main rotation. PR cache checks consider all associated active runs.
Unknown legacy families have no automatic retirement mapping. The provider's
existing seven-day inactivity eviction and 10 GB repository limit remain unchanged.

PR cache configuration, restore and summary steps are optional; their failures
never suppress `npm ci`. Per-job summaries distinguish exact and compatible
restores, errors and unknown outcomes. A restore without a matched key is unknown,
even when the action reports success. After trusted `main` seeding,
the observation target is at least 95% confirmed restores over a rolling 30 days
of eligible PR install opportunities with unchanged compatible inputs. Exact and
compatible restores count as successes; error and unknown outcomes remain
in the denominator. Initial and dependency-changing installs are tracked separately.
This is a target, not a measured hit rate; retention and capacity remain unchanged
pending workload evidence, without a separate keepalive job or a paid increase.

The lifecycle engine in `.github/scripts/cache-lifecycle/` is based on the
GitHub plugin template with its upstream type declarations. It retains the local inventory, batching and recovery safeguards. Cleanup manages npm caches and
superseded CodeQL overlay database caches. A CodeQL replacement must be nonempty
and tied to a successful default-setup `Push on main` run at the current `main`
revision. Cleanup compares only caches in the same family, branch and cache
version. The local `.github/scripts/cache.ts` adapter uses the strict TypeScript
project. `tsconfig.cache-lifecycle.json` typechecks the cache and Dependabot CommonJS
runtimes with `checkJs`. Knip includes both in dead-code discovery. The runtime and adapter
retain the same file, function, complexity and duplication gates.

## Local interfaces and limits

`npm run ci:quality` runs formatting, type-aware Oxlint, Next.js route type generation and
TypeScript, source boundaries, file limits, Knip, duplication and the production
dependency audit. `npm run ci` also runs the full unit suite. These checks remain
available individually in `package.json`. The production audit blocks high/critical production vulnerabilities
and audit execution failures; development dependencies remain installed. Before an
authorized integration, run the separate local `npm run audit`. It includes
development dependencies and reports findings at all severities. High and critical
findings cause a nonzero exit status. Review development-only findings as well.
The blocking typecheck also checks the Next.js configuration and hash-CSP build
tooling as JavaScript through `tsconfig.build-tooling.json`.

Application code, own tooling, root configurations and tests require at most
100 lines per function, 500 lines per source file including CSS,
cyclomatic complexity 20, cognitive complexity 25, six parameters and nesting depth
four. Declarative callbacks passed directly to an imported Vitest `describe` are
exempt from function length only: their size groups separate test cases. Individual
test callbacks, nested helpers and lifecycle hooks retain the same limits. The
local Oxlint rule counts token-bearing lines and checks the lexical binding of
the suite import. Fixtures cover aliases, shadowing and nested callbacks.

Duplication covers application source, tests, own tooling and declared root
configurations; it may not exceed 5% with a minimum matching token length of 50. Inline
lint configuration cannot suppress the architecture rules.

Own CI, boundary, quality and Lighthouse scripts are TypeScript, included in the
strict typecheck and executed with native type stripping on Node.js 26 or, for
the PR action, the bundled Node.js 24 runtime.
Root configurations also enter lint, size and duplication checks. `.npmrc` enforces
the approved engine range for npm operations.

Upstream skills under `.agents/` are vendored tooling documentation and do not enter
application lint or formatting. The registry's
`src/components/animate-ui/icons/smartphone.tsx` retains its static SVG geometry with
an exact-file exception to function length only; the other lint and security rules
still apply. Duplication excludes only the official generated registry icons under
`src/components/animate-ui/icons/`: repeated SVG/motion scaffolding belongs to that
upstream implementation. Handwritten adapters and application components retain
the 5% duplication limit. React Compiler is disabled. Only the TanStack Virtual call site in
`src/components/ImageGalleryRows.tsx` is exempt from `react/incompatible-library`. Hook ordering and dependency rules remain enforced. Knip checks
exports in the CSP runtime, including the nonce-policy module used by the
development Proxy.

The blocking `npm run check:boundaries` step in `ci:quality` analyzes all of
`src/` with dependency-cruiser, independently of Oxlint. The
[architecture rules](../scripts/architecture.ts) reject cycles and layer
violations, including type-only dependencies. An empty graph, a missing source
module or a missing literal import fails the check. The inventory comes from
the filesystem, including files unreachable from routes. See the
[compiler decision](decisions/oxlint-typescript.md) for parser isolation.

The [Next.js checks](../scripts/check-source-boundaries.ts) discover root and nested App Router
`page`/`layout` modules. They remain Server Components. Native metadata/API entries
and the static Pages Router error bridge are additional server roots. Ordinary
helpers are not independently classified as server code. Oxc checks source syntax, directives
and runtime import forms against the resolved graph. This distinguishes erased
types from runtime edges even for mixed declarations. The server traversal follows
runtime imports, re-exports and literal dynamic imports with `tsconfig.json`
aliases, stops at explicit client boundaries and rejects browser ML imports.
The client traversal rejects transitive server-only imports. Type-only
imports do not load runtime modules. Syntax errors, unresolved local aliases and
computed imports along traced paths fail the gate.
Tests live under `test/unit/` and `test/e2e/`. Test files under `src/`, application
imports from `test/` (including type-only imports), and application runtime imports
of local modules outside `src/` fail the boundary gate. Native root configuration
and the vendored CSP adapter remain outside the application import tree. The
development-only CSP Proxy has an exact exception for its imports of
`csp.config.mjs` and `csp/runtime/policy.mjs`; application and client imports of
that Proxy remain forbidden.

`npm run build` uses the native Next.js build and its CSP verification hooks.
Both jobs validate the same plan and install independently. The quality job runs
`npm run ci:quality` alongside selected Vitest projects with at most two Vitest
workers. It requires both exit codes to be zero and terminates active process
groups on cancellation. Route type generation and test reports use separate
temporary directories. The build job prepares
Chromium, when selected, alongside the single build and requires both to succeed
before starting Playwright. With training or Q-learning browser tests selected,
Playwright uses two workers
and schedules independent cases from the same file concurrently. They share one
production server and use separate browser contexts, synthetic camera streams
and model routes. Delivery-only runs keep one worker and need no browser.
Vitest and Playwright use native project or file filters for affected groups. Each group
must report at least one passing test. Skipped or failed core tests fail the job.
The full fallback runs both commands without selection filters. Local
`npm test` and `npm run test:e2e` discover the full suites with or without
`CI=true`; Playwright starts the native production server.

The browser training group uses the lockfile-matched full Chromium in headless mode.
The separate Headless Shell cannot restore a real document from the back-forward
cache in this setup. The job installs only full Chromium when training or Q-learning browser tests
are selected. Playwright's host
dependency validation and successful execution remain blocking.

## Security automation and release boundary

The required `gitleaks` check scans the checked-out tree and the complete introduced
Git range for PRs. A manual scan additionally covers all available history. Its exact
version and archive checksum live in `.github/gitleaks-version.json`. PR scans use
the base revision's manifest and policy, preserve default scanner rules and do not
accept PR-controlled ignore fingerprints.

`Update gitleaks version` checks for a new release monthly on the default branch
and proposes a manifest-only PR from `chore/gitleaks-<version>`. If the update
fails after pushing the branch, run the updater again on `main`. It leaves an open
matching PR in place and reuses an existing branch only after verifying that its
single change matches the expected version and upstream Linux archive checksum.
If the rerun still fails, inspect the PR and branch before taking manual action.
Open a missing PR from the existing branch only after verifying that its diff is
limited to the manifest and that the version and checksum match the upstream
release. If the branch differs, resolve the discrepancy before using it.

The regular `pull_request` trigger continues to run the required scanner check.
For PRs opened by the updater, GitHub places the resulting workflow runs in an
approval-required state because the updater uses `GITHUB_TOKEN`. The required
checks still gate the merge. [GitHub token behavior](https://docs.github.com/en/actions/concepts/security/github_token#when-github_token-triggers-workflow-runs)

GitHub Secret Scanning, repository push protection and CodeQL default setup are
enabled alongside the required Gitleaks check. Secret Scanning detects supported
secrets on GitHub, and push protection blocks supported secrets during pushes. The
[visibility decision](decisions/public-repository-visibility.md) records the
maintainer's decision to keep the repository public.

`Validate PR Title` checks Conventional Commit titles with the intentional Dependabot
actor exception.

## Dependabot updates

Both root ecosystems run weekly on Monday at 02:00 Europe/Berlin. The first
matching version group wins. Keep the npm `routine` patterns in
[Dependabot configuration](../.github/dependabot.yml) aligned with the explicit
library list in the [merge policy](../.github/dependabot-policy.json).
Remaining minor and patch updates share a review group per ecosystem, including
build tools (including the CSP parser `parse5`), runtime and ML packages,
current pre-1.0 packages and new names.
Majors have separate review groups. Security updates remain independent.
All GitHub Actions currently require manual integration. Future approval requires
individual action names including subpaths and exact workflow paths. The guard
accepts only complete pin changes with both SHAs verified against upstream
version tags and an increasing stable version within the same major.

After successful PR CI, the read-only guard checks one verified GitHub-signed
Dependabot commit on a same-repository branch targeting `main`. Only modified
root npm manifest and lock files qualify. Every signed update must be a permitted
stable patch or minor (patch only before 1.0), including development and security
updates. Unlisted transitive updates need review. Group names grant no authority. The jobs run trusted default-branch
code without PR checkout, PR artifacts, dependency installation or caches.

After a two-minute review window the isolated merge job repeats inspection.
It verifies the CI attempt and simulated merge revision, strict branch rules,
required GitHub Actions results and clean merge state. Discussion, reactions,
review requests, uncertain evidence or a stale revision defer integration.
A late check alone does not restart this workflow. The job requests a direct protected squash for that exact head and verifies the
result. It never schedules a future merge. A separate Actions-write job dispatches
only the existing npm producer on `main` after a confirmed npm squash because
token-authored merges can suppress push and close events.

## Repository controls

The active GitHub rules require `CI`, `gitleaks` and `Validate PR Title`, enforce an
up-to-date branch and allow only squash integration. GitHub defaults to the
commit title for a single-commit squash merge and the pull request title for a
multi-commit squash merge. Actions policy requires full commit-SHA pinning. The
fork workflow approval policy is `all_external_contributors`. Approved fork
pull request workflows run with a read-only token and without repository secrets.
Repository Projects are disabled. These are saved provider controls; workflow
files alone do not activate them. Merging and publication still require explicit
authorization.
GitHub does not deploy or repeat application CI automatically after merging.
Vercel builds Production from eligible Git commits on `main`. Previews are
created manually through the Vercel CLI or REST API with explicit authorization.
Manual deployments, promotions and provider configuration require their own
authorization. See [the deployment guide](deployment.md).
