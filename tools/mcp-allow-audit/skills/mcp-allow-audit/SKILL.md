---
name: mcp-allow-audit
description: >-
  Run mcp-allow-audit, an offline audit of the MCP permission rules in Claude Code settings files:
  rules Claude Code skips (parentheses, unanchored globs), approvals for servers no config defines,
  and whole-server approvals (mcp__files__*) that cover write tools. Use when the user asks whether
  their allow rules are doing what they think, or before trusting a cloned repo's settings. Defensive
  use only, on setups the user owns or is authorized to review. Source:
  github.com/ai-automation-tools/mcp-toolkit, tools/mcp-allow-audit (MIT).
---

# mcp-allow-audit

Run `node tools/mcp-allow-audit/dist/cli.js <settings.json ...> <.mcp.json ...>` (after
`npm run build` in the suite repo). Add `--tools <folder>` with saved `<server>.json` tools/list
files so a whole-server approval names the write tools it covers. It prints each problem with the
reason, or `--format inventory` for the Agent Security Suite format. Exit 1 means a finding at or
above `--fail-on` (default `high`). It reads files only: no network, no server process. It reports;
it never edits a settings file.
