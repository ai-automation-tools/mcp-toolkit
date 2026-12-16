# AGENTS.md

Orders for the agent that works mcp-frisk. The suite root [`AGENTS.md`](../../AGENTS.md) applies
too: stack, verify (from the suite root), standards and *Done means* live there.

## What mcp-frisk is

An offline linter for the MCP config files coding agents load. It flags risky server entries and
prints text, agent inventory JSON or SARIF; a composite Action (`action.yml`) runs it in CI, and a
static browser demo runs the same rule code. The README has the full feature list. Spec:
`docs/product/spec.md`; slice order: `docs/product/build-plan.md`; work queue: `docs/ROADMAP.md`.

**The JSON report is an agent inventory document (Mike's approval note, binding).** Schema v0.1,
vendored in `schemas/agent-inventory.schema.json`. One identity per MCP server (`kind: mcp-server`,
`platform: mcp`, an `id` stable across runs), `tools[]` with capability tags, `credentials[]` by
fingerprint only (first 12 hex of SHA-256), findings with `ruleId` `mcp-frisk/<rule>`. Never add a
field the schema doesn't allow; put extras in `x`.

## Rules

- File reading and path discovery live in Node-only modules (`discover.ts`, `scan.ts`, `main.ts`).
  The browser-safe set is `BROWSER_SAFE` in `tests/cli.test.ts`, which fails if one of them imports
  anything else at runtime; add a new browser-safe module there. The demo's page script is
  `src/demo.ts`.
- Modules take their inputs as arguments (home directory, platform, file contents) so tests run on
  fixtures without touching the real home folder.
- **Never print a secret in full.** Text output shows prefix plus last four (`sk-…a1b2`); JSON holds a
  fingerprint. That covers error messages, debug output and test snapshots too.
- Every rule ships with a fixture that fires it and one that doesn't. Every edge case the build plan
  names is a test: empty config, malformed JSON, unreadable file.
- A JSONC parser is a reasonable runtime dependency; most other things are a few lines of code.

## Won't (this version)

If a roadmap item seems to need one of these, stop and flag it.

- **Refusing a client's launch.** It can't be done from outside; exit codes only.
- **Keychain migration.** mcp-frisk never writes secrets or edits a config.
- **Poisoned-marketplace or SANDWORM signature lists.** No sourced roster exists.
- **A single Go binary**, a cloud tier, accounts or telemetry.
- **Starting or connecting to any server.** Never. This is the product.

## Docs site

**A change needs a docs update** when it adds or changes behaviour a user sees; fixes a bug the
pages describe, work around or list as a limit; adds, renames or removes a flag, rule, exit code,
discovered config location, report field or Action input; or changes the security model.
Refactors, tests and changes no user can notice need none. How: the suite root's *Docs site*.

| Page (in `mcp-toolkit-site/docs/`) | Covers |
|:---|:---|
| `index.html` | The suite intro and its cards (a new page gets one) |
| `mcp-frisk-usage.html` | Discovered locations per OS, every flag (`--help` text), exit codes, worked examples, `--repo`, the browser demo |
| `mcp-frisk-rules.html` | The checks, every rule id with severity and trigger, key redaction. `src/sarif.ts` links its `#rule-reference` as each rule's `helpUri` |
| `mcp-frisk-reports.html` | `--json` (agent inventory fields, settings identities, `x`) and `--sarif` (levels, `security-severity`, paths) |
| `mcp-frisk-action.html` | `action.yml`: what it runs, the workflow snippet, every input |
