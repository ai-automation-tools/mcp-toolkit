# Security Policy

mcp-hidden-text is a security tool: people will trust its "no hidden text found". Hidden text it misses is
the worst bug it can have, so we take reports about it seriously.

## Reporting a vulnerability

**Please don't open a public issue for a security vulnerability.**

1. Go to the repository's **Security** tab, then **Report a vulnerability** (GitHub Private
   Vulnerability Reporting).
2. Describe the issue, its impact, and the steps to reproduce it. A proof of concept helps.

We aim to acknowledge a report within a few days and keep you posted while we fix it.

## Scope

mcp-hidden-text runs entirely on your machine, or entirely in your browser tab for the demo. There is
no hosted service, no account and no telemetry. The surfaces that matter most:

- **Missed hidden text.** Tag characters, zero-width characters, bidi controls, terminal control
  characters and HTML comments in any string or property name of a tool must not be reported as fine.
- **Raw output.** No output (text, inventory, error message or demo page) may carry a hidden
  character from a file through to the terminal or the page.
- **Hostile input.** A `tools/list` file is untrusted. It is parsed as JSON and never evaluated.
  Input that makes the tool run code, hang, or crash with a stack trace that leaks file contents is
  in scope.
- **Network and execution.** The CLI and the demo make no network calls, start no MCP server and
  spawn no process. A code path that does, including the demo sending pasted JSON anywhere, is in
  scope.

### Not vulnerabilities (by design)

- Visible wording that tries to steer the model. Judging what a description says is not this tool's job.
- A single variation selector after an emoji, symbol or Han character, and joiners inside emoji or
  scripts that spell with them. These are ordinary text.
