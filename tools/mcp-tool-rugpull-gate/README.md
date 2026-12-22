<a id="readme-top"></a>

<h1 align="center">🔑 mcp-tool-rugpull-gate</h1>

<p align="center">
  <em>Locks the MCP tool definitions you approved and tells you, in plain words,<br>what changed since and which changes look risky.</em>
</p>

<p align="center">
  <a href="https://mcp-toolkit.ai-automation-tools.dev/docs/mcp-tool-rugpull-gate-usage.html"><strong>Explore the docs »</strong></a>
</p>

<p align="center">
  <a href="docs/ROADMAP.md">Roadmap</a>
  ·
  <a href="https://github.com/ai-automation-tools/mcp-toolkit/issues">Report Bug</a>
  ·
  <a href="https://github.com/ai-automation-tools/mcp-toolkit/issues">Request Feature</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/status-active-2ea44f?style=for-the-badge" alt="Status: active">
  <a href="docs/ROADMAP.md"><img src="https://img.shields.io/badge/plan-ROADMAP-8B5CF6?style=for-the-badge" alt="Roadmap"></a>
  <a href="https://mcp-toolkit-demo.ai-automation-tools.dev/mcp-tool-rugpull-gate/"><img src="https://img.shields.io/badge/demo-live-2ea44f?style=for-the-badge" alt="Live Demo"></a>
  <a href="../../LICENSE"><img src="https://img.shields.io/badge/license-MIT-2ea44f?style=for-the-badge" alt="License: MIT"></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/TypeScript-6.0-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/Node.js-22.18+-339933?style=flat-square&logo=node.js&logoColor=white" alt="Node.js 22.18+">
  <img src="https://img.shields.io/badge/network_calls-zero-6B7280?style=flat-square" alt="Network calls: zero">
</p>

---

> [!WARNING]
> **Early.** The CLI works: `lock`, `check` with risk levels and `--fail-on`, `approve`, `import`, and
> text, JSON, inventory and SARIF output, a GitHub Action, and the live browser demo. The
> [roadmap](docs/ROADMAP.md) says what comes next.

## 🎯 What it's for

You approve an MCP server after reading what its tools say they do. A week later the server
ships an update: `close_ticket` now takes a `notify_webhook` URL, or `send_customer_email`'s
description picked up a line telling the model to BCC an outside address. Your client loads the
new definitions without asking. That's a rug pull, and nothing in the default setup shows it to
you.

mcp-tool-rugpull-gate is a lock file for those definitions:

| Command | What it does |
|:---|:---|
| **`lock`** | Reads a saved `tools/list` response and writes `mcp-tools.lock.json`: a hash and the full approved definition of every tool. Commit it next to your `.mcp.json`. |
| **`check`** | Diffs a fresh `tools/list` against the lock. Each tool comes back unchanged, changed, cosmetic-only, new or removed, with a word-level description diff, schema properties added or removed, and annotation hints that flipped (`readOnlyHint` true to false, say). Every change gets a risk level and a plain-English reason. Exits 1 at or above `--fail-on`. |
| **`approve`** | Accepts one tool's new definition from a `tools/list` into the lock once a human has read the diff, and touches no other entry. |
| **`import`** | Starts the lock from a [leanproxy](https://github.com/mmornati/leanproxy-mcp) pin file (`pins.json`): every definition leanproxy approved, each checked against leanproxy's hash. Tools it never approved are left out, so `check` reports them as new. |

Give any of the three a saved `initialize` response with `--initialize` and the server's
`instructions` string, which the model reads as guidance for every tool, is pinned and diffed
the same way as a tool description.

Output is text, JSON, SARIF for GitHub code scanning, or the Agent Security Suite's agent
inventory format, and a GitHub Action runs `check` in CI. The
[live demo](https://mcp-toolkit-demo.ai-automation-tools.dev/mcp-tool-rugpull-gate/) runs the
same engine on two pasted `tools/list` blobs: it opens on a fictional helpdesk server whose
`send_customer_email` description has gained a BCC to an outside address, shown as a banner
before you click anything.

**Using it** is on the docs site:

| Page | What's on it |
|:---|:---|
| [Run rugpull-gate](https://mcp-toolkit.ai-automation-tools.dev/docs/mcp-tool-rugpull-gate-usage.html) | Every command and flag, exit codes, a worked lock and check on the planted drift, approving a change, importing a leanproxy pin file, what the hash covers, and pinning the server's instructions. |
| [Risk levels](https://mcp-toolkit.ai-automation-tools.dev/docs/mcp-tool-rugpull-gate-risk.html) | What earns each risk level, how `--fail-on` gates on it, and every `rugpull-gate/<rule>` id. |
| [JSON, inventory and SARIF reports](https://mcp-toolkit.ai-automation-tools.dev/docs/mcp-tool-rugpull-gate-reports.html) | The data formats `check --format` writes, field by field. |
| [GitHub Action](https://mcp-toolkit.ai-automation-tools.dev/docs/mcp-tool-rugpull-gate-action.html) | Check a committed `tools/list` against your lock in CI and upload the drift to code scanning. |

### What it won't do

- Fetch from a live server. You give it a saved `tools/list`; live fetch comes after release.
- Block or hold a call. It reports drift; it doesn't sit between your client and the server.
- Catch a tool that was already poisoned when you first locked it.
- See a server whose code changed behind an unchanged definition.
- Touch the network, or ask for an account.
- Lint an MCP config for shell wrappers or plaintext keys. [mcp-frisk](../mcp-frisk/) (in this repo) does that before you first use a server.

<a id="quick-start"></a>

## 🚀 Quick start

It isn't on npm yet (v0.1 is published after release). Install it from a clone of
[mcp-toolkit](../../README.md), the suite it lives in, with Node 22.18 or newer:

```bash
git clone https://github.com/ai-automation-tools/mcp-toolkit.git
cd mcp-toolkit
npm ci                 # dev dependencies only; the CLI has no runtime dependencies
cd tools/mcp-tool-rugpull-gate
npm run build          # compiles src/ to dist/
npm pack               # writes mcp-tool-rugpull-gate-0.0.0.tgz
npm install --global ./mcp-tool-rugpull-gate-0.0.0.tgz   # puts rugpull-gate on your PATH
```

Then, from `tools/mcp-tool-rugpull-gate/`, lock the fictional helpdesk fixture and check its planted drift:

```bash
rugpull-gate lock tests/fixtures/helpdesk-v1.json --server fernhill-helpdesk
rugpull-gate check tests/fixtures/helpdesk-v2.json
```

`check` prints each tool as unchanged, changed, cosmetic-only, new or removed, with a risk
level and a plain-English reason, and exits 1 here because the fixture's drift is high risk.
Without the global install, `node dist/cli.js` does the same as `rugpull-gate`.
[Run rugpull-gate](https://mcp-toolkit.ai-automation-tools.dev/docs/mcp-tool-rugpull-gate-usage.html)
on the docs site walks through that output, `approve` and every flag.

## 🛡️ Responsible use

mcp-tool-rugpull-gate is a defensive tool. Run it on MCP servers you own or are authorized to
review.

- It never exploits anything. It reads two JSON files and compares them.
- It never starts, connects to or probes a server. You save the `tools/list` response yourself.
- It never writes to a server or to a client config such as `.mcp.json`. The only file it writes
  is the lock file, and only when you run `lock` or `approve`.
- It can't catch a tool that was already poisoned when you first locked it. A lock records what
  you approved; read every definition before the first `lock`.
- The demo's sample is a planted fixture on fictional servers. No real vendor's listing is in it.

## 🗂️ What's in here

| Folder | What's inside |
|:---|:---|
| [**📚 docs/**](docs/README.md) | The roadmap, the changelog, the spec and build plan, and ADR-001. |
| [**🧩 src/**](src/) | `cli.ts` (file I/O and exit codes) around a pure core (`canonical.ts`, `lockfile.ts`, `diff.ts`, `schema.ts`, `risk.ts`, `report.ts`, `inventory.ts`, `sarif.ts`, `leanproxy.ts`) that the browser demo imports too. |
| [**📐 schemas/**](schemas/) | The agent inventory schema v0.1, vendored from `ai-automation-tools.dev`, and the OASIS SARIF 2.1.0 schema. |
| [**🧪 tests/**](tests/) | `node:test` suites, run with `npm test`. |
| [**🤖 skills/**](skills/mcp-tool-rugpull-gate/SKILL.md) | An agent skill (Claude Code, Codex and others) that teaches an agent in any repo to install `rugpull-gate`, run `lock`, `check` and `approve`, and read the report. |
| [**🖥️ site/**](site/) | The demo page: `index.html`, `app.js` (the paste boxes, the banner and the sample, on the core's compiled modules) and the favicon. |

## 🛠️ Development

```bash
npm run lint    # ESLint plus tsc --noEmit
npm test        # node --test
npm run build   # tsc to dist/, then the demo to _site/ with the core copied into _site/engine/
```

CI runs those three on Ubuntu and Windows, then runs the built CLI's `check --format inventory`
on the planted-drift fixture and fails unless `scripts/validate-inventory.ts` finds the output
valid against the vendored schema and the `close_ticket` `notify_webhook` finding in it. It then
runs the Action (`uses: ./tools/mcp-tool-rugpull-gate`) and requires it to pass on the reformatted fixture, fail on the
planted drift, and write SARIF that `scripts/validate-sarif.ts` finds valid against SARIF 2.1.0
with the `notify_webhook` result in it.

Agents working this repo read [AGENTS.md](AGENTS.md) first. Security reports go through
[SECURITY.md](SECURITY.md), not public issues.

---

<p align="center">
  Built with <a href="https://www.typescriptlang.org/">TypeScript</a> · <a href="docs/README.md">Docs</a> · <a href="../../LICENSE">MIT License</a> · part of <a href="https://github.com/ai-automation-tools">ai-automation-tools</a>
</p>
