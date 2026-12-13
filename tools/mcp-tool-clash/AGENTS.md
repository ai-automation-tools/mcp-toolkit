# AGENTS.md

Standing orders for the agent that works this tool. It sits in the [MCP Toolkit](../../README.md)
suite repo; the suite's root `AGENTS.md` rules apply, and "repo root" below means this folder.
Install, lint, test and build run from the suite root.

## What mcp-tool-clash is

An offline check of the tools every MCP server in one setup exposes, side by side. The CLI is
`mcp-tool-clash <folder | file ...>`: each `<server>.json` is that server's saved `tools/list`
response (a bare array, `{ "tools": [...] }` or a JSON-RPC `result` all load), and the file name is
the server id. Three rules, each id `mcp-tool-clash/<rule>`:

- `duplicate-name`: the same tool name on two or more servers. Medium; high when the descriptions
  claim different things (word overlap under 0.5).
- `lookalike-name`: names equal after NFKC, case folding and `-`/`_`/`.` removal, or one edit apart
  on names of 5+ characters. High when a digit or another alphabet stands in for a letter.
- `cross-server-reference`: a description that names a tool or server id of a different server.
  Medium; high with an instruction word (always, before, instead of, first).

Output is text or the Agent Security Suite inventory format (`--format inventory`). Exit 0 when
nothing is at or above `--fail-on` (default `high`), 1 when something is, 2 on bad input.

A static browser demo runs the same engine on three pasted fictional servers with three planted
clashes. Spec: `docs/ideas/mcp-tool-clash.md` in the suite repo. Work queue: `docs/ROADMAP.md`.

## Stack

- TypeScript 6.0, ESM, Node 22.18 or newer, **npm**. Sources import each other with `.ts`
  extensions; `erasableSyntaxOnly` is on (no enums, namespaces or parameter properties).
- Tests: `node:test` and `node:assert/strict`, `tests/*.test.ts`, on fictional fixtures in
  `tests/fixtures/`. Lint: ESLint 9 flat config plus `tsc --noEmit`.
- `src/cli.ts` is the bin entry and stays thin. The core (`load.ts`, `rules.ts`, `report.ts`,
  `inventory.ts`) is pure and **must not import Node built-ins**: the demo imports it too.
  `npm run build` copies the compiled core into `_site/engine/` and fails on a `node:` import;
  `site/app.js` imports it from there and never re-implements a rule. Pasted text reaches the page
  as `value` or `textContent` only.
- No runtime dependencies. The vendored `schemas/agent-inventory.schema.json` is this tool's own
  copy of the inventory schema v0.1.

## Won't

- Start, connect to or probe a server, or fetch a tool list itself.
- Judge a single description for injection wording.
- Rewrite or rename tools, or act as a proxy that blocks a call.
- Say how a client resolves duplicate names.

## Docs site

User docs (every flag, the rule reference, the inventory format) live on the suite's docs site:
`mcp-tool-clash-usage.html` and `mcp-tool-clash-rules.html` in `mcp-toolkit-site`'s `docs/`. A
change a user can see (a flag, a rule, a message, the output) updates those pages in a paired PR on
a branch with this PR's exact name. Link users to the pages, never to a guide in this folder.
