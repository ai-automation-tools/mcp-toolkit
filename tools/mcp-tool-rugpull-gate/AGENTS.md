# AGENTS.md

Orders for the agent that works mcp-tool-rugpull-gate. The suite root [`AGENTS.md`](../../AGENTS.md)
applies too: stack, verify (from the suite root), standards and *Done means* live there.

## What mcp-tool-rugpull-gate is

A lock file for MCP tool definitions, with a diff a tired reviewer can read. `rugpull-gate` locks a
saved `tools/list` response into `mcp-tools.lock.json` and reports drift against it; `--help` and the
usage page list every command. It **reports** drift: it does not sit in the call path and cannot
block a call. `action.yml` runs `check` from `src/` on Node 22 (no install); CI runs it with
`uses: ./`. Spec: `docs/product/spec.md`; slice order: `docs/product/build-plan.md`; work queue:
`docs/ROADMAP.md`.

## Rules

- **The lock-file format is a one-way door.** Once a user commits `mcp-tools.lock.json`, changing it
  forces a migration. Keep `lockVersion`, keep the hashed field set identical to leanproxy's list, and
  flag any format change in the PR body rather than making it quietly.
- **A corrupt lock file is never overwritten.** `lock` and `approve` refuse and say why.
- Hashing in the core uses Web Crypto (`globalThis.crypto.subtle`), which Node and browsers both have.
  The core (canonicalise, diff, risk rules, formatting) is pure functions over parsed JSON.
- Every canonicalisation rule and every risk rule ships with a fixture that fires it and one that
  doesn't. The spec's acceptance criteria are tests: key order and whitespace alone give "unchanged";
  a title-only change is cosmetic, risk none, and doesn't trip `--fail-on`; a description-identical
  tool that gains a `notify_webhook` property is high.
- Missing, empty, malformed-JSON and paginated-merged inputs fail with a clear one-line message and a
  non-zero exit, never a stack trace.
- Risk reasons are plain English a reviewer can act on ("`destructiveHint` went from false to true"),
  not rule ids alone.
- Runtime dependencies: at most a word-diff routine, and only if a few dozen lines of our own can't do
  it. A JSON Schema validator is a dev dependency for the inventory test.

## Won't (this version)

If a roadmap item seems to need one of these, stop and flag it.

- **Live fetching** from stdio or HTTP servers. Snapshot input only until after release.
- **Sitting in the call path** or blocking or holding live calls. That needs a proxy.
- **Any network access** or **any account**.
- **Signature schemes** (ETDI).
- **Scanning descriptions for known injection phrases.** That is mcp-frisk's and Snyk's job.
- **Detecting a changed implementation behind an unchanged definition.** Hashing can't see it.

## Docs site

**A change needs a docs update** when it adds or changes behaviour a user sees; fixes a bug the pages
describe, work around or list as a limit; adds, renames or removes a command, flag, exit code, risk
rule or level, report field, lock-file field or Action input; or changes the security model.
Refactors, tests and changes no user can notice need none. How: the suite root's *Docs site*.

| Page (in `mcp-toolkit-site/docs/`) | Covers |
|:---|:---|
| `index.html` | The suite intro and its cards (a new page gets one) |
| `mcp-tool-rugpull-gate-usage.html` | Commands, flags (`--help` text), exit codes, the input format, the worked lock and check, `approve`, what the hash covers, `--initialize` and server instructions, the browser demo |
| `mcp-tool-rugpull-gate-risk.html` | The risk levels, `--fail-on`, annotation-hint defaults, every rule id with its level and trigger, and the limits. `src/sarif.ts` links its `#rule-reference` as each rule's `helpUri` |
| `mcp-tool-rugpull-gate-reports.html` | `--format json`, `inventory` (identity, findings, `x`) and `sarif` (levels, `security-severity`, locations, fingerprints) |
| `mcp-tool-rugpull-gate-action.html` | `action.yml`: what it runs, the workflow snippet, every input |
