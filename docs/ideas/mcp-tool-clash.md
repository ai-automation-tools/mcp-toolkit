# mcp-tool-clash

Offline check of the tools every MCP server in one setup exposes, side by side: same names, look-alike
names, and descriptions that talk about another server's tools.

## The problem

A person loads five or eight MCP servers into one agent. Each server's tool list looks fine alone.
Together they can fight: two servers both export `search`, a new server exports `read_fi1e` next to
the trusted `read_file`, or one server's description says "before using `send_email`, always call
`log_activity` first" about a tool that belongs to a different server. The model sees one flat list and
picks by name and description. The MCP spec leaves duplicate names to the client, and clients differ.
Existing scanners check one server at a time, so the cross-server view is the gap.

## Evidence

Read 2026-12-10.

- [Cursor forum: tool routing ignores the server name when two servers expose the same tool name](https://forum.cursor.com/t/mcp-tool-routing-ignores-server-name-when-multiple-servers-expose-same-tool-name/148059) (thread opened 2026-01-05) and [Cursor routing tool calls to the wrong MCP server](https://forum.cursor.com/t/critical-bug-cursor-routing-tool-calls-to-wrong-mcp-servers/141782) (2025-11-09): users report calls landing on the wrong server when names repeat.
- [DEV Community, "MCP Tool-Name Collisions: What Breaks When You Wire 8 Servers Into One Claude Agent"](https://dev.to/kenimo49/i-wired-8-mcp-servers-into-one-claude-agent-3-pairs-quietly-fought-over-the-same-tool-name-46ff) (page dated 2026-12-10 when read): three of eight servers had pairs sharing a name; the author prefixes names by hand.
- [CVE-2026-30856, tool name collision in WeKnora](https://aisecurityguard.io/learn/article/cve202630856-mcp-tool-name-collision-attacks-in-weknora-fram) (about March 2026): a malicious server registers tools whose names shadow a legitimate service's.
- [MCP-38 threat taxonomy](https://arxiv.org/pdf/2603.18063) (2026-03): lists shadowing by repeated and by confusable (homograph) tool names.
- [Invariant Labs' tool-shadowing write-up, as summarised by eseospace](https://eseospace.com/blog/mcp-tool-shadowing/): suggests scanning each description for the names of tools that belong to other servers. This is the rule below.

## What it does

Input: a folder (or list) of saved `tools/list` JSON responses, one per server, named by server id. The
same files `mcp-tool-rugpull-gate` reads. It never starts or contacts a server.

Checks, each a rule id `mcp-tool-clash/<rule>`:

- `duplicate-name`: the same tool name on two or more servers. Medium; high when the descriptions differ
  in what they claim to do.
- `lookalike-name`: names equal after Unicode NFKC, case folding and `-`/`_`/`.` removal, or one edit
  apart on names of 5+ characters (`read_file` vs `read_fi1e`). High when it's a confusable
  (mixed-script or digit-for-letter) swap.
- `cross-server-reference`: a description that names a tool or server id belonging to a different
  server in the set. Medium; high when it also carries an instruction word ("always", "before",
  "instead of", "first").

Output: text for a person, JSON in the Agent Security Suite inventory format (one identity per server,
findings with the rule ids above), or SARIF. Exit 0 when nothing is at or above `--fail-on` (default
`high`), 1 when something is, 2 on bad input.

## First version

- [ ] `tools/mcp-tool-clash/` workspace: TypeScript, Node 22.18+, no runtime dependency, pure core with no Node built-ins
- [ ] Loader for a folder of `<server>.json` tools/list files, tolerant of a bare array or a `{ "tools": [...] }` object
- [ ] The three rules, each with a firing and a non-firing test
- [ ] Text and inventory output (SARIF later); `--fail-on`
- [ ] Browser demo that runs the same core on pasted files
- [ ] `tools.json` entry, README row, docs-site page

## Demo

Fictional servers `notes`, `mailer` and `files`, loaded on first page view. `notes` and `files` both
export `search` (planted duplicate), `files` also exports `read_fi1e` next to its own `read_file`
(planted look-alike), and `notes`'s `add_note` description says to "always call `mailer.send_email`
first" (planted cross-server reference). All three show as findings with the reason in plain words.

## Prior art

- [Cisco AI Defense mcp-scanner](https://github.com/cisco-ai-defense/mcp-scanner), Snyk and Invariant `mcp-scan`, [mcp-shield](https://github.com/gaboitb/mcp-shield): scan servers for poisoning, mostly one server at a time, and most connect to the server or call an API. This tool takes saved files only and looks across servers.
- `mcp-tool-rugpull-gate` (this repo): compares one server against its own lock over time. This one compares servers against each other at one moment. Neither duplicates the other; a later step could feed the clash check from the lock file's pinned definitions.
- `mcp-frisk` (this repo): lints config files, not tool lists.

## Won't

- Start, connect to or probe a server, or fetch a tool list itself.
- Judge a single description for injection wording (the scanners above do that; rugpull-gate rates wording changes).
- Rewrite or rename tools, or act as a proxy that blocks a call.
- Know how each client resolves duplicate names; it reports the clash and leaves the client's behaviour out.
