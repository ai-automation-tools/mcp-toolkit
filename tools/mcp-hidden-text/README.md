<a id="readme-top"></a>

<h1 align="center">👁️ mcp-hidden-text</h1>

<p align="center">
  <em>Reads the saved tool list of your MCP servers and shows the text<br>you can't see but the model reads.</em>
</p>

<p align="center">
  <a href="https://mcp-toolkit.ai-automation-tools.dev/docs/mcp-hidden-text-usage.html"><strong>Explore the docs »</strong></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/status-early-F59E0B?style=for-the-badge" alt="Status: early">
  <a href="docs/ROADMAP.md"><img src="https://img.shields.io/badge/plan-ROADMAP-8B5CF6?style=for-the-badge" alt="Roadmap"></a>
  <a href="https://mcp-toolkit-demo.ai-automation-tools.dev/mcp-hidden-text/"><img src="https://img.shields.io/badge/demo-live-2ea44f?style=for-the-badge" alt="Live Demo"></a>
  <a href="../../LICENSE"><img src="https://img.shields.io/badge/license-MIT-2ea44f?style=for-the-badge" alt="License: MIT"></a>
</p>

---

You approve an MCP server after reading its tool descriptions. What you read and what the model gets
can differ: Unicode tag characters draw nothing yet spell whole sentences, a right-to-left override
reorders what you see, a terminal escape erases a line, an HTML comment vanishes from a rendered view.
mcp-hidden-text takes the saved `tools/list` of each server and reports every one of them, with the
characters written as `U+XXXX`. It never starts or contacts a server.

## 🚀 Build and run

Not on npm yet. From a clone of the suite, with Node 22.18 or newer:

```bash
npm install
npm run build
node tools/mcp-hidden-text/dist/cli.js tools/mcp-hidden-text/tests/fixtures/demo
```

The folder holds one `<server>.json` per server. Every flag, rule and output format is on the
[docs site](https://mcp-toolkit.ai-automation-tools.dev/docs/mcp-hidden-text-usage.html).

## 🔒 Security

It reads files you point it at and writes nothing. See [SECURITY.md](SECURITY.md).

<p align="right">(<a href="#readme-top">back to top</a>)</p>
