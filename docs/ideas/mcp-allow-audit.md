# mcp-allow-audit

Offline audit of the MCP permission rules in an agent's settings files: rules that do nothing, rules that
approve a server that isn't there, and whole-server approvals that cover write tools.

## The problem

Coding agents let a person pre-approve MCP tools so the prompts stop: in Claude Code, `permissions.allow`
entries such as `mcp__github__*` in user, project and local settings files. Those rules drift from the
setup they were written for. A rule written with parentheses is skipped without effect, so the person
believes a tool is gated or approved when it isn't. An approval for `mcp__notes__*` outlives the `notes`
server, and the next server that gets the name `notes` (from a cloned repo's `.mcp.json`, say) inherits
the approval. A `mcp__files__*` allow quietly covers `delete_file` as well as `read_file`. A
`settings.local.json` is not committed, so none of this shows in review. People find out by a near-miss
(see the evidence), not by a check.

## Evidence

Read 2026-12-10.

- [Claude Code permissions docs](https://code.claude.com/docs/en/permissions.md): when loading a settings file Claude Code skips any `mcp__` rule that has parentheses; allow rules take tool-name globs only after a literal `mcp__<server>__` prefix, and an unanchored allow glob such as `mcp__*` is skipped. Silent no-ops a person can write by habit. It also says what `/permissions` and `claude doctor` show, but only for the live session, not for files in a repo or backup.
- [DEV Community, "The lines I add to Claude Code's settings.json after one near-miss"](https://dev.to/rapls/the-lines-i-add-to-claude-codes-settingsjson-after-one-near-miss-46ji) (posted 2026-06-05): an allow rule covered far more than the author meant, found only by chance.
- [DEV Community, "The complete guide to Claude Code permissions auto"](https://dev.to/claude_code_security/the-complete-guide-to-claude-code-permissions-auto-3893) (posted 2026-06-10): treats wildcard MCP grants like `mcp__filesystem__*` with the same caution as `Bash(*)`, and lists the three scopes (user, project, local) a review has to cover.
- [MCP blog, "Tool Annotations as Risk Vocabulary"](https://blog.modelcontextprotocol.io/posts/2026-03-16-tool-annotations/) (2026-03-16): the maintainers say hints about read-only or destructive tools are advisory and that risk lives in combinations of tools, which is why a whole-server approval deserves a look at what the server's tools can do.

## What it does

Input: one or more settings files (`~/.claude/settings.json`, `.claude/settings.json`,
`.claude/settings.local.json`, a managed-settings file), the MCP config files of the same setup (the
`.mcp.json` and `~/.claude.json` shapes `mcp-frisk` already parses), and optionally a folder of saved
`tools/list` files (the ones `mcp-tool-rugpull-gate` reads). It never starts or contacts a server and
never runs a rule.

Checks, each a rule id `mcp-allow-audit/<rule>`:

- `dead-rule`: an `mcp__` rule with parentheses, an unanchored allow glob (`mcp__*`, `*`), or a server
  segment with a glob. Claude Code skips these. Medium.
- `orphan-allow`: an allow rule for a server that no config in the set defines. Medium; high when the
  rule is a whole-server grant, since a later server with that name inherits it.
- `broad-allow`: `mcp__<server>__*` or bare `mcp__<server>` as an allow. Low alone; high when a saved
  `tools/list` shows a tool with a write or delete shape (`destructiveHint` not false, or a name starting
  `delete_`, `write_`, `send_`, `exec`), naming the tools it covers.
- `deny-overrides-allow`: an allow rule that a deny rule in any scope always beats, so the allow is
  dead. Info.
- `local-only-grant`: an allow that is in `settings.local.json` and not in the committed settings. Info.

Output: text for a person, JSON in the Agent Security Suite inventory format (one identity per server
named in a rule, findings with the rule ids above), or SARIF. Exit 0 when nothing is at or above
`--fail-on` (default `high`), 1 when something is, 2 on bad input.

## First version

- [ ] `tools/mcp-allow-audit/` workspace: TypeScript, Node 22.18+, no runtime dependency, pure core with no Node built-ins
- [ ] Loader for Claude Code settings files (`permissions.allow`, `deny`, `ask`), tolerant of missing keys and JSONC
- [ ] Server list from the MCP config shapes, reusing no code from `mcp-frisk` (vendor a small parser, per the suite's no-shared-code rule)
- [ ] `dead-rule`, `orphan-allow` and `broad-allow` (config-only), each with a firing and a non-firing test
- [ ] Text and inventory output; `--fail-on`
- [ ] Browser demo that runs the same core on pasted files
- [ ] `tools.json` entry, README row, docs-site page

## Demo

Fictional setup: a project `.mcp.json` defining servers `notes` and `files`, and a `settings.local.json`
that allows `mcp__notes__*`, `mcp__files__*`, `mcp__calendar__*` (no such server: planted orphan),
`mcp__*` (planted unanchored glob) and `mcp__files__read_file(path:/tmp/*)` (planted parenthesised
rule). A saved `files` tool list with `read_file` and `delete_file` makes the `mcp__files__*` finding
name both tools. All findings load on first view with the reason in plain words.

## Prior art

- Claude Code's own `/permissions` and `claude doctor` list the rules and flag skipped ones in a live
  session; they don't compare rules to the configured servers, don't read saved files in a repo or CI,
  and don't look at what a whole-server grant covers.
- `mcp-frisk` (this repo): lints MCP server entries (commands, keys, autostart settings), not
  permission rules.
- `mcp-tool-rugpull-gate` (this repo): a tool list over time. This one only reads its saved files for the
  tool names a grant covers.
- Scanners such as Cisco's mcp-scanner and Snyk's agent-scan look at servers and their descriptions. A
  search on 2026-12-10 found no open-source checker for permission rules.

## Won't

- Start, connect to or probe a server, or run a rule against a tool call.
- Edit a settings file or fix a rule; it reports.
- Audit non-MCP rules (`Bash(...)`, `Read(...)`) or sandbox settings in the first version.
- Cover other clients' approval formats until a second client's format is documented and fixtured.
- Judge whether a server is trustworthy.
