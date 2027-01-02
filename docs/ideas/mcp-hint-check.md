# mcp-hint-check

Offline check of the annotations in saved MCP tool lists: tools that say they only read, or destroy
nothing, while their own name, description or inputs say otherwise.

## The problem

An MCP server labels its own tools with `readOnlyHint` and `destructiveHint`. The specification says a
client must not trust those labels from a server it doesn't trust, but some clients use `readOnlyHint` to
skip the confirmation prompt. A server, malicious or careless, that marks `delete_repo` or `run_command`
as read-only can then have it run without anyone being asked. A person adding a server sees tool names,
rarely the annotations, and nothing tells them which tools claim to be harmless or which claims don't hold
up.

mcp-tool-rugpull-gate reports a hint that changes after approval, not one that was wrong on the first day.
mcp-allow-audit reads these hints to decide which tools write, so a false hint also weakens that audit.

## Evidence

Read 2026-12-31.

- [VS Code MCP extension guide](https://github.com/microsoft/vscode-docs/blob/main/api/extension-guides/ai/mcp.md): in Local harness sessions, `readOnlyHint` affects the default pre-execution confirmation.
- [AgentScope issue 4103](https://github.com/agentscope-ai/agentscope/issues/4103) (2026-11-17, closed): a tool marked read-only by its server was auto-allowed in every permission mode, with a `drop_tables` reproduction.
- [Goose issue 13968](https://github.com/aaif-goose/goose/issues/13968) (2026-12-01, open): SmartApprove runs any external server's "read-only" tool without asking.
- [openclaude issue 70](https://github.com/AlbertCJC/openclaude/issues/70) (2026-12-01, closed): the same pattern in a third client.
- [MCP blog, tool annotations as risk vocabulary](https://blog.modelcontextprotocol.io/posts/2026-03-16-tool-annotations/) (2026-03-16): annotations are hints, not guarantees, and an untrusted server can lie.

## What it does

**Inputs:** saved `tools/list` JSON files, or a folder of them, one `<server>.json` per server (the same
shapes mcp-tool-clash reads). Nothing is started or contacted.

**Checks:**

| Rule | Severity | Fires when |
|:---|:---|:---|
| `readonly-contradicted` | high | `readOnlyHint` is true and the tool's name or the first sentence of its description is a write, send, delete or execute verb |
| `destructive-denied` | high | `destructiveHint` is false and the name or first sentence says it deletes, drops, purges or overwrites |
| `readonly-write-input` | medium | `readOnlyHint` is true and an input takes a command or script, or an HTTP method that allows `POST`, `PUT`, `PATCH` or `DELETE` |
| `hint-type` | medium | a hint is not a boolean (`"true"`), which clients may read either way |
| `hint-conflict` | low | `readOnlyHint` and `destructiveHint` are both true |

The word lists are small, written for this tool and tested both ways: `get_deleted_items` and
`list_updates` must not fire.

**Output:** for each server, the tools that claim to be read-only (the ones a client may run unasked), then
the findings with rule, severity, tool and the words that triggered it. `--json` writes the Agent Security
Suite inventory format. **Exit codes:** `0` nothing at or above `--fail-on` (default `high`), `1`
findings, `2` usage or unreadable input, matching the other tools here.

A finding means the label and the text disagree. It is not proof of what the server's code does, and a
clean result is not either.

## First version

- [ ] Load saved `tools/list` files and folders
- [ ] The five rules, each with one firing and one passing fixture
- [ ] Text output with the read-only claim list, and `--json` inventory output validated against the schema
- [ ] `--fail-on`, exit codes, a test that the CLI makes no network call
- [ ] Browser demo, `tools.json` entry, README row, demo-index link and docs-site pages

## Demo

Three fictional servers: `ledger` (honest hints), `tidyfiles` (`purge_folder` marked read-only, and
`overwrite_file` marked not destructive) and `webhelper` (a read-only `fetch` with a `method` input that
accepts `DELETE`). On load the page shows both high findings, the medium one and the list of tools that
claim to be read-only.

## Prior art

- [HintLint](https://github.com/complira/hintlint): checks annotations against a server's **source code**, for the person who has it. This reads the tool list of a server you only install.
- [mcp-lint](https://dev.to/atlaszmain/your-mcp-tools-are-probably-invisible-to-the-model-a-zero-dependency-linter-8-checks-75-lines-28h7): a schema linter script for server authors with hint consistency checks (conflicting or missing hints). This is for the person approving the server, and compares the hints with what the tool says it does.
- [mcp-annotation-check](https://github.com/anip-protocol/mcp-annotation-check): calls the tools and compares state before and after. This never runs anything.
- [claude-mcp-allow](https://github.com/basitalisandhu/claude-mcp-allow): writes allow rules from the hints, taking them as true. This questions them first.

## Won't

- Start, connect to or call a server
- Judge a server's source code or runtime behaviour
- Report tools with no annotations as findings (the default is already the cautious one)
- Call a model to interpret descriptions
- Edit a client's settings or write permission rules
