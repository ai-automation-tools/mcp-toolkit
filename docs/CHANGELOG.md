<h1 align="center">📝 Changelog</h1>

<p align="center">
  <em>Suite-wide changes. Each tool's own changes are in <code>tools/&lt;tool&gt;/docs/CHANGELOG.md</code>.</em>
</p>

---

## 2027-01-01

- Docs: `docs/ideas/` has an index, linked from the docs hub.

## 2026-12-31

- Roadmap: queued the idea `mcp-hint-check` (tool annotations that contradict the tool) under *New tools*, spec in `docs/ideas/mcp-hint-check.md`.

## 2026-12-27

- *New tools* Built `tools/mcp-hidden-text/`, the first version from its idea file: every string and property name in each saved tool is checked with `invisible-unicode`, `bidi-control`, `terminal-escape`, `hidden-markup` and `encoded-blob`; text and agent-inventory output with every hidden character escaped, `--fail-on`, and a browser demo. Wired into `tools.json`, the README and the demo index; user docs in `mcp-toolkit-site` (`mcp-hidden-text-usage.html` and `mcp-hidden-text-rules.html`).

## 2026-12-21

- Roadmap: queued publishing `mcp-allow-audit` as a weekly Cronsole template.

## 2026-12-19

- *New tools* Built `tools/mcp-allow-audit/`, the first version from its idea file: loader for Claude Code settings files and MCP configs, the three config-only rules (`dead-rule`, `orphan-allow`, `broad-allow`), text and inventory output with `--fail-on`, `--tools` for saved tool lists, and a browser demo. Wired into `tools.json`, the README and the demo index; user docs in `mcp-toolkit-site` (`mcp-allow-audit-usage.html` and `mcp-allow-audit-rules.html`).

## 2026-12-17

- Roadmap: queued the idea `mcp-hidden-text` (invisible and hidden text in MCP tool definitions) under *New tools*, spec in `docs/ideas/mcp-hidden-text.md`.

## 2026-12-12

- *New tools* Built `tools/mcp-tool-clash/`, the first version from its idea file: the loader for saved `tools/list` files, the three rules (`duplicate-name`, `lookalike-name`, `cross-server-reference`), text and agent-inventory output, a browser demo on three fictional servers, its `tools.json` entry, README row and demo-index link.

## 2026-12-10

- README: dropped the paragraph on merging a report into AI Security Command Center with `ascc inventory --import`. ASCC was archived 2026-12-10.
- Roadmap: queued the idea `mcp-tool-clash` (cross-server tool name and shadowing check) under *New tools*, spec in `docs/ideas/mcp-tool-clash.md`.
- Roadmap: queued the idea `mcp-allow-audit` (MCP permission-rule audit) under *New tools*, spec in `docs/ideas/mcp-allow-audit.md`.
- Roadmap: new MCP tools now arrive only through this roadmap. The suite roadmap routine `mcp-toolkit-roadmap` works it weekly, queues ideas the org pipeline hands off under a new *New tools* section and builds each as `tools/<name>/`; the pipeline no longer folds repos into the suite.
- `tools.json` at the root lists every tool. The Pages workflow publishes it at `/tools.json` and copies the demo of every tool it names, and the homepage draws its tool cards from it, so a new tool reaches the homepage with its PR. `tests/tools-manifest.test.mjs`, run by `npm test`, fails when a folder under `tools/`, its README row or its demo-index link is missing from it. The README's tool-count badge is gone.

## 2026-12-09

- Roadmap: Phase 2 marked done (2026-12-06) and the badge moved to after public release. Removed the open "one suite homepage" item under Growth: it duplicated the Phase 2 item done on 2026-12-04 (mcp-toolkit-site #4).

## 2026-12-08

- *Security* A root `.gitleaksignore` suppresses one gitleaks false positive in history: the planted fake Stripe test key in the secret detector's fixture, at its path from before the move to `tools/mcp-frisk/`, which `.gitleaks.toml` no longer covers.

## 2026-12-07

- *Docs* The root README links AI Security Command Center and shows how a mcp-frisk or rugpull-gate inventory report reaches `ascc inventory --import`.

## 2026-12-04

- *Docs* Added `docs/README.md` as the docs hub (suite roadmap and changelog, links to each tool's docs) and a closing nav row on the root README.
- *Phase 2* One suite homepage, `mcp-toolkit.ai-automation-tools.dev`, replaces the two tool homepages, which forward to it. The Cronsole catalog moves there; `publish-registry.yml` merges every tool's `registry/`.
- *Phase 2* Repo renamed `mcp-toolkit`; demos live at `mcp-toolkit-demo.ai-automation-tools.dev` with HTTPS; both tool homepages point here; `mcp-tool-rugpull-gate` archived. *Phase 3* Routines, landing page, apex, org docs, favicons and the agent-skills catalog follow the move.
- *Phase 1* Folded mcp-tool-rugpull-gate into this repo with its history, as
  `tools/mcp-tool-rugpull-gate/`, and moved mcp-frisk to `tools/mcp-frisk/`. npm workspaces with
  one lockfile; one CI over both tools on Ubuntu and Windows, with rugpull-gate's Action run from
  its folder; one Pages site with both demos under `/<tool>/` and an index. mcp-frisk's Cronsole
  templates point at the new path (0.2.0); the Action is now
  `ai-automation-tools/mcp-toolkit/tools/mcp-tool-rugpull-gate`.
