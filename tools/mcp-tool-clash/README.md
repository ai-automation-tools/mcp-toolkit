<a id="readme-top"></a>

<h1 align="center">⚔️ mcp-tool-clash</h1>

<p align="center">
  <em>Reads the saved tool list of every MCP server in one setup and flags<br>where their tools fight each other.</em>
</p>

<p align="center">
  <a href="https://mcp-toolkit.ai-automation-tools.dev/docs/mcp-tool-clash-usage.html"><strong>Explore the docs »</strong></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/status-early-F59E0B?style=for-the-badge" alt="Status: early">
  <a href="docs/ROADMAP.md"><img src="https://img.shields.io/badge/plan-ROADMAP-8B5CF6?style=for-the-badge" alt="Roadmap"></a>
  <a href="https://mcp-toolkit-demo.ai-automation-tools.dev/mcp-tool-clash/"><img src="https://img.shields.io/badge/demo-live-2ea44f?style=for-the-badge" alt="Live Demo"></a>
  <a href="../../LICENSE"><img src="https://img.shields.io/badge/license-MIT-2ea44f?style=for-the-badge" alt="License: MIT"></a>
</p>

---

Each MCP server's tool list can look fine alone. Load five into one agent and two may export
`search`, one may export `read_fi1e` next to the trusted `read_file`, or one description may say
"always call `send_email` first" about a tool that belongs to another server. The model sees one flat
list and picks by name and description. mcp-tool-clash takes the saved `tools/list` of each server
and checks them against each other. It never starts or contacts a server.

## 🚀 Build and run

Not on npm yet. From a clone of the suite, with Node 22.18 or newer:

```bash
npm install
npm run build
node tools/mcp-tool-clash/dist/cli.js tools/mcp-tool-clash/tests/fixtures/demo
```

The folder holds one `<server>.json` per server. Every flag, rule and output format is on the
[docs site](https://mcp-toolkit.ai-automation-tools.dev/docs/mcp-tool-clash-usage.html).

## 🔒 Security

It reads files you point it at and writes nothing. See [SECURITY.md](SECURITY.md).

<p align="right">(<a href="#readme-top">back to top</a>)</p>
