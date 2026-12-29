<h1 align="center">📋 mcp-frisk Changelog</h1>

<p align="center">
  <em>What changed in mcp-frisk, newest first.</em>
</p>

<p align="center">
  <a href="ROADMAP.md"><img src="https://img.shields.io/badge/plan-ROADMAP-8B5CF6?style=for-the-badge" alt="Roadmap"></a>
  <a href="README.md"><img src="https://img.shields.io/badge/↩-docs-6B7280?style=for-the-badge" alt="Docs home"></a>
</p>

---

Entries that close a roadmap item carry the roadmap phase in italics.

## Unreleased

- User docs moved to the suite's docs site, [https://mcp-toolkit.ai-automation-tools.dev/docs/](https://mcp-toolkit.ai-automation-tools.dev/docs/): how to run `mcpfrisk`, the rules, the JSON and SARIF reports and the GitHub Action are pages there, and the README keeps install, the Cronsole templates and the Won't list. SARIF rules' `helpUri` now opens the rule reference page. *Next slices*
- The Cronsole catalog is published at `mcp-toolkit.ai-automation-tools.dev/registry/`, the suite homepage; `mcp-frisk.ai-automation-tools.dev` forwards there.
- Moved into the [MCP Toolkit](../../../README.md) suite repo as `tools/mcp-frisk/` (2026-12-04), next to mcp-tool-rugpull-gate. The repo was renamed `mcp-frisk` → `mcp-toolkit`; the demo is now `mcp-toolkit-demo.ai-automation-tools.dev/mcp-frisk/`. The Cronsole templates run `<clone>/tools/mcp-frisk/dist/cli.js` (0.2.0), and the inventory report's `producer.url` is the suite repo. Install, lint, test and build run from the suite root.

- `CLAUDE.md` is gone: Claude Code reads `AGENTS.md` directly.
- A GitHub App installation token in the `ghs_APPID_JWT` format is now one `plaintext-secret` finding over the whole token. Before, the match stopped at the first `.`, so the last four and the fingerprint came from the JWT header, which every such token shares.

**Added**
- `headersHelper` commands are linted. A remote server's `headersHelper` is a shell command Claude Code runs when it connects, and mcp-frisk skipped remote servers, so a cloned repo's `.mcp.json` could carry one unflagged. The shell, inline-code and secret rules now read it, `project-server` counts it in a repo config, and the JSON report tags the server `execute-shell`. A run with `--fail-on high` can newly fail on such a config. The affected rules' titles now end "command, args or headersHelper" or "env, args or headersHelper". *Next slices*
- Continue's YAML configs. Discovery reads `~/.continue/config.yaml` and every `.yaml` and `.yml` file under a repo's or the home's `.continue/mcpServers/`, with the same rules as the JSON files, and a `.yaml` or `.yml` file named on the command line is read as YAML. The reader (`src/yaml.ts`, no dependency) follows anchors, aliases and `<<` merges; what it can't read makes the file `unparseable` with a line. A run now checks 22 locations. *Next slices*
- Four more clients. Discovery reads Windsurf (`mcp_config.json` in the Devin config folder and `~/.codeium/windsurf*/`, and a repo's `.devin/mcp_config.json`, `.devin/mcp_config.local.json` and legacy `.devin/config.json`), Gemini CLI (`.gemini/settings.json` in the repo and home, `$GEMINI_CLI_HOME`), GitHub Copilot (`~/.copilot/mcp-config.json`, `$COPILOT_HOME`) and Continue (every `.json` file under a repo's or the home's `.continue/mcpServers/`, `$CONTINUE_GLOBAL_DIR`; a file that is one server takes the file's name). Repo files get the same rules as `.mcp.json`, `project-server` included; Gemini's `httpUrl` servers count as remote. A run now checks 21 locations, up from 10. *Next slices*
- SARIF output and a GitHub Action. `--sarif` writes a SARIF 2.1.0 log for GitHub code scanning (`src/sarif.ts`: one result per finding with file, line, level, `security-severity` and a stable fingerprint), validated against the vendored OASIS schema by `scripts/check-sarif.ts` and `tests/sarif.test.ts`. `action.yml` is a composite Action that frisks a repo's MCP configs, uploads the SARIF with `github/codeql-action/upload-sarif` and fails at `fail-on` (default `high`); root CI runs it on a clean checkout and the TrustFall fixture with the upload off. *Next slices*
- Cronsole template catalog and `--repo <dir>`. `scripts/build-registry.ts` writes a Registry v1 catalog to `registry/`: `mcp-frisk-weekly-frisk` (your own per-user configs, Mondays) and `mcp-frisk-repo-frisk` (one repo's configs only), both failing the run at a chosen severity, in the `mcp-frisk` pack, linked from the README's "Schedule it with Cronsole" section. Cronsole can't set a task's working folder, so the new `--repo <dir>` flag reads the repo configs from that folder (exit 2 if it isn't there). CI and `tests/registry.test.ts` run the builder's `--check`; `publish-registry.yml` mirrors `registry/` into `mcp-frisk-site` from `main` and `registry-drift.yml` checks the hosted copy daily. *Next slices*
- Stripe organization keys (`sk_org_`) are named by `plaintext-secret`; Stripe's key docs list the prefix, and it fell through to the low-severity entropy check before. *Upstream check*
- README links [mcp-tool-rugpull-gate](https://github.com/ai-automation-tools/mcp-tool-rugpull-gate), which covers what mcp-frisk won't: tool definitions that change after you approve a server.
- `docs/UPSTREAMS.md` lists every client config format, threat source, key prefix, schema and platform mcp-frisk depends on, for the biweekly upstream check, and `.github/dependabot.yml` raises weekly grouped minor and patch bumps for npm and GitHub Actions.
- Live demo at `https://ai-automation-tools.dev/mcp-frisk/`: `.github/workflows/pages.yml` runs `npm run build` on every push to `main`, stamps the commit into `<meta name="build">` and deploys `_site/` to GitHub Pages. The README carries a Live Demo badge. *Public release*
- Agent skill `skills/mcp-frisk/SKILL.md`: how a coding agent in any repo installs `mcpfrisk` (from source until it's on npm), runs it, reads the text and JSON output and exit codes, gates CI on it, and the traps (unreadable files don't change the exit code, `--fail-on critical` never trips, discovery mixes in the user's own configs without `--home`). Every flag and output field was checked against `--help` and real runs.
- CI checks the inventory report end to end. A new `inventory` job confirms the vendored schema is byte-for-byte the published `https://ai-automation-tools.dev/schemas/agent-inventory/v0.1.json`, runs `mcpfrisk --json` on a fixture home with a planted `bash -c` server holding a fake key (`tests/fixtures/ci-home/`), and fails unless `scripts/check-inventory.ts` finds the report valid and both findings in it. *Public release*
- Build stamp: `site/index.html` carries `<meta name="build" content="__BUILD_SHA__">` for the Pages deploy to fill in. *Public release*
- Paste-and-frisk demo page. `site/index.html` runs `src/demo.ts`, which frisks a pasted config with the CLI's own rule and secret modules and shows the CLI's text report, keys redacted; one click loads a sample with one planted problem of each of the nine rules (fake keys), and a checkbox treats the paste as a repo config. `npm run build` now also writes the page and its modules to `_site/` (`scripts/build-site.ts`). A test drives it with `fetch` and `XMLHttpRequest` stubbed to fail. *Slice 3: Browser demo*
- Repo-borne server rules, TrustFall's shape caught three ways. `inline-code` (high) flags an interpreter handed its program as an arg (`node -e`, `python -c`, `deno eval`, `ruby -e`, `php -r` and kin); `project-server` (info) marks every local-command server in a repo config found by discovery; `auto-enable` (high) fires when a repo's `.claude/settings.json` (or `settings.local.json`, both now discovered) sets `enableAllProjectMcpServers` or lists `enabledMcpjsonServers`. In `--json` a settings file with that finding is its own `kind: other` identity. Fixtures for each, plus a TrustFall-shaped repo. Applies Mike's 2026-11-16 answer in `docs/OPEN-QUESTIONS.md`. *Slice 1: Frisk a config*
- Slice 1b is a release gate: Mike's answer put it in Slice 1, so the roadmap's owner question on it is closed. *Public release*
- Secrets and the inventory report. Two new rules: `plaintext-secret` (high) names Anthropic, OpenAI, Hugging Face, AWS, GitHub and Stripe keys in `env` values and args, and `high-entropy-string` (low) flags random-looking strings with no known prefix; text shows a key only as prefix plus last four. `--json` writes an agent inventory document (schema v0.1, vendored to `schemas/agent-inventory.schema.json`): one `mcp-server` identity per server with a stable id, capability tags, credentials by SHA-256 fingerprint only, and `mcp-frisk/<rule>` findings. `--fail-on <severity>` exits 1 when a finding meets it. Tests validate the JSON against the schema, check every output for the planted keys, and run the CLI with sockets, DNS and child processes trapped. A `.gitleaks.toml` allows the planted fixture keys, which all hold `FAKE`. *Slice 2: Secrets and report*
- `mcpfrisk` finds MCP configs in the current repo (`.mcp.json`, `.vscode/mcp.json`, `.cursor/mcp.json`) and the user's home (Claude Code, Claude Desktop, Cursor, VS Code) on Windows, macOS and Linux paths, parses them as JSONC, and flags shell-injection shapes with four rules (`shell-wrapper`, `command-substitution`, `shell-variable`, `shell-operator`) while `npx -y`, `uvx` and `docker run` pass. Each finding names its rule, server, file and line; unparseable files and entries and unreadable files get a reason. CI now runs on Ubuntu and Windows. *Slice 1: Frisk a config*

**Docs**
- ROADMAP: ticked the `SITE_ORG_DEPLOY_KEY` item. The key lives in the `registry-publish` environment (`main` only), not as a plain repo secret.
- README: status badge now active (was incubating), and the Live Demo badge links to `https://mcp-frisk-demo.ai-automation-tools.dev/`.
- ROADMAP: ticked the `-demo.` subdomain item, which the publish run already set up.
- README usage matches the packed build: an install line (build and `npm pack` from a clone, then `npm install -g`, until it's on npm), the examples run as `mcpfrisk`, and the Won't list now says plainly that it starts no server and makes no network call. Every command was run against the installed tarball. *Public release*
- README "Responsible use" section: defensive use only, on systems you own or may review; never connects to a server, launches a configured command or changes a config; the demo and fixtures are planted and fictional. `SECURITY.md` links to it. *Public release*
- Roadmap rechecked against the org's 2026-11 requirements: the intro names the roadmap routine instead of its days; new release items for the Pillar A schema-in-CI gate, the build stamp and an owner question on whether the auto-start rules are a gate; the live-demo item stamps the build; Slice 1b (auto-start and inline-code rules) heads the next slices; "Move the agent inventory schema public" became "Link the published schema", since the schema is already published at `ai-automation-tools.dev`.
- Gate check in `docs/reports/2026-gate-check.md`: eight existing MCP scanners compared. No maintained offline tool covers the three Musts, so the build continues. *Slice 0: Gate check*
- Threat model in `docs/threat-model.md`: TrustFall, CVE-2026-47751, CVE-2026-57860 and the Miasma worm checked against primary sources, with the spec's mischaracterizations noted and a scope question opened in `docs/OPEN-QUESTIONS.md`. *Slice 0: Gate check*
- ROADMAP: added an Amazon Q Developer discovery item to Next slices. CVE-2026-12957 showed Amazon Q running the servers in a cloned repo's `.amazonq/mcp.json` with no trust prompt, the exact repo-borne attack mcp-frisk exists for, and discovery doesn't read that file yet.
- ROADMAP: added an OpenAI Codex discovery item to Next slices. Codex's docs (read 2026-12-11) say the Codex CLI, IDE extension and ChatGPT desktop app all take MCP servers from `~/.codex/config.toml` and a project's `.codex/config.toml`, the file CVE-2025-61260 abused to run a cloned repo's servers unprompted, and mcp-frisk reads no TOML config yet.

## 2026-11-05

**Added**
- Repo scaffold: a TypeScript CLI (`mcpfrisk`) that prints its version, with `npm run build`, `npm test` and `npm run lint` all passing, an MIT licence, and an `.env.example` that says there are no settings.
- CI on push to `main` and on every PR: lint, test and build. *Public release*
- `SECURITY.md` with private reporting through GitHub and what counts as a vulnerability here. *Public release*
- Demo shell in `site/`: the org source bar, a "coming soon" body, and the app icon (a magnifying glass on the shared dark tile) as its favicon. *Public release*

**Docs**
- Root README, the docs hub, this changelog, and a roadmap that puts Slices 0 to 3 of the build plan above the release line.
- The spec and build plan copied from the private business plan into `docs/product/`, with Mike's approval note applied: the JSON report is an agent inventory document. ADR-001 copied into `docs/decisions/`.
- A full-history secret scan came back clean. *Public release*

---

<p align="center">
  <a href="README.md">← Docs home</a> ·
  <a href="ROADMAP.md">Roadmap →</a>
</p>
