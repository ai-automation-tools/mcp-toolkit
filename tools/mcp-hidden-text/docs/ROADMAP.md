<h1 align="center">🗺️ Roadmap</h1>

<p align="center">
  <em>From the first version to a hidden-text check that fits into code review.</em>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/now-first_version_shipped-2ea44f?style=for-the-badge" alt="Now: first version shipped">
  <a href="README.md"><img src="https://img.shields.io/badge/↩-docs_home-6B7280?style=for-the-badge" alt="Back to docs"></a>
</p>

---

Work queue for mcp-hidden-text, top to bottom. Ticking an item adds its line to the
[changelog](CHANGELOG.md). The tool has no routine of its own yet, so the suite roadmap routine
only builds its first version; these items wait for one. Spec: `docs/ideas/mcp-hidden-text.md` in the
suite repo.

## 🧱 First version (done 2026-12-27)

- [x] Workspace `tools/mcp-hidden-text/`: TypeScript, Node 22.18+, no runtime dependency, pure core with no Node built-ins — done 2026-12-27
- [x] Loader for saved `tools/list` files and a walk of every string in a tool, with its JSON path — done 2026-12-27
- [x] `invisible-unicode`, `bidi-control`, `terminal-escape`, `hidden-markup` and `encoded-blob`, each with a firing and a non-firing test — done 2026-12-27
- [x] Text and inventory output and `--fail-on`; findings never print the raw characters — done 2026-12-27
- [x] Browser demo that runs the same core on pasted files — done 2026-12-27
- [x] `tools.json` entry, README row and the docs-site pages — done 2026-12-27

## After the first version

- [ ] SARIF output (`--format sarif`) located on the tool's line in each server file, validated against the vendored SARIF schema as rugpull-gate does
- [ ] Check prompts and resources (`prompts/list`, `resources/list`) the same way as tools
- [ ] A GitHub Action that runs the check on a committed folder of tool lists
- [ ] Check variation selectors against the Unicode variation sequence lists, so one selector per symbol can't carry data
- [ ] The agent skill (`skills/mcp-hidden-text/SKILL.md`) in the agent-skills catalog
