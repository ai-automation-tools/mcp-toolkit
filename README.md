<a id="readme-top"></a>

<h1 align="center">🔌 MCP Toolkit</h1>

<p align="center">
  <em>Offline checks for the MCP servers your coding agents load: before you first trust a server,<br>and every time its tools change. None of them starts a server, needs an account or touches the network.</em>
</p>

<p align="center">
  <a href="https://mcp-toolkit.ai-automation-tools.dev/"><strong>Homepage »</strong></a>
  ·
  <a href="https://mcp-toolkit-demo.ai-automation-tools.dev/"><strong>Live demos »</strong></a>
  ·
  <a href="docs/ROADMAP.md">Roadmap</a>
  ·
  <a href="https://github.com/ai-automation-tools/mcp-toolkit/issues">Report Bug</a>
  ·
  <a href="https://github.com/ai-automation-tools/mcp-toolkit/issues">Request Feature</a>
</p>

<p align="center">
  <a href="https://mcp-toolkit-demo.ai-automation-tools.dev/"><img src="https://img.shields.io/badge/demos-live-2ea44f?style=for-the-badge" alt="Live demos"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-2ea44f?style=for-the-badge" alt="License: MIT"></a>
</p>

---

## 🧰 The tools

| Tool | Question it answers | Run it as | Docs |
|:---|:---|:---|:---|
| 🔍 [**mcp-frisk**](tools/mcp-frisk/) | Is any MCP config on this machine or in this repo shaped like shell injection, running inline code or holding a plaintext key? | `mcpfrisk` | [README](tools/mcp-frisk/README.md) · [demo](https://mcp-toolkit-demo.ai-automation-tools.dev/mcp-frisk/) |
| 🔒 [**mcp-tool-rugpull-gate**](tools/mcp-tool-rugpull-gate/) | I approved this server's tools. What has it changed since, and how risky is the change? | `rugpull-gate check`, or the GitHub Action | [README](tools/mcp-tool-rugpull-gate/README.md) · [demo](https://mcp-toolkit-demo.ai-automation-tools.dev/mcp-tool-rugpull-gate/) |
| ⚔️ [**mcp-tool-clash**](tools/mcp-tool-clash/) | Do any of my MCP servers' tools fight each other: the same name, a look-alike name, or a description that talks about another server's tool? | `mcp-tool-clash <folder>` | [README](tools/mcp-tool-clash/README.md) · [demo](https://mcp-toolkit-demo.ai-automation-tools.dev/mcp-tool-clash/) |
| 🛡️ [**mcp-allow-audit**](tools/mcp-allow-audit/) | Do my MCP permission rules do what I think: any that do nothing, approve a server I don't have, or cover a write tool? | `mcp-allow-audit <settings.json> <.mcp.json>` | [README](tools/mcp-allow-audit/README.md) · [demo](https://mcp-toolkit-demo.ai-automation-tools.dev/mcp-allow-audit/) |
| 👁️ [**mcp-hidden-text**](tools/mcp-hidden-text/) | Do my MCP servers' tools carry text I can't see but the model reads: invisible Unicode, bidi controls, terminal escapes or hidden markup? | `mcp-hidden-text <folder>` | [README](tools/mcp-hidden-text/README.md) · [demo](https://mcp-toolkit-demo.ai-automation-tools.dev/mcp-hidden-text/) |

They cover the moments a server can hurt you: mcp-frisk before you first use it, rugpull-gate
after you've approved it, mcp-tool-clash when several servers share one agent, mcp-allow-audit for the approvals you gave them, and mcp-hidden-text for what you couldn't see when you gave them. All write the Agent Security Suite's
[inventory format](https://ai-automation-tools.dev/schemas/agent-inventory/v0.1.json), so their
findings land in the same place as the org's other security tools.

## 🚀 Quick start

No tool is on npm yet. Build them from a clone, with Node 22.18 or newer:

```bash
git clone https://github.com/ai-automation-tools/mcp-toolkit.git
cd mcp-toolkit
npm install        # one install for every tool (npm workspaces)
npm run build      # builds every tool
npm test           # tests every tool
```

Then run a tool from its folder, as its README shows: `cd tools/mcp-frisk`,
`cd tools/mcp-tool-rugpull-gate`, `cd tools/mcp-tool-clash`, `cd tools/mcp-allow-audit` or `cd tools/mcp-hidden-text`. In GitHub Actions, rugpull-gate runs without a clone:

```yaml
- uses: ai-automation-tools/mcp-toolkit/tools/mcp-tool-rugpull-gate@main   # pin a commit SHA
  with:
    tools-list: mcp/helpdesk.tools-list.json
```

## 🗂️ What's in here

| Path | What it is |
|:---|:---|
| [`tools/<tool>/`](tools/) | One folder per tool: its own `package.json`, source, tests, demo page, docs, agent skill and `SECURITY.md` (mcp-frisk adds its Cronsole catalog, rugpull-gate its `action.yml`) |
| [`tools.json`](tools.json) | Every tool, one entry each: the demo deploy publishes it and the homepage draws its tool cards from it |
| [`site/`](site/) | The demo index that links each tool's demo |
| [`docs/`](docs/README.md) | The suite [roadmap](docs/ROADMAP.md) and [changelog](docs/CHANGELOG.md). Each tool keeps its own under `tools/<tool>/docs/` |
| [`.github/workflows/`](.github/workflows/) | CI over every tool (Ubuntu and Windows, plus the Action run the way another repo runs it), the demo site, and the Cronsole catalog publish and drift checks |

## ➕ Adding a tool

A new MCP tool comes here as `tools/<name>/`, not as a new repo. It needs a `package.json` with
`build`, `test` and `lint` scripts (the root runs them across every workspace), a demo built to
`_site/` that uses relative paths only, a row in the table above, a link in
[`site/index.html`](site/index.html), and an entry in [`tools.json`](tools.json): the Pages workflow
publishes every tool it lists, and the homepage draws its tool card from it. `npm test` fails until all
three match `tools/`. Its user docs go in `mcp-toolkit-site`'s `docs/`, and its card icon in that repo's
`icons/<name>.svg`.

## 📄 License

MIT. See [LICENSE](LICENSE).

<p align="right">(<a href="#readme-top">back to top</a>)</p>

---

<p align="center">
  <a href="docs/README.md">Docs</a> · <a href="SECURITY.md">Security</a> · <a href="LICENSE">License</a>
</p>
