# Upstreams

Every external spec, format and platform mcp-tool-rugpull-gate depends on, what the code assumes
about each, and where to check whether that assumption still holds. The biweekly
**MCP-Tool-Rugpull-Gate Upstream Check** routine (`upstream/auto-*` PRs) works from this file.
Keep it current by hand too: a new assumption about an outside format is a new row.

The tool is offline by design: it makes no network call, so there is no API or SDK upstream.
What it reads is a saved MCP `tools/list` response, and a drift in that shape is the one that
can turn a right answer into a wrong "unchanged".

**Last checked** is filled in by the routine, and only with a date it actually read the
source. `—` means never checked.

## Formats it reads and writes

| Upstream | What the code assumes | Code | Check at | Last checked |
|:---|:---|:---|:---|:---|
| **MCP `tools/list` result** | A saved response is the JSON-RPC response, its `result`, or `{"tools": [...]}`. Each tool has `name`, and optionally `title`, `description`, `inputSchema`, `outputSchema`, `annotations`. A set `nextCursor` means one page of a paginated list: the input is refused and the user is told to merge every page | `src/canonical.ts`, `src/cli.ts` | modelcontextprotocol.io/specification (Server › Tools, the latest revision and its changelog) | 2026-12-30 |
| **MCP tool annotations** | `readOnlyHint`, `destructiveHint`, `idempotentHint` and `openWorldHint`, with the spec's defaults for an unset hint (readOnlyHint false, destructiveHint true, idempotentHint false, openWorldHint true; the code cites 2025-06-18; the 2026-07-28 schema has the same four hints and defaults). A new annotation or a changed default would change what "flipped" means | `src/risk.ts` | modelcontextprotocol.io/specification (Server › Tools › Tool annotations) and its schema reference | 2026-12-30 |
| **JSON Schema 2020-12 in `inputSchema`** (MCP 2026-07-28, SEP-2106) | The `SUBSCHEMAS` table lists every keyword that holds a subschema except `propertyNames` (it constrains names, it declares none), plus the older drafts' `definitions`, `dependencies` and `additionalItems`; `REFS` lists the reference keywords. A keyword missing from them can declare a property the risk rules don't see | `src/schema.ts` | json-schema.org/draft/2020-12 (core and applicator vocabularies) and the MCP changelog's schema dialect | 2026-12-30 |
| **leanproxy PR 352 hashed field set** (`mmornati/leanproxy-mcp`, `pkg/toolpin/canonical.go`) | The lock hashes name, title, description, `inputSchema`, `outputSchema` and annotations, keys sorted, an absent, `null` or empty top-level field dropped. The lock format is a one-way door: a change to this set is a `lockVersion` change | `src/canonical.ts`, `src/lockfile.ts` | the leanproxy repo's PR 352 and whatever field set its tool hashing uses now | 2026-12-30 |
| **leanproxy pin file** (`mmornati/leanproxy-mcp`, `pkg/toolpin/store.go`, `FileVersion` 1) | `import` reads `{"version": 1, "servers": {"<id>": {"tools": {"<name>": {"hash", "definition", "pending", "removed_at", ...}}}}}`: `hash` and `definition` are the approved pin (the same canonical form and hash as ours), a tool with no `hash` was never approved, and `pending` is never imported. Any other `version` is refused. `tests/fixtures/leanproxy-pins.json` was written by leanproxy's own canonical code and types at `93fd34b` | `src/leanproxy.ts`, `tests/import.test.ts` | `pkg/toolpin/store.go` (`FileVersion`, `ToolPin`) and `canonical.go` on leanproxy's `main` | 2026-12-30 |
| **Agent inventory schema v0.1** (org format) | `schemas/agent-inventory.schema.json` is a vendored copy of the published schema; `check --format inventory` output validates against it, with the server as an identity and each risk reason as a `rugpull-gate/<rule>` finding, extras only under `x` | `schemas/agent-inventory.schema.json`, `src/inventory.ts` (`SCHEMA_ID`), `scripts/validate-inventory.ts` | ai-automation-tools.dev/schemas/agent-inventory/v0.1.json compared with the vendored file; a v0.2 would be a deliberate migration | 2026-12-30 |
| **SARIF 2.1.0 and GitHub code scanning** | `schemas/sarif-2.1.0.schema.json` is the OASIS errata01 schema (draft-04; the validator renames its `id` to `$id` for Ajv). `check --format sarif` validates against it, and GitHub's extra needs hold: a driver name, and on every result a `ruleId`, `message.text` and a file location with `startLine`. `security-severity` on each rule sets GitHub's high/medium/low band | `src/sarif.ts` (`SARIF_SCHEMA`), `scripts/validate-sarif.ts` | docs.oasis-open.org/sarif/sarif/v2.1.0 ; docs.github.com/en/code-security/code-scanning (SARIF support for code scanning) | 2026-12-30 |

## Toolchain and platform

| Upstream | What the code assumes | Code | Check at | Last checked |
|:---|:---|:---|:---|:---|
| **Node.js** | `engines.node: ">=22.18"`: running `.ts` files directly (type stripping on by default) is what lets scripts and tests skip a compile step; CI and the Pages workflow use Node 22. Node 22 is in maintenance and reaches end of life 2027-04-30; 24 is in maintenance since 2026-10-20 with EOL 2028-04-30 and 26 is LTS since 2026-10-28 (schedule.json, read 2026-12-30) | `package.json`, `.github/workflows/ci.yml`, `.github/workflows/pages.yml` | nodejs.org/en/about/previous-releases (EOL dates); raw.githubusercontent.com/nodejs/Release/main/schedule.json | 2026-12-30 |
| **TypeScript and typescript-eslint** | TypeScript is pinned `~6.0` because `typescript-eslint` does not yet support 7.x; `erasableSyntaxOnly` and `rewriteRelativeImportExtensions` are on. Dependabot ignores majors, so this is the check that notices when typescript-eslint supports 7 | `package.json`, `tsconfig.json`, `tsconfig.build.json`, `eslint.config.js` | github.com/typescript-eslint/typescript-eslint/releases (supported TypeScript range); devblogs.microsoft.com/typescript | 2026-12-30 |
| **Web Crypto** (`globalThis.crypto.subtle`) | The core hashes with SHA-256 through Web Crypto, so the same module runs in Node and in the browser demo | `src/canonical.ts` (the demo reaches it through the compiled core) | developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto (browser support) | 2026-12-30 |
| **ESLint 9 and Ajv 8** (dev only; ESLint 9 has been end of life since 2026-08-06, eslint.org/version-support, and the move to 10 is on the roadmap) | Flat config with `typescript-eslint` recommended; Ajv with `ajv-formats` validates the inventory output in a test and in CI. Majors are the upstream check's to flag | `eslint.config.js`, `tests/`, `scripts/validate-inventory.ts` | github.com/eslint/eslint/releases ; github.com/ajv-validator/ajv/releases | 2026-12-30 |
| **GitHub Pages (workflow deploy)** | Build type `workflow`: `pages.yml` builds `_site/`, stamps the commit into `<meta name="build">` and deploys; the suite repo's custom domain is `mcp-toolkit-demo.ai-automation-tools.dev`, with this demo under `/mcp-tool-rugpull-gate/` (set in the repo's Pages settings, so no `CNAME` file here); every page path is relative | `.github/workflows/pages.yml`, `scripts/build-site.ts`, `site/index.html` | docs.github.com/en/pages ; github.blog/changelog (Pages) | 2026-12-30 |
| **GitHub Actions** | the workflows use `actions/checkout@v7`, `actions/setup-node@v7`, `actions/upload-pages-artifact@v5`, `actions/deploy-pages@v5` (the current majors); the runners `ubuntu-latest` and `windows-latest`. `action.yml` is a composite Action on `actions/setup-node@v7` (Node 22, `package-manager-cache: false`; needs runner v2.327.1 or later) and `bash`; the docs page's example uploads with `github/codeql-action/upload-sarif@v4` | `.github/workflows/ci.yml`, `.github/workflows/pages.yml`, `action.yml` | github.com/actions/checkout/releases ; github.com/actions/setup-node/releases ; github.com/actions/upload-pages-artifact/releases ; github.com/actions/deploy-pages/releases ; github.com/actions/runner-images (image changes) | 2026-12-30 |

## Competing tools (the wedge)

| Upstream | What the code assumes | Code | Check at | Last checked |
|:---|:---|:---|:---|:---|
| **Snyk agent-scan, Pipelock** | As of the 2026-11 gate check (re-read 2026-12-30 against Snyk agent-scan v0.7.5 and Pipelock v3.9.0: no change) neither does both of: hashing annotations and showing a reviewer a readable per-field diff. The README and roadmap lean on that. If one starts to, flag it for the owner; do not change the product | `docs/reports/2026-gate-check.md`, `README.md` | the two tools' repos and release notes | 2026-12-30 |

## Framework majors

Majors only: a patch or minor bump is Dependabot's job and never makes this table wrong. The
exact ranges are in `package.json`. *Latest* is the npm registry's on the *Last checked* date.

| Upstream | Major in `package.json` | Latest | Check at | Last checked |
|:---|:---|:---|:---|:---|
| TypeScript | 6.0 (`~`, minor pinned) | 7.1.2 | devblogs.microsoft.com/typescript | 2026-12-30 |
| typescript-eslint | 8 | 8.79.0 | github.com/typescript-eslint/typescript-eslint/releases | 2026-12-30 |
| ESLint, @eslint/js | 9 | 10.17.0, 10.0.1 | github.com/eslint/eslint/releases | 2026-12-30 |
| ajv, ajv-formats | 8, 3 | 8.21.0, 3.0.1 | each package's GitHub releases | 2026-12-30 |
| @types/node | 22 | 26.6.12 | npmjs.com/package/@types/node | 2026-12-30 |

Flag breaking majors, EOL runtimes, and security advisories only. Routine bumps are
Dependabot's job.
