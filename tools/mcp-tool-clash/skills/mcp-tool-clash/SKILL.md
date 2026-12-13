---
name: mcp-tool-clash
description: >-
  Run mcp-tool-clash, an offline check of the saved tools/list of every MCP server in one setup:
  duplicate tool names, look-alike names (read_file vs read_fi1e) and descriptions that tell the
  model to use another server's tool. Use when the user loads several MCP servers into one agent
  and asks whether their tools collide, shadow each other or could be confused. Defensive use only,
  on servers the user owns or is authorized to review. Source:
  github.com/ai-automation-tools/mcp-toolkit, tools/mcp-tool-clash (MIT).
---

# mcp-tool-clash

Save each server's `tools/list` response as `<server>.json` in one folder, then run
`node tools/mcp-tool-clash/dist/cli.js <folder>` (after `npm run build` in the suite repo). It
prints each clash with the reason, or `--format inventory` for the Agent Security Suite format.
Exit 1 means a finding at or above `--fail-on` (default `high`). It reads files only: no network,
no server process. It reports clashes; it does not rename tools or block calls.
