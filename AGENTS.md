# AGENTS.md

Orders for any agent working in this repo: a person's session, a tool's roadmap routine, or the org
PR sweep. This repo is public.

## What this repo is

The MCP Toolkit: the org's tools for MCP servers in one repo, one folder each under `tools/`.

| Tool | Folder | Its own orders |
|:---|:---|:---|
| mcp-frisk | `tools/mcp-frisk/` | [`AGENTS.md`](tools/mcp-frisk/AGENTS.md) |
| mcp-tool-rugpull-gate | `tools/mcp-tool-rugpull-gate/` | [`AGENTS.md`](tools/mcp-tool-rugpull-gate/AGENTS.md) |
| mcp-tool-clash | `tools/mcp-tool-clash/` | [`AGENTS.md`](tools/mcp-tool-clash/AGENTS.md) |
| mcp-allow-audit | `tools/mcp-allow-audit/` | [`AGENTS.md`](tools/mcp-allow-audit/AGENTS.md) |
| mcp-hidden-text | `tools/mcp-hidden-text/` | [`AGENTS.md`](tools/mcp-hidden-text/AGENTS.md) |

## Rules

- **Work inside one tool at a time**, and follow that tool's `AGENTS.md`. Its `docs/ROADMAP.md` and
  `docs/CHANGELOG.md` are that tool's; the root [`docs/ROADMAP.md`](docs/ROADMAP.md) holds only
  suite-wide work.
- **Install and verify from the suite root.** `npm install`, `npm run lint`, `npm test` and
  `npm run build` run every tool (npm workspaces, one root `package-lock.json`). All three pass
  before a PR opens. To run one tool: `npm test -w tools/<tool>`.
- **No dependency or code shared between tools** until a second tool needs the same thing. Then
  it goes in a workspace of its own, not a copy. Each tool vendors the agent inventory schema
  v0.1 on purpose and validates against its own copy.
- **Workflows live only at the root** (`.github/workflows/`). A tool's step names start with the
  tool's folder name. A tool's composite Action stays in its folder; users call rugpull-gate's as
  `ai-automation-tools/mcp-toolkit/tools/mcp-tool-rugpull-gate@<sha>`.
- **A new tool is a folder here, not a new repo.** The root README's *Adding a tool* says what it needs.
- **`tools.json` is the tool list.** The homepage's tool cards and the Pages workflow's copy loop both
  come from it; `tests/tools-manifest.test.mjs` (run by `npm test`) fails when a folder under `tools/`,
  its README row or its demo-index link is missing from it.
- **Never push to `main`.** Branch, open a PR, let CI pass.

## Shared by every tool

**Stack** (versions are in each tool's `package.json`):
- ESM, **npm** (not pnpm or yarn). TypeScript stays on `~6.0` until `typescript-eslint` supports 7.x.
- Sources import each other with `.ts` extensions; Node strips types at runtime and `tsc` rewrites
  them (`rewriteRelativeImportExtensions`). `erasableSyntaxOnly` is on: no enums, namespaces or
  parameter properties.
- Tests: `node:test` and `node:assert/strict` in `tests/*.test.ts`. No Jest, no Vitest. Lint is
  ESLint flat config plus `tsc --noEmit`.
- `src/cli.ts` is the bin entry and stays thin. The core takes its inputs as arguments and
  **never imports Node built-ins**: the browser demo imports it too (ADR-001, one TypeScript core;
  no second language or WASM build). `npm run build` fails on a `node:` import in what the demo
  loads; the demo never re-implements a rule. Pasted text reaches a page as `value` or
  `textContent` only.
- **Zero execution, zero network.** Never start, connect to or probe an MCP server, spawn a child
  process, or `eval` input. Input is hostile. A test proves each CLI and demo makes no network call.
- Settings go in a tool's `.env`, names in its `.env.example`; the real environment wins. Load with
  Node's `util.parseEnv`. Never tell anyone to set a Windows user environment variable.

**Standards:**
- No new runtime dependency without a line in the PR body saying why.
- Never commit `.env*`, real tokens, real personal data, real vendor tool listings, or local paths
  like `C:\Users\...` or `D:\...`. Key-shaped fixtures are obviously fake (`sk-ant-FAKE...`) and
  fail a real provider's checksum. Demo data uses fictional servers only.
- Every deployed page keeps `<meta name="build" content="__BUILD_SHA__">` in `<head>`; the Pages
  workflow fills in the commit SHA.
- Commit messages: plain imperative sentences, no Conventional Commit prefixes.

**Done means** (for a roadmap item):
1. The item's own text is true of the code, checked by running it.
2. Lint, test and build pass from the suite root, and new behaviour has a test.
3. Anything the change made untrue is fixed: the tool's `README.md` and `docs/`, its `AGENTS.md`,
   and the docs site pages.
4. The tool's `docs/CHANGELOG.md` has a line for it, tagged with the roadmap phase in italics, in the
   same commit that flips the box to `- [x]` with a dated note.
5. It's on a `roadmap/auto-…` branch with a PR into `main`.

## Docs site

Each tool's user docs are its sidebar group on <https://mcp-toolkit.ai-automation-tools.dev/docs/>,
in the `mcp-toolkit-site` repo's `docs/` (cloned beside this one). This repo keeps setup (each
README's Quick start) and project docs (`docs/`); never put a user guide back here. Each tool's
`AGENTS.md` lists its pages and what changes need a docs update.

**How:** edit the site's HTML in a worktree of `mcp-toolkit-site`, on a branch named exactly like
this PR's branch (the org PR sweep pairs them by name and merges the site PR first), and link the
two PRs both ways. Page rules (sidebar, outline, ids) are in that repo's `AGENTS.md`. Every PR body
has a `Docs site:` line: the site PR's link, or `no change` and why.
