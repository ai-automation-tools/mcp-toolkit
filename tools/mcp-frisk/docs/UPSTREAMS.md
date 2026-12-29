# Upstreams

Every external service, tool, format and platform mcp-frisk depends on, what the code assumes
about each, and where to check whether that assumption still holds. The biweekly **MCP-Frisk
Upstream Check** routine (`upstream/auto-*` PRs) works from this file. Keep it current by hand
too: a new client config location or key prefix is a new row.

mcp-frisk reads files only. It makes no network call, starts no server and has no runtime
dependencies, so its upstreams are the config formats it parses, the provider key shapes it
matches, the published schema it writes, and the build and hosting platform.

**Last checked** is filled in by the routine, and only with a date it actually read the
source. `—` means never checked.

## Client config formats

| Upstream | What the code assumes | Code | Check at | Last checked |
|:---|:---|:---|:---|:---|
| **Claude Code** | Repo files `.mcp.json`, `.claude/settings.json`, `.claude/settings.local.json`; per-user `~/.claude.json`. Servers sit under `mcpServers`, or `projects.<path>.mcpServers` in `~/.claude.json`. `enableAllProjectMcpServers: true` and a non-empty top-level `enabledMcpjsonServers` start a repo's `.mcp.json` servers with no per-server prompt. A committed one counts only once the folder is trusted; `claude -p` loads project servers without asking either way. A remote server's `headersHelper` is a string Claude Code runs in a shell when it connects (for a project server, once the folder is trusted); it's ignored on a stdio server. Entries use `${NAME}` for client-side variable expansion | `src/discover.ts`, `src/servers.ts`, `src/rules.ts` (`auto-enable`, `shell-variable`, `splitShell`) | code.claude.com/docs (MCP and settings pages) | 2026-12-28 |
| **Claude Desktop** | Per-user `claude_desktop_config.json` at `%APPDATA%\Claude\` (Windows), `~/Library/Application Support/Claude/` (macOS), `~/.config/Claude/` (Linux), servers under `mcpServers` | `src/discover.ts`, `src/servers.ts` | modelcontextprotocol.io (the "connect to local servers" quickstart) | 2026-12-28 |
| **Grok Build** (formerly Cursor) | `.cursor/mcp.json` in a repo and `~/.cursor/mcp.json`, servers under `mcpServers` | `src/discover.ts`, `src/servers.ts` | docs.grok.com/build/agents-window/mcp (cursor.com/docs/context/mcp redirects there); docs.grok.com/build/features/mcp-servers (Terminal UI) | 2026-12-28 |
| **VS Code** | `.vscode/mcp.json` in a repo (servers under `servers`), user `mcp.json` and user `settings.json` (servers under `mcp.servers`) at `%APPDATA%\Code\User\`, `~/Library/Application Support/Code/User/`, `~/.config/Code/User/`. `${env:NAME}` is the client-side variable form. VS Code's own docs now call these editor-managed files the deprecated Local harness (removal February 2027); the native Copilot files are `.mcp.json` at the workspace root and `~/.copilot/mcp-config.json`, both under `mcpServers` (the GitHub Copilot row) | `src/discover.ts`, `src/servers.ts`, `src/rules.ts` (`shell-variable`) | code.visualstudio.com/docs/agent-customization/mcp-servers | 2026-12-28 |
| **Windsurf** (Cascade, Devin Local) | Windsurf's MCP docs now live on docs.devin.ai. Cascade is now legacy and Devin Desktop no longer starts it (read 2026-12-28); its file is `mcp_config.json` in the Devin config folder (`%APPDATA%\devin\` on Windows, `$XDG_CONFIG_HOME/devin/` or `~/.config/devin/` on macOS and Linux); the editor's discovery file is `~/.codeium/windsurf/mcp_config.json` (`windsurf-next` for Next). Devin Local reads a repo's `.devin/mcp_config.json` and `.devin/mcp_config.local.json`, and older builds kept `mcpServers` in `.devin/config.json` (migrated on startup). All under `mcpServers`; a remote server may use `serverUrl` | `src/discover.ts`, `src/servers.ts` | docs.devin.ai (the Devin CLI "MCP Configuration" page, cli/extensibility/mcp/configuration; the Cascade MCP page now redirects to desktop/devin-local/customizations) | 2026-12-28 |
| **Gemini CLI** | `.gemini/settings.json` in a repo and `~/.gemini/settings.json` (under `$GEMINI_CLI_HOME` when set), servers under `mcpServers` beside the CLI's other settings. A server has `command`, `url` (SSE) or `httpUrl` (streamable HTTP) | `src/discover.ts`, `src/servers.ts` | github.com/google-gemini/gemini-cli, `docs/tools/mcp-server.md` and `docs/reference/configuration.md` | 2026-12-28 |
| **GitHub Copilot** | Per-user `$COPILOT_HOME/mcp-config.json`, else `~/.copilot/mcp-config.json`, servers under `mcpServers`; the repo file is `.mcp.json` at the workspace root (read as Claude Code's) | `src/discover.ts` | code.visualstudio.com/docs/agents/reference/mcp-configuration | 2026-12-28 |
| **Continue** | Every `.json` file at any depth under a repo's `.continue/mcpServers/` and under `~/.continue/mcpServers/` (`$CONTINUE_GLOBAL_DIR/mcpServers/` when set). A file holds `mcpServers` (Claude-style, `projects` too) or is itself one server, named after the file. YAML: `~/.continue/config.yaml` (`$CONTINUE_GLOBAL_DIR/config.yaml`) and every `.yaml` and `.yml` file in the same `mcpServers/` folders, where `mcpServers` is a list of entries with `name`. Continue parses it with the `yaml` package; its reference documents `%YAML 1.1` with anchors and `<<` | `src/discover.ts`, `src/scan.ts`, `src/servers.ts`, `src/yaml.ts` | docs.continue.dev/customize/deep-dives/mcp; github.com/continuedev/continue `core/context/mcp/json/loadJsonMcpConfigs.ts`, `core/config/loadLocalAssistants.ts`, `packages/config-yaml/src/schemas/mcp/index.ts`, `docs/reference.mdx` | 2026-12-28 |
| **MCP server entry shape** | A server is an object with a local `command` and `args` (and `env`); remote entries have a `url`, `serverUrl` or `httpUrl` and no `command`; the only thing linted for shell shapes on one is Claude Code's `headersHelper`. Files are JSONC (comments, trailing commas) | `src/servers.ts`, `src/jsonc.ts` | modelcontextprotocol.io/specification (latest) | 2026-12-28 |

## Threat sources the rules are built on

| Upstream | What the code assumes | Code | Check at | Last checked |
|:---|:---|:---|:---|:---|
| **TrustFall** (repo-borne `.mcp.json` plus auto-enable settings) | A cloned repo's MCP servers can run with no prompt when `enableAllProjectMcpServers` or `enabledMcpjsonServers` is set; the payload is inline code such as `node -e` | `src/rules.ts` (`auto-enable`, `inline-code`, `project-server`), `docs/threat-model.md` | The primary sources cited in `docs/threat-model.md` | 2026-12-28 |
| **CVE-2026-47751, CVE-2026-57860, Miasma worm** | The shell-shape rules and secret rules cover the shapes these describe; `docs/threat-model.md` says which each rule answers | `docs/threat-model.md`, `src/rules.ts` | The advisories cited in `docs/threat-model.md` | 2026-12-28 |
| **Provider key prefixes** | Anthropic `sk-ant-`, OpenAI `sk-` and `sk-proj-`, Hugging Face `hf_`, AWS `AKIA`/`ASIA`, GitHub `ghp_`/`gho_`/`ghu_`/`ghs_`/`ghr_`/`github_pat_`, installation tokens also as `ghs_APPID_JWT`, Stripe `sk_`/`rk_` with `live` or `test`, and `sk_org_` (organization keys). Unknown-prefix strings fall back to 20+ characters, mixed case and digits, 4+ bits of entropy per character | `src/secrets.ts` | Each provider's API-key docs (Anthropic's and OpenAI's overview pages named no prefix on 2026-12-28) (Anthropic, OpenAI, Hugging Face, AWS IAM, GitHub token formats, Stripe API keys) | 2026-12-28 |

## Published format

| Upstream | What the code assumes | Code | Check at | Last checked |
|:---|:---|:---|:---|:---|
| **Agent inventory schema v0.1** | `--json` output validates against the vendored `schemas/agent-inventory.schema.json`, which CI compares byte for byte with the published copy. Extras go under `x`; findings use `ruleId` `mcp-frisk/<rule>` | `src/inventory.ts`, `schemas/agent-inventory.schema.json`, `scripts/check-inventory.ts`, `.github/workflows/ci.yml` | https://ai-automation-tools.dev/schemas/agent-inventory/v0.1.json | 2026-12-28 |
| **SARIF 2.1.0 and GitHub code scanning** | `--sarif` validates against the vendored OASIS schema `schemas/sarif-2.1.0.schema.json` (the same file rugpull-gate vendors). Code scanning also needs a driver name and, on every result, a `ruleId`, `message.text` and a location with `startLine`; it reads `security-severity` (9.0+ critical, 7.0+ high, 4.0+ medium) and `partialFingerprints` | `src/sarif.ts`, `scripts/check-sarif.ts`, `action.yml` | docs.github.com/en/code-security/code-scanning/integrating-with-code-scanning/sarif-support-for-code-scanning | 2026-12-28 |

## Platform and tooling

| Upstream | What the code assumes | Code | Check at | Last checked |
|:---|:---|:---|:---|:---|
| **Node.js** | `engines.node: ">=22.18"` (runs `.ts` files natively, so `scripts/*.ts` and `node --test` need no loader); CI pins 22. Node 22 is in maintenance and reaches end of life 2027-04-30; 24 is the active LTS and 26 is current (nodejs/Release schedule.json, read 2026-12-28) | `package.json`, `.github/workflows/ci.yml`, `.github/workflows/pages.yml` | nodejs.org/en/about/previous-releases (EOL dates) | 2026-12-28 |
| **TypeScript** | `~6.0` with `erasableSyntaxOnly`; sources import each other with `.ts` extensions. TypeScript 7.1 is out, but typescript-eslint 8.77.0 peers `typescript >=4.8.4 <6.1.0`, so `~6.0` stays until a release allows 7 (issue 10940 closed 2026-12-24 with experimental native support; issue 13496 open; read 2026-12-28) | `package.json`, `tsconfig.json`, `tsconfig.build.json` | devblogs.microsoft.com/typescript | 2026-12-28 |
| **GitHub Actions** | `actions/checkout@v7`, `actions/setup-node@v7`, `actions/upload-pages-artifact@v5`, `actions/deploy-pages@v5`; Dependabot ignores majors. Latest on 2026-12-28: checkout v7.0.1, setup-node v7.2.0, upload-pages-artifact v5.0.1, deploy-pages v5.0.1 | `.github/workflows/ci.yml`, `.github/workflows/pages.yml` | github.com/actions/checkout/releases ; github.com/actions/setup-node/releases ; github.com/actions/deploy-pages/releases | 2026-12-28 |
| **The composite Action's own steps** | `action.yml` calls `actions/setup-node@v7` (Node 22) and `github/codeql-action/upload-sarif@v4` (v4.39.7 latest on 2026-12-28) | `action.yml` | github.com/github/codeql-action/releases | 2026-12-28 |
| **GitHub Pages** | The demo deploys from the `Pages` workflow (`build_type=workflow`); every page path is relative so it works under `/mcp-frisk/` and on the custom domain, `mcp-toolkit-demo.ai-automation-tools.dev` since the suite move (the old `mcp-frisk-demo` host 404s) | `.github/workflows/pages.yml`, `scripts/build-site.ts` | docs.github.com/en/pages | 2026-12-28 |

## Dev dependency majors

Majors only: a patch or minor bump is Dependabot's job and never makes this table wrong. The
exact ranges are in `package.json`. *Latest* is the npm registry's on the *Last checked* date.

| Upstream | Major in `package.json` | Latest | Check at | Last checked |
|:---|:---|:---|:---|:---|
| ESLint, @eslint/js | 9, 9 | 10.17.0, 10.0.1 | eslint.org/blog | 2026-12-28 |
| typescript-eslint | 8 | 8.77.0 | github.com/typescript-eslint/typescript-eslint/releases | 2026-12-28 |
| ajv, ajv-formats (schema validation in tests and CI) | 8, 3 | 8.21.0, 3.0.1 | github.com/ajv-validator/ajv/releases | 2026-12-28 |
| @types/node | 22 | 26.6.12 | npm registry | 2026-12-28 |

Flag breaking majors, EOL runtimes, and security advisories only. Routine bumps are
Dependabot's job.
