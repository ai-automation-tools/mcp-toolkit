# AGENTS.md

Orders for the agent that works mcp-allow-audit. The suite root [`AGENTS.md`](../../AGENTS.md)
applies too: stack, verify (from the suite root), standards and *Done means* live there.

## What mcp-allow-audit is

An offline audit of the MCP permission rules in Claude Code settings files, read next to the MCP
configs of the same setup (and, optionally, saved `tools/list` files): rules Claude Code skips,
approvals for servers no config defines, and whole-server approvals. The rule ids, levels and flags
are in `src/rules.ts` and on the docs pages. Spec: `docs/ideas/mcp-allow-audit.md` in the suite
repo. Work queue: `docs/ROADMAP.md`.

## Rules

- The core (`load.ts`, `rules.ts`, `report.ts`, `inventory.ts`) is pure. `npm run build` copies it
  into `_site/engine/`; `site/app.js` imports it from there.
- Tests run on fictional fixtures in `tests/fixtures/`.
- No runtime dependencies, and no code shared with another tool: the config parser here is its own.

## Won't

- Start, connect to or probe a server, or run a rule against a tool call.
- Edit a settings file or fix a rule; it reports.
- Audit non-MCP rules (`Bash(...)`, `Read(...)`) or sandbox settings.
- Cover another client's approval format until that format is documented and fixtured.
- Judge whether a server is trustworthy.

## Docs site

User docs (every flag, the rule reference, the inventory format) are `mcp-allow-audit-usage.html`
and `mcp-allow-audit-rules.html` in `mcp-toolkit-site`'s `docs/`. A change a user can see (a flag, a
rule, a message, the output) updates those pages in a paired PR (the suite root's *Docs site*). Link
users to the pages, never to a guide in this folder.
