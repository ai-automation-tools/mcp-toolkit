<a id="readme-top"></a>

<h1 align="center">🛡️ mcp-allow-audit</h1>

<p align="center">
  <em>Reads an agent's MCP permission rules and flags the ones that do nothing,<br>approve a server that isn't there, or cover more than you meant.</em>
</p>

<p align="center">
  <a href="https://mcp-toolkit.ai-automation-tools.dev/docs/mcp-allow-audit-usage.html"><strong>Explore the docs »</strong></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/status-early-F59E0B?style=for-the-badge" alt="Status: early">
  <a href="docs/ROADMAP.md"><img src="https://img.shields.io/badge/plan-ROADMAP-8B5CF6?style=for-the-badge" alt="Roadmap"></a>
  <a href="https://mcp-toolkit-demo.ai-automation-tools.dev/mcp-allow-audit/"><img src="https://img.shields.io/badge/demo-live-2ea44f?style=for-the-badge" alt="Live Demo"></a>
  <a href="../../LICENSE"><img src="https://img.shields.io/badge/license-MIT-2ea44f?style=for-the-badge" alt="License: MIT"></a>
</p>

---

Coding agents let you pre-approve MCP tools so the prompts stop: in Claude Code, `permissions.allow`
entries such as `mcp__github__*`. Those rules drift from the setup they were written for. A rule
written with parentheses is skipped, so it does nothing. An approval for `mcp__notes__*` outlives the
`notes` server, and the next server given that name inherits it. A `mcp__files__*` approval covers
`delete_file` as well as `read_file`. mcp-allow-audit reads the settings files and the MCP configs of
one setup and says which. It never starts or contacts a server and never edits a file.

## 🚀 Build and run

Not on npm yet. From a clone of the suite, with Node 22.18 or newer:

```bash
npm install
npm run build
node tools/mcp-allow-audit/dist/cli.js tools/mcp-allow-audit/tests/fixtures/demo/.mcp.json tools/mcp-allow-audit/tests/fixtures/demo/settings.local.json
```

Every flag, rule and output format is on the
[docs site](https://mcp-toolkit.ai-automation-tools.dev/docs/mcp-allow-audit-usage.html).

## 🔒 Security

It reads files you point it at and writes nothing. See [SECURITY.md](SECURITY.md).

<p align="right">(<a href="#readme-top">back to top</a>)</p>
