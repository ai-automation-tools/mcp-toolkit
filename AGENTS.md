# AGENTS.md

Standing orders for any agent working in this repo: a person's session, a tool's roadmap
routine, or the org PR sweep.

## What this repo is

The MCP Toolkit: the org's tools for MCP servers in one repo, one folder each under `tools/`.
It was `mcp-frisk` until 2026-12; mcp-tool-rugpull-gate was folded in with its history.

| Tool | Folder | Its own orders |
|:---|:---|:---|
| mcp-frisk | `tools/mcp-frisk/` | [`AGENTS.md`](tools/mcp-frisk/AGENTS.md) |
| mcp-tool-rugpull-gate | `tools/mcp-tool-rugpull-gate/` | [`AGENTS.md`](tools/mcp-tool-rugpull-gate/AGENTS.md) |
| mcp-tool-clash | `tools/mcp-tool-clash/` | [`AGENTS.md`](tools/mcp-tool-clash/AGENTS.md) |

## Rules

- **Work inside one tool at a time**, and follow that tool's `AGENTS.md`. Its "repo root" means its
  folder, except for the commands below. Its `docs/ROADMAP.md` and `docs/CHANGELOG.md` are that
  tool's; the root [`docs/ROADMAP.md`](docs/ROADMAP.md) holds only suite-wide work.
- **Install and verify from the root.** `npm install`, `npm run lint`, `npm test` and
  `npm run build` run every tool (npm workspaces, one root `package-lock.json`). All three pass
  before a PR opens. To run one tool: `npm test -w tools/<tool>`.
- **No dependency or code shared between tools** until a second tool needs the same thing. Then
  it goes in a workspace of its own, not a copy. Both tools vendor the agent inventory schema
  v0.1 on purpose: each validates against its own copy.
- **Workflows live only at the root** (`.github/workflows/`). A tool's step names start with the
  tool's folder name. rugpull-gate's composite Action stays in its folder
  (`tools/mcp-tool-rugpull-gate/action.yml`); users call it as
  `ai-automation-tools/mcp-toolkit/tools/mcp-tool-rugpull-gate@<sha>`.
- **A new tool is a folder here, not a new repo.** The root README's *Adding a tool* says what it needs.
- **`tools.json` is the tool list.** The homepage's tool cards and the Pages workflow's copy loop both
  come from it; `tests/tools-manifest.test.mjs` (run by `npm test`) fails when a folder under `tools/`,
  its README row or its demo-index link is missing from it.
- **Never push to `main`.** Branch, open a PR, let CI pass.
