<h1 align="center">🗺️ Roadmap</h1>

<p align="center">
  <em>From the first version to a clash check that reads what the other tools in the suite save.</em>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/now-first_version_shipped-2ea44f?style=for-the-badge" alt="Now: first version shipped">
  <a href="README.md"><img src="https://img.shields.io/badge/↩-docs_home-6B7280?style=for-the-badge" alt="Back to docs"></a>
</p>

---

Work queue for mcp-tool-clash, top to bottom. Ticking an item adds its line to the
[changelog](CHANGELOG.md). The tool has no routine of its own yet, so the suite roadmap routine
only builds its first version; these items wait for one. Spec: `docs/ideas/mcp-tool-clash.md` in the
suite repo.

## 🧱 First version (done 2026-12-12)

- [x] Workspace `tools/mcp-tool-clash/`: TypeScript, Node 22.18+, no runtime dependency, pure core with no Node built-ins — done 2026-12-12
- [x] Loader for a folder of `<server>.json` tools/list files, tolerant of a bare array or a `{ "tools": [...] }` object — done 2026-12-12
- [x] The three rules, each with a firing and a non-firing test — done 2026-12-12
- [x] Text and inventory output, and `--fail-on` — done 2026-12-12
- [x] Browser demo that runs the same core on pasted files — done 2026-12-12
- [x] `tools.json` entry, README row and the docs-site pages — done 2026-12-12

## After the first version

- [ ] SARIF output (`--format sarif`) located on the tool's line in each server file, validated against the vendored SARIF schema as rugpull-gate does
- [ ] Read the pinned definitions in a `mcp-tool-rugpull-gate` lock file as one server's tool list
- [ ] A GitHub Action that runs the check on a committed folder of tool lists
- [ ] Tune the `duplicate-name` description-overlap threshold and the `cross-server-reference` word list on real tool lists
- [ ] The agent skill (`skills/mcp-tool-clash/SKILL.md`) in the agent-skills catalog
