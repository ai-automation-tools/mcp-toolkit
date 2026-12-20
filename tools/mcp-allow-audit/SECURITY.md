# Security Policy

mcp-allow-audit is a security tool: people will trust its "no problems found". A rule it calls fine
that isn't is the worst bug it can have, so we take reports about it seriously.

## Reporting a vulnerability

**Please don't open a public issue for a security vulnerability.**

1. Go to the repository's **Security** tab, then **Report a vulnerability** (GitHub Private
   Vulnerability Reporting).
2. Describe the issue, its impact, and the steps to reproduce it. A proof of concept helps.

We aim to acknowledge a report within a few days and keep you posted while we fix it.

## Scope

mcp-allow-audit runs entirely on your machine, or entirely in your browser tab for the demo. There
is no hosted service, no account and no telemetry. The surfaces that matter most:

- **A missed problem.** A whole-server approval for a server that isn't configured, or one that
  covers a write tool, must not be reported as fine. Neither must a rule Claude Code skips.
- **Hostile input.** A settings file, MCP config or `tools/list` file is untrusted. It is parsed as
  JSON and never evaluated. Input that makes the tool run code, hang, or crash with a stack trace that
  leaks file contents is in scope.
- **Network and execution.** The CLI and the demo make no network calls, start no MCP server and
  spawn no process. A code path that does, including the demo sending pasted JSON anywhere, is in
  scope.

### Not vulnerabilities (by design)

- A rule the tool doesn't read: `Bash(...)`, `Read(...)` and sandbox settings are out of scope.
- Whether a server can be trusted. The tool reports what a rule covers and leaves that call to you.
