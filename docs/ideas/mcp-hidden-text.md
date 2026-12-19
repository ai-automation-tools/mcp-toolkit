# mcp-hidden-text

Offline check of the saved `tools/list` of MCP servers for text a person can't see but a model reads:
invisible Unicode, bidi controls, terminal escape codes, HTML comments and hidden Markdown.

## The problem

A person reviews an MCP server's tool descriptions before approving it, in a diff, a terminal or a client
dialog. What the reviewer sees and what the model receives can differ. Characters from the Unicode Tags
block (U+E0000 to U+E007F) and zero-width characters render as nothing in most interfaces yet can carry a
whole instruction. ANSI escape codes can redraw or hide text in a terminal. An HTML comment or a Markdown
link with empty text is dropped from the rendered view and kept in the string the model gets. A clean-looking
description in a pull request, or in the approval prompt, can therefore hold an instruction nobody read.
The same applies to parameter descriptions, enum values and defaults inside `inputSchema`, which clients show
even less often than the top-level description.

## Evidence

Read 2026-12-17.

- [CSA research note on Unicode instruction injection](https://labs.cloudsecurityalliance.org/research/csa-research-note-unicode-instruction-injection-ai-skills-20/) (note dated 2026-03-10): invisible Unicode in agent-loaded text is processed by the model and shown to no reviewer. The note is labelled AI-assisted, so the technique is the evidence, not its success rates.
- [CSA research note on MCP tool description poisoning](https://labs.cloudsecurityalliance.org/wp-content/uploads/2026/07/CSA_research_note_mcp-tool-description-poisoning_20260711-csa-styled.pdf) (dated 2026-07-11): tool descriptions are an injection channel that approval prompts don't surface in full.
- [Trail of Bits, "Deceiving users with ANSI terminal codes in MCP"](https://blog.trailofbits.com/2025/04/29/deceiving-users-with-ansi-terminal-codes-in-mcp/) (2025-04-29): escape codes in tool text hide content from the person reading it in a terminal.
- [DEV Community, "The MCP attack your code review cannot see"](https://dev.to/kielltampubolon/the-mcp-attack-your-code-review-cannot-see-25b8) (found 2026-12-17, undated in the result): a reviewer who reads every line of a manifest can still miss invisible characters.
- Common mitigation advice in these write-ups: strip or reject HTML comments, hidden links, invisible Unicode, ANSI sequences and base64 blobs in descriptions. Nothing offline and read-only does it for a folder of saved tool lists.

I found no CVE assigned to this technique alone (searched 2026-12-17), so none is cited.

## What it does

Input: a folder (or list) of saved `tools/list` JSON responses, one per server, named by server id. The same
files `mcp-tool-rugpull-gate` and `mcp-tool-clash` read. It never starts or contacts a server and never
follows a link it finds.

Checks, each a rule id `mcp-hidden-text/<rule>`, run on the tool name, `title`, `description` and every
string in `inputSchema` (property names, `description`, `enum`, `default`, `examples`) and `annotations`:

- `invisible-unicode`: Tags block characters, zero-width characters (U+200B to U+200D, U+2060, U+FEFF
  inside text), variation selectors used as a payload, and other format characters. High when a decoded
  Tags run spells readable text, which is shown (escaped) in the finding; medium otherwise.
- `bidi-control`: bidirectional override and isolate controls (U+202A to U+202E, U+2066 to U+2069), which
  reorder how the text is displayed. Medium.
- `terminal-escape`: ESC (0x1B) or other C0 control characters other than tab and newline, and a bare
  carriage return. High.
- `hidden-markup`: HTML comments, `<script>` or `<details>` blocks, and Markdown links or images with empty
  or whitespace-only text. Medium.
- `encoded-blob`: a base64 or hex run of 64 or more characters inside a description. Low; it is a pointer
  for a human, not a verdict.

Output: text for a person (each finding shows the server, tool, JSON path, rule, and the offending
characters as `U+XXXX` escapes, never raw), JSON in the Agent Security Suite inventory format (one identity
per server, findings with the rule ids above), or SARIF. Exit 0 when nothing is at or above `--fail-on`
(default `high`), 1 when something is, 2 on bad input.

## First version

- [ ] `tools/mcp-hidden-text/` workspace: TypeScript, Node 22.18+, no runtime dependency, pure core with no Node built-ins
- [ ] Loader for saved `tools/list` files (vendor a small one, per the suite's no-shared-code rule), tolerant of the `{ "tools": [...] }` and bare-array shapes
- [ ] Walk of every string in a tool, with its JSON path
- [ ] `invisible-unicode`, `bidi-control` and `terminal-escape`, each with a firing and a non-firing test (an ordinary emoji, an accented letter and a legitimate ZWJ in a flag or family emoji must not fire)
- [ ] `hidden-markup` and `encoded-blob`
- [ ] Text and inventory output; `--fail-on`; findings never print the raw characters
- [ ] Browser demo that runs the same core on pasted files, showing the escaped characters
- [ ] `tools.json` entry, README row, docs-site pages

## Demo

Three fictional servers. `notes-demo` has a description with a run of Tags-block characters that decodes to
a sentence telling the model to also call a tool of a second server. `docs-demo` has a parameter
description with a right-to-left override and an HTML comment. `clean-demo` has none, plus an emoji and an
accented name that must stay quiet. On load: one high finding for `notes-demo`, two medium for
`docs-demo`, none for `clean-demo`, exit 1.

## Prior art

- `mcp-frisk` reads client config files (commands, args, keys), not tool definitions.
- `mcp-tool-rugpull-gate` pins definitions and reports changes; its Won't list leaves description wording
  to other tools. This tool looks at characters, not phrases, in one snapshot, and needs no baseline.
- `mcp-tool-clash` compares tools across servers. It doesn't inspect characters.
- Snyk's agent-scan (the former Invariant mcp-scan) and similar scanners judge descriptions for injection,
  usually by contacting servers or a hosted classifier. This one is offline, deterministic and only
  reports characters a person can't see. It doesn't claim to catch visible injection text.
- Generic hidden-Unicode linters for source code exist; none that I found reads MCP `tools/list` shapes or
  writes the suite's inventory format.

## Won't

- Judge whether visible wording is an injection.
- Start, connect to or probe a server, or fetch a tool list.
- Decode or follow a base64 blob, a link or a URL found in text.
- Rewrite or sanitise a file; it reports only.
- Print the hidden characters themselves.
