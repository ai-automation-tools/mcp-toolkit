<h1 align="center">🗺️ Roadmap</h1>

<p align="center">
  <em>From two single-tool repos to one MCP suite that new tools join as folders.</em>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/now-after_public_release-F59E0B?style=for-the-badge" alt="Now: after public release">
  <img src="https://img.shields.io/badge/stage-public_since_2026--11--27-2ea44f?style=for-the-badge" alt="Stage: public since 2026-11-27">
  <a href="../README.md"><img src="https://img.shields.io/badge/↩-README-6B7280?style=for-the-badge" alt="Back to README"></a>
</p>

---

Worked by the suite roadmap routine (`mcp-toolkit-roadmap`, weekly), top to bottom, one item per run:
suite-wide work, and a brand-new `tools/<name>/` for each *New tool* item. Each existing tool's roadmap is
`tools/<tool>/docs/ROADMAP.md`, worked by that tool's roadmap routine. **Every item above `## After public release` is a go-live gate** for the
suite. Ticking an item adds its line to the [changelog](CHANGELOG.md) and updates any doc it made
stale, in the same commit.

## 🧱 Phase 1: One repo (done 2026-12-04)

- [x] mcp-frisk in `tools/mcp-frisk/`, mcp-tool-rugpull-gate imported with its history into `tools/mcp-tool-rugpull-gate/` — done 2026-12-04: `git subtree add`
- [x] npm workspaces, one lockfile; `npm run lint`, `npm test`, `npm run build` at the root run both tools — done 2026-12-04
- [x] One CI (Ubuntu and Windows) with each tool's extra checks, including rugpull-gate's Action as `uses: ./tools/mcp-tool-rugpull-gate`; one Pages site serving `/mcp-frisk/`, `/mcp-tool-rugpull-gate/` and an index. The root workflows use checkout v7, setup-node v7, upload-pages-artifact v5 and deploy-pages v5, as the NHI Toolkit does — done 2026-12-04
- [x] Repo, demo, clone and Action URLs in both tools point at `mcp-toolkit`; mcp-frisk's Cronsole templates run `tools/mcp-frisk/dist/cli.js` (0.2.0) — done 2026-12-04

## 🏷️ Phase 2: Rename and hosts (done 2026-12-06)

- [x] Repo renamed `mcp-frisk` → `mcp-toolkit` — done 2026-12-04: GitHub redirects the old URLs; topics and description set
- [x] Pages custom domain `mcp-toolkit-demo.ai-automation-tools.dev`, HTTPS enforced; `/`, `/mcp-frisk/` and `/mcp-tool-rugpull-gate/` answer 200 — done 2026-12-04. `mcp-frisk-demo.` no longer serves anything; `mcp-tool-rugpull-gate-demo.` still serves the archived repo's last build
- [x] Both tool homepages (`mcp-frisk-site`, `mcp-tool-rugpull-gate-site`) link the suite repo, the new demo paths and the suite clone steps — done 2026-12-04: mcp-frisk-site #3, mcp-tool-rugpull-gate-site #2. `mcp-frisk-site` keeps serving the Cronsole catalog, which `publish-registry.yml` mirrors from `tools/mcp-frisk/registry/` (the first publish after the move ran green)
- [x] `mcp-tool-rugpull-gate` archived with a README pointing here — done 2026-12-04: mcp-tool-rugpull-gate #23. Existing `uses: ai-automation-tools/mcp-tool-rugpull-gate@<sha>` steps keep working: an archived repo stays readable
- [x] One suite homepage at `mcp-toolkit.ai-automation-tools.dev` covering both tools, with the Cronsole catalog at `/registry/`; the two tool homepages forward to it — done 2026-12-04: `mcp-frisk-site` renamed `mcp-toolkit-site` (mcp-toolkit-site #4); `publish-registry.yml` merges every `tools/<tool>/registry/` (only mcp-frisk has one today); `--published` compares only mcp-frisk's entries
- [x] Local clone folder `Live_Apps/mcp-frisk` → `Live_Apps/mcp-toolkit`, archived clone to `Repos/Archive/mcp-tool-rugpull-gate`; then the four jobs' `repo`, the two `fleet.json` paths and REPOS.md (`Update-RepoInventory.ps1`) follow. Done 2026-12-06: the clone is `Mike_IAM/Repos/mcp-toolkit` (restructure phase 2), the archived clone is in `Repos/Archive/mcp-tool-rugpull-gate`, and the jobs, `fleet.json` and REPOS.md follow.

## 🔗 Phase 3: Everything that named the old repos (done 2026-12-04)

- [x] Routines: `fleet.json`, the two roadmap and two upstream jobs (suite repo, per-tool branch prefixes `roadmap/auto-<tool>`, `upstream/auto-<tool>`, prompts read `tools/<tool>/`), one `org-pr-sweep` row that also holds `tools/mcp-tool-rugpull-gate/action.yml` — done 2026-12-04: claude-routines ff6baf0. Neither tool was in `surfaces.json`
- [x] Landing page cards, Pillar A line, `docs/LINKS.md` and `ORG-MAP.md`; apex GitHub list and `docs/LINKS.md`; `favicons.md` and `Icons/mcp-toolkit.svg` — done 2026-12-04: landing page #112 (then one suite card), apex cb1f67e, mikesailab-docs 18efdfa
- [x] org-docs: Agent Security Suite members table, app-homepage playbook rows, release-checklist hosts, org README repo row, `ORG-REPO-RESOURCES.md` — done 2026-12-04 (committed by the daily Org Docs Commit job)
- [x] `agent-skills` lists both skills from `tools/<tool>/skills/` — done 2026-12-04: agent-skills #156 (the catalog scan; neither skill is in `tool-skills.json`)

## 🚦 Public release

- [x] Public: the repo kept mcp-frisk's public status; rugpull-gate's code was public too (both since 2026-11-27) — done 2026-12-04

## After public release

Nothing below blocks go-live.

### 🛡️ Baseline audit fixes (2026-12-09)

- [ ] **Release workflow.** `.github/workflows/release.yml` runs on a `v*` tag: lint, test and build, then packs both workspaces (`npm pack -w tools/<name>`) and attaches both tarballs plus a `SHA256SUMS` file to a GitHub release. Only that job gets `permissions: contents: write`; nothing publishes to npm yet. Done when `actionlint` passes and a `workflow_dispatch` dry run (no release created) builds the assets and the checksum file. *(ECC baseline audit, 2026-12-09)*
- [ ] **First release: `0.1.0` on npm.** Bump both packages from `0.0.0`, add an `NPM_TOKEN` secret, add `npm publish --provenance` to the release workflow and push the first `v0.1.0` tag, so the README's `npx mcpfrisk` runs. *(ECC baseline audit, 2026-12-09)* 🔒 Needs owner

### 🧰 New tools

One item per tool the org pipeline handed this suite (its ledger row says `handed-off`), queued by the
suite roadmap routine and built as `tools/<name>/`: the build plan's first usable version, its demo, its
`tools.json` entry and its docs-site pages. Picked before anything else.

- [x] **New tool: `mcp-tool-clash`**: reads the saved `tools/list` of every MCP server in one setup and flags duplicate tool names, look-alike names and descriptions that talk about another server's tools. Spec: [`docs/ideas/mcp-tool-clash.md`](ideas/mcp-tool-clash.md) — done 2026-12-12: `tools/mcp-tool-clash/` with the three rules, text and inventory output and a browser demo; wired into `tools.json`, the README and the demo index; user docs in `mcp-toolkit-site` (docs pages `mcp-tool-clash-usage.html` and `mcp-tool-clash-rules.html`)
- [x] **New tool: `mcp-allow-audit`**: reads an agent's MCP permission rules (Claude Code `permissions.allow`/`deny` across user, project and local settings) and flags rules that do nothing, approvals for servers that aren't configured and whole-server grants that cover write tools. Spec: [`docs/ideas/mcp-allow-audit.md`](ideas/mcp-allow-audit.md) — done 2026-12-19: `tools/mcp-allow-audit/` with `dead-rule`, `orphan-allow` and `broad-allow`, text and inventory output and a browser demo; wired into `tools.json`, the README and the demo index; user docs in `mcp-toolkit-site` (docs pages `mcp-allow-audit-usage.html` and `mcp-allow-audit-rules.html`)
- [x] **New tool: `mcp-hidden-text`**: reads the saved `tools/list` of MCP servers and flags text a person can't see but a model reads: invisible Unicode, bidi controls, terminal escapes, HTML comments and hidden Markdown in tool names, descriptions and schemas. Spec: [`docs/ideas/mcp-hidden-text.md`](ideas/mcp-hidden-text.md). — done 2026-12-27: `tools/mcp-hidden-text/` with `invisible-unicode`, `bidi-control`, `terminal-escape`, `hidden-markup` and `encoded-blob`, text and inventory output with every hidden character escaped, and a browser demo; wired into `tools.json`, the README and the demo index; user docs in `mcp-toolkit-site` (docs pages `mcp-hidden-text-usage.html` and `mcp-hidden-text-rules.html`)
- [ ] **New tool: `mcp-hint-check`**: reads the saved `tools/list` of MCP servers and flags tools annotated as read-only or non-destructive whose name, description or inputs say otherwise. Spec: [`docs/ideas/mcp-hint-check.md`](ideas/mcp-hint-check.md).

### ⏱️ Schedule with Cronsole

- [ ] **Publish `mcp-allow-audit` as a Cronsole template.** What: one weekly template, `mcp-allow-audit-weekly`, running `node tools/mcp-allow-audit/dist/cli.js <settings and .mcp.json files> --fail-on high` over the user's own Claude Code setup (offline, read-only, no secrets; exit 1 means a finding). Why: allow rules pile up from one-click approvals, so a developer would want the audit weekly without remembering to run it. Where: a builder in `tools/mcp-allow-audit/scripts/` writing `tools/mcp-allow-audit/registry/` (modelled on [`mcp-frisk`'s](../tools/mcp-frisk/scripts/build-registry.ts), or Edge Spectrum's `site/scripts/build-registry.mjs`), which `publish-registry.yml` already merges; extend its `--published` check, which compares only mcp-frisk's entries. **Done when:** the builder emits the template, its `--check` runs in CI, `https://mcp-toolkit.ai-automation-tools.dev/registry/index.json` lists it, and the README links the [Cronsole gallery](https://cronsole.ai-automation-tools.dev/).

### Growth

The suite's routines work each tool's own roadmap (`tools/<tool>/docs/ROADMAP.md`); the runway checks count those too.

- [x] The next MCP tool lands as `tools/<name>/`, not a new repo — done 2026-12-10: new tools arrive only through this roadmap. The org pipeline no longer folds repos into the suite; incubate hands a suite idea off and `mcp-toolkit-roadmap` queues it under *New tools*
