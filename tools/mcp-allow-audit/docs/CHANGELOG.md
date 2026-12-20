<h1 align="center">📋 mcp-allow-audit Changelog</h1>

<p align="center">
  <em>What changed in mcp-allow-audit, newest first.</em>
</p>

<p align="center">
  <a href="ROADMAP.md"><img src="https://img.shields.io/badge/plan-ROADMAP-8B5CF6?style=for-the-badge" alt="Roadmap"></a>
  <a href="README.md"><img src="https://img.shields.io/badge/↩-docs-6B7280?style=for-the-badge" alt="Docs home"></a>
</p>

---

Entries that close a roadmap item carry the roadmap phase in italics.

## Unreleased

- *First version* The `mcp-allow-audit` CLI: loads Claude Code settings files and MCP config files (`.mcp.json`, `~/.claude.json`, JSONC allowed), runs `dead-rule`, `orphan-allow` and `broad-allow` on the `mcp__` permission rules and prints text or an agent inventory document, failing at `--fail-on` (default high). `--tools` reads a folder of saved `tools/list` files so a whole-server approval names the write tools it covers. A browser demo runs the same engine on a fictional setup with five planted problems.
