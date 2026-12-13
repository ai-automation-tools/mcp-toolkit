# Security Policy

mcp-tool-clash is a security tool: people will trust its "no clashes found". A clash it misses is
the worst bug it can have, so we take reports about it seriously.

## Reporting a vulnerability

**Please don't open a public issue for a security vulnerability.**

1. Go to the repository's **Security** tab, then **Report a vulnerability** (GitHub Private
   Vulnerability Reporting).
2. Describe the issue, its impact, and the steps to reproduce it. A proof of concept helps.

We aim to acknowledge a report within a few days and keep you posted while we fix it.

## Scope

mcp-tool-clash runs entirely on your machine, or entirely in your browser tab for the demo. There is
no hosted service, no account and no telemetry. The surfaces that matter most:

- **A missed clash.** Two tool names that are the same, or that differ only by case, separators,
  width, a digit-for-letter swap or a letter from another alphabet, must not be reported as fine.
- **Hostile input.** A `tools/list` file is untrusted. It is parsed as JSON and never evaluated.
  Input that makes the tool run code, hang, or crash with a stack trace that leaks file contents is
  in scope.
- **Network and execution.** The CLI and the demo make no network calls, start no MCP server and
  spawn no process. A code path that does, including the demo sending pasted JSON anywhere, is in
  scope.

### Not vulnerabilities (by design)

- A single poisoned description. Judging one description for injection wording is not this tool's job.
- How a client resolves duplicate names. The tool reports the clash and leaves the client's
  behaviour out.
