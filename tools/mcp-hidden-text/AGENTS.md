# AGENTS.md

Orders for the agent that works mcp-hidden-text. The suite root [`AGENTS.md`](../../AGENTS.md)
applies too: stack, verify (from the suite root), standards and *Done means* live there.

## What mcp-hidden-text is

An offline check of each MCP server's saved `tools/list` response for text a person can't see but a
model reads: invisible Unicode, bidi controls, terminal escapes, hidden markup and long encoded runs.
The rules are in `src/rules.ts` and on the docs pages. Spec: `docs/ideas/mcp-hidden-text.md` in the
suite repo. Work queue: `docs/ROADMAP.md`.

## Rules

- The core (`escape.ts`, `load.ts`, `rules.ts`, `report.ts`, `inventory.ts`) is pure. `npm run build`
  copies it into `_site/engine/`; `site/app.js` imports it from there.
- **Nothing is printed raw.** Every string from a file (server id, tool name, path, snippet, error
  message) goes through `escape()` before it reaches a terminal, a page or JSON.
- A rule that stays quiet on a legitimate character (emoji joiners, flags, joining scripts) has a
  test for the quiet case and one for the abuse next to it.
- Source and test files spell hidden characters as `\u` escapes, never as the characters.
- Tests run on fictional fixtures in `tests/fixtures/`.
- No runtime dependencies.

## Won't

- Judge whether visible wording is an injection.
- Start, connect to or probe a server, or fetch a tool list.
- Decode or follow a base64 blob, a link or a URL found in text.
- Rewrite or sanitise a file; it reports only.
- Print the hidden characters themselves.

## Docs site

User docs (every flag, the rule reference, the inventory format) are `mcp-hidden-text-usage.html` and
`mcp-hidden-text-rules.html` in `mcp-toolkit-site`'s `docs/`. A change a user can see (a flag, a rule,
a message, the output) updates those pages in a paired PR (the suite root's *Docs site*). Link users
to the pages, never to a guide in this folder.
