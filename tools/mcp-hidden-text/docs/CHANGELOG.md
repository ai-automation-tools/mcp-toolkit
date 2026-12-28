<h1 align="center">📋 mcp-hidden-text Changelog</h1>

<p align="center">
  <em>What changed in mcp-hidden-text, newest first.</em>
</p>

<p align="center">
  <a href="ROADMAP.md"><img src="https://img.shields.io/badge/plan-ROADMAP-8B5CF6?style=for-the-badge" alt="Roadmap"></a>
  <a href="README.md"><img src="https://img.shields.io/badge/↩-docs-6B7280?style=for-the-badge" alt="Docs home"></a>
</p>

---

Entries that close a roadmap item carry the roadmap phase in italics.

## Unreleased

- *First version* The `mcp-hidden-text` CLI: loads a folder (or list) of saved `tools/list` files, one per server, checks every string and property name in each tool with `invisible-unicode`, `bidi-control`, `terminal-escape`, `hidden-markup` and `encoded-blob`, and prints text or an agent inventory document with every hidden character escaped, failing at `--fail-on` (default high). A browser demo runs the same engine on three fictional servers.
