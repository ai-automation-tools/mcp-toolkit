<h1 align="center">🗺️ Roadmap</h1>

<p align="center">
  <em>From the first version to an audit that covers every scope of a setup.</em>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/now-first_version_shipped-2ea44f?style=for-the-badge" alt="Now: first version shipped">
  <a href="README.md"><img src="https://img.shields.io/badge/↩-docs_home-6B7280?style=for-the-badge" alt="Back to docs"></a>
</p>

---

Work queue for mcp-allow-audit, top to bottom. Ticking an item adds its line to the
[changelog](CHANGELOG.md). The tool has no routine of its own yet, so the suite roadmap routine
only builds its first version; these items wait for one. Spec: `docs/ideas/mcp-allow-audit.md` in the
suite repo.

## 🧱 First version (done 2026-12-19)

- [x] Workspace `tools/mcp-allow-audit/`: TypeScript, Node 22.18+, no runtime dependency, pure core with no Node built-ins — done 2026-12-19
- [x] Loader for Claude Code settings files (`permissions.allow`, `deny`, `ask`), tolerant of missing keys and JSONC — done 2026-12-19
- [x] Server list from the `.mcp.json` and `~/.claude.json` shapes, with a small parser of its own — done 2026-12-19
- [x] `dead-rule`, `orphan-allow` and `broad-allow`, each with a firing and a non-firing test — done 2026-12-19
- [x] Text and inventory output, and `--fail-on` — done 2026-12-19
- [x] Browser demo that runs the same core on pasted files — done 2026-12-19
- [x] `tools.json` entry, README row and the docs-site pages — done 2026-12-19

## After the first version

- [ ] `deny-overrides-allow`: an allow that a deny rule in any scope always beats (info)
- [ ] `local-only-grant`: an allow in `settings.local.json` that the committed settings don't have (info), which needs each file's scope
- [ ] A `--dir` mode that finds `.claude/settings*.json` and `.mcp.json` from a project folder
- [ ] SARIF output (`--format sarif`)
- [ ] Check the dead-rule cases against a current Claude Code release and fixture what it does with `ask` and `deny` globs
- [ ] The agent skill (`skills/mcp-allow-audit/SKILL.md`) in the agent-skills catalog
