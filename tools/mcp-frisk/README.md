<a id="readme-top"></a>

<h1 align="center">🔎 mcp-frisk</h1>

<p align="center">
  <em>Reads every MCP config your coding agents load and flags shell-injection shapes, inline code, plaintext keys<br>and project settings that start servers unasked, without starting a single server or making a network call.</em>
</p>

<p align="center">
  <a href="https://mcp-toolkit.ai-automation-tools.dev/docs/mcp-frisk-usage.html"><strong>Explore the docs »</strong></a>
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
  <a href="https://mcp-toolkit-demo.ai-automation-tools.dev/mcp-frisk/"><img src="https://img.shields.io/badge/demo-live-2ea44f?style=for-the-badge" alt="Live Demo"></a>
  <a href="../../LICENSE"><img src="https://img.shields.io/badge/license-MIT-2ea44f?style=for-the-badge" alt="License: MIT"></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/TypeScript-6.0-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/Node.js-22.18+-339933?style=flat-square&logo=node.js&logoColor=white" alt="Node.js 22.18+">
  <img src="https://img.shields.io/badge/network_calls-zero-6B7280?style=flat-square" alt="Network calls: zero">
</p>

---

> [!WARNING]
> **Not released yet.** The `mcpfrisk` CLI works: it finds MCP configs, flags shell-injection
> shapes, inline code, plaintext keys and auto-start settings, and writes text, an agent
> inventory JSON report or SARIF, with a GitHub Action for CI. It isn't on npm yet; the
> [live demo](https://mcp-toolkit-demo.ai-automation-tools.dev/mcp-frisk/) runs the same rules
> in the browser. The [roadmap](docs/ROADMAP.md) says what's left before release.

## 🎯 What it's for

An MCP config (`.mcp.json` and its siblings in Claude Code, Claude Desktop, Grok Build (formerly Cursor), VS Code,
Windsurf, Gemini CLI, GitHub Copilot and Continue)
is two risky things in one file. Its `command` and `args` are code your agent runs, and its `env`
block is where people paste API keys. A repo you clone can ship one, and some clients run it
when you open the folder.

mcp-frisk is a linter for that file. It flags shell-injection shapes (`bash -c`, `$(...)`,
`&&`), inline code (`node -e`), servers a repo's own config defines and the settings that start
them unasked, and plaintext keys, shown only as prefix plus last four. It reports as text, as
JSON in the Agent Security Suite's agent inventory format, or as SARIF for code scanning, with a
non-zero exit at `--fail-on` so a hook or CI job can gate on it. The
[threat model](docs/threat-model.md) has the attacks behind the rules.

It reads files and nothing else. It never starts or connects to a server, never spawns a
process, and never sends anything off your machine.

**Using it** is on the docs site:

| Page | What's on it |
|:---|:---|
| [Run mcpfrisk](https://mcp-toolkit.ai-automation-tools.dev/docs/mcp-frisk-usage.html) | Which configs it finds on Windows, macOS and Linux, every flag, exit codes, worked examples, `--repo` and the browser demo. |
| [Rules](https://mcp-toolkit.ai-automation-tools.dev/docs/mcp-frisk-rules.html) | Every `mcp-frisk/<rule>` id, its severity and what fires it, and how keys are redacted. |
| [JSON and SARIF reports](https://mcp-toolkit.ai-automation-tools.dev/docs/mcp-frisk-reports.html) | The agent inventory document `--json` writes, field by field, and the SARIF log `--sarif` writes. |
| [GitHub Action](https://mcp-toolkit.ai-automation-tools.dev/docs/mcp-frisk-action.html) | Run it on a repo's MCP configs in CI and upload the findings to code scanning. |

### What it won't do

- Block a client from launching a server. It reports and sets an exit code.
- Start, connect to or probe an MCP server, or run any command a config names.
- Make a network call, from the CLI or the demo page.
- Move your keys into a keychain or edit your configs.
- Check servers against a "poisoned marketplace" list. No sourced list exists yet.
- Run as a hosted service, with accounts or telemetry. There is no cloud tier.
- Watch a server's tool definitions after you approve it. [mcp-tool-rugpull-gate](../mcp-tool-rugpull-gate/) (in this repo) locks them and diffs the next `tools/list`.

<a id="responsible-use"></a>

## 🛡️ Responsible use

mcp-frisk is a defensive tool. Run it on machines, repos and config exports you own or are
authorized to review.

- It never connects to an MCP server, local or remote.
- It never launches a command a config names, and never spawns a process of its own.
- It never changes the config it reads. It opens files read-only and writes nothing but its
  report, to the terminal.
- The demo page and this repo's fixtures use planted, fictional configs only. Every key in them
  is fake and says `FAKE`.

<a id="quick-start"></a>

## 🚀 Quick start

mcp-frisk needs Node 22.18 or newer. It isn't on npm yet; until it is, build the package from a
clone of [mcp-toolkit](../../README.md), the suite it lives in, and install that:

```bash
git clone https://github.com/ai-automation-tools/mcp-toolkit.git
cd mcp-toolkit
npm ci                               # dev dependencies only; mcp-frisk has no runtime dependencies
cd tools/mcp-frisk
npm run build                        # compiles src/ to dist/, and the demo page to _site/
npm pack                             # writes mcpfrisk-0.0.0.tgz
npm install -g ./mcpfrisk-0.0.0.tgz  # puts mcpfrisk on your PATH
mcpfrisk                             # frisks this folder's MCP configs and your own
```

`node dist/cli.js` runs the same CLI from the clone without installing it. With no arguments it
checks the current folder's repo configs and your own per-user ones; `mcpfrisk --help` lists the
flags, and [Run mcpfrisk](https://mcp-toolkit.ai-automation-tools.dev/docs/mcp-frisk-usage.html) has every one with worked examples.

### Schedule it with Cronsole

Two [Cronsole](https://cronsole.ai-automation-tools.dev/) templates run the built CLI from your
clone once a week and fail the run when a finding is at or above the severity you pick (`high`
by default), so the failure alert is the prompt to look:

| Template | Runs |
|:---|:---|
| [Weekly frisk of your MCP configs](https://cronsole.ai-automation-tools.dev/#/t/mcp-frisk-weekly-frisk) | `node "<clone>/tools/mcp-frisk/dist/cli.js" --repo "<clone>" --fail-on high`: your own per-user configs only, since the clone ships no repo config |
| [Weekly frisk of a repo's MCP configs](https://cronsole.ai-automation-tools.dev/#/t/mcp-frisk-repo-frisk) | `node "<clone>/tools/mcp-frisk/dist/cli.js" --repo "<repo>" --home "<clone>/no-such-home" --fail-on high`: that repo's configs only |

Both are in the `mcp-frisk` pack. They need the clone built as in the Quick start (`npm ci`,
`npm run build`). The catalog's source is [`scripts/build-registry.ts`](scripts/build-registry.ts),
which writes [`registry/`](registry/index.json); edit templates there, never the output.

## 🗂️ What's in here

| Folder | What's inside |
|:---|:---|
| [**📚 docs/**](docs/README.md) | The roadmap, the changelog, the threat model, the spec and build plan, and ADR-001. How to use the tool is on the [docs site](https://mcp-toolkit.ai-automation-tools.dev/docs/). |
| [**🧩 src/**](src/) | The CLI. The parser, rules, secret detector and formatter (`jsonc.ts`, `servers.ts`, `rules.ts`, `secrets.ts`, `frisk.ts`, `format.ts`) and the demo's page script (`demo.ts`) import nothing from Node, so the browser demo can load them; discovery, file reading and the JSON report (`discover.ts`, `scan.ts`, `inventory.ts`) are Node-only. The SARIF report is `sarif.ts`. |
| [**📐 schemas/**](schemas/) | The agent inventory schema v0.1 and the OASIS SARIF 2.1.0 schema, each copied unchanged from its published `$id`. |
| [**🤖 action.yml**](action.yml) | The GitHub Action: frisk a repo's MCP configs and upload the SARIF to code scanning. |
| [**🧪 tests/**](tests/) | `node:test` suites, run with `npm test`, and fixture configs: a repo, a TrustFall-shaped repo, Windows, macOS and Linux homes, and one firing and one passing file per rule. The report is validated against the schema, every output is checked for the planted keys, and the CLI is run with sockets and child processes trapped, the demo with `fetch` and `XMLHttpRequest` stubbed to fail. |
| [**🤖 skills/**](skills/mcp-frisk/) | An agent skill, [`mcp-frisk`](skills/mcp-frisk/SKILL.md), that teaches Claude Code, Codex and other coding agents to install and run `mcpfrisk` in any repo and read its text, JSON and exit codes. |
| [**⏰ registry/**](registry/index.json) | The Cronsole template catalog (Registry v1), written by [`scripts/build-registry.ts`](scripts/build-registry.ts) and mirrored to `https://mcp-toolkit.ai-automation-tools.dev/registry/`, merged with the suite's other catalogs, by the *Publish registry* workflow on merge. |
| [**🖥️ site/**](site/) | The demo page and its favicon. `npm run build` copies them to `_site/`, with the compiled browser-safe modules in `_site/js/` ([`scripts/build-site.ts`](scripts/build-site.ts)). |

## 🛠️ Development

```bash
npm run lint    # ESLint plus tsc --noEmit
npm test        # node --test
npm run build   # tsc to dist/, then the demo page to _site/
```

CI runs all three on Ubuntu and Windows. A second job checks the JSON report end to end: it
confirms the vendored schema is byte-for-byte the [published v0.1](https://ai-automation-tools.dev/schemas/agent-inventory/v0.1.json),
runs `mcpfrisk --json` on [`tests/fixtures/ci-home/`](tests/fixtures/ci-home/) (a `bash -c` server
holding a fake key), and fails unless [`scripts/check-inventory.ts`](scripts/check-inventory.ts)
finds the report valid and both findings in it. CI also runs
`node scripts/build-registry.ts --check`, which fails when `registry/` isn't what the builder
writes, and runs the GitHub Action on the fixtures (see
[GitHub Action](https://mcp-toolkit.ai-automation-tools.dev/docs/mcp-frisk-action.html)); a daily *Registry drift* workflow
checks that the hosted catalog matches the builder.

Agents working this repo read [AGENTS.md](AGENTS.md) first. Security reports go through
[SECURITY.md](SECURITY.md), not public issues.

---

<p align="center">
  Built with <a href="https://www.typescriptlang.org/">TypeScript</a> · <a href="https://mcp-toolkit.ai-automation-tools.dev/docs/">Docs</a> · <a href="../../LICENSE">MIT License</a> · part of <a href="https://github.com/ai-automation-tools">ai-automation-tools</a>
</p>
