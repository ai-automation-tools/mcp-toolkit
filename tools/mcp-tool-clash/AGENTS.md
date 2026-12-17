# AGENTS.md

Orders for the agent that works mcp-tool-clash. The suite root [`AGENTS.md`](../../AGENTS.md)
applies too: stack, verify (from the suite root), standards and *Done means* live there.

## What mcp-tool-clash is

An offline check of the tools every MCP server in one setup exposes, side by side: duplicate names,
lookalike names and cross-server references, from each server's saved `tools/list` response. The
rule ids, thresholds and flags are in `src/rules.ts` and on the docs pages. Spec:
`docs/ideas/mcp-tool-clash.md` in the suite repo. Work queue: `docs/ROADMAP.md`.

## Rules

- The core (`load.ts`, `rules.ts`, `report.ts`, `inventory.ts`) is pure. `npm run build` copies it
  into `_site/engine/`; `site/app.js` imports it from there.
- Tests run on fictional fixtures in `tests/fixtures/`.
- No runtime dependencies.

## Won't

- Start, connect to or probe a server, or fetch a tool list itself.
- Judge a single description for injection wording.
- Rewrite or rename tools, or act as a proxy that blocks a call.
- Say how a client resolves duplicate names.

## Docs site

User docs (every flag, the rule reference, the inventory format) are `mcp-tool-clash-usage.html` and
`mcp-tool-clash-rules.html` in `mcp-toolkit-site`'s `docs/`. A change a user can see (a flag, a rule,
a message, the output) updates those pages in a paired PR (the suite root's *Docs site*). Link users
to the pages, never to a guide in this folder.
