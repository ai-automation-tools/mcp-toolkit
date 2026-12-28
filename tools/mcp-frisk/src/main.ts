// The CLI's logic, with every input passed in so tests run it on fixture folders.

import { isAbsolute, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { candidatePaths } from "./discover.ts";
import type { Candidate, Platform } from "./discover.ts";
import { formatText } from "./format.ts";
import { buildInventory } from "./inventory.ts";
import { SEVERITIES } from "./rules.ts";
import { buildSarif } from "./sarif.ts";
import type { Severity } from "./rules.ts";
import { nodeFs, scanFiles } from "./scan.ts";
import type { FileSystem } from "./scan.ts";
import { VERSION } from "./version.ts";

export interface RunContext {
  argv: string[];
  cwd: string;
  home: string;
  platform: Platform;
  env: Record<string, string | undefined>;
  fs?: FileSystem;
  /** The report's `generatedAt`. Defaults to the current time. */
  now?: Date;
}

export interface RunResult {
  code: number;
  stdout: string;
  stderr: string;
}

export const USAGE = `Usage: mcpfrisk [options] [file ...]

Finds the MCP configs your coding agents load and flags shell-injection shapes,
inline code, plaintext keys, and project settings that start servers unasked.
Reads files only: never starts a server, runs a command or touches the network.
Keys are shown as prefix plus last four, never in full.

With no files, checks the current folder's (or --repo's) .mcp.json,
.claude/settings.json, .claude/settings.local.json, .vscode/mcp.json,
.cursor/mcp.json, .gemini/settings.json, .devin/mcp_config.json,
.devin/mcp_config.local.json, .devin/config.json and the JSON and YAML files
under .continue/mcpServers/, then the per-user configs for Claude Code, Claude
Desktop, Cursor, VS Code, Windsurf, Gemini CLI, GitHub Copilot and Continue.
With files, checks just those: .yaml and .yml as YAML, the rest as JSON.

Options:
  --repo <dir>          read the repo's configs from this folder, not the current one
  --home <dir>          read per-user configs from this home folder instead of yours
  --json                print an agent inventory document (schema v0.1), not text
  --sarif               print a SARIF 2.1.0 log for GitHub code scanning, not text
  --fail-on <severity>  exit 1 if a finding is this severe or worse:
                        critical, high, medium, low or info
  -h, --help            show this help
  -v, --version         print the version
`;

export function run(ctx: RunContext): RunResult {
  let values: { repo?: string; home?: string; json?: boolean; sarif?: boolean; "fail-on"?: string; help?: boolean; version?: boolean };
  let positionals: string[];
  try {
    ({ values, positionals } = parseArgs({
      args: ctx.argv,
      allowPositionals: true,
      options: {
        repo: { type: "string" },
        home: { type: "string" },
        json: { type: "boolean" },
        sarif: { type: "boolean" },
        "fail-on": { type: "string" },
        help: { type: "boolean", short: "h" },
        version: { type: "boolean", short: "v" },
      },
    }));
  } catch (err) {
    return { code: 2, stdout: "", stderr: `mcpfrisk: ${(err as Error).message}\n\n${USAGE}` };
  }
  if (values.help) return { code: 0, stdout: USAGE, stderr: "" };
  if (values.version) return { code: 0, stdout: `mcpfrisk ${VERSION}\n`, stderr: "" };
  if (values.json && values.sarif) {
    return { code: 2, stdout: "", stderr: `mcpfrisk: --json and --sarif can't be used together\n\n${USAGE}` };
  }
  const failOn = values["fail-on"];
  if (failOn !== undefined && !isSeverity(failOn)) {
    return { code: 2, stdout: "", stderr: `mcpfrisk: --fail-on takes one of ${SEVERITIES.join(", ")}\n\n${USAGE}` };
  }

  const fs = ctx.fs ?? nodeFs;
  // A scheduled run can't choose its working folder, so --repo names the repo. A wrong one must
  // fail loudly: finding nothing in a folder that isn't there would pass every week.
  const repo = values.repo !== undefined ? resolve(ctx.cwd, values.repo) : ctx.cwd;
  if (values.repo !== undefined && fs.size(repo) === undefined) {
    return { code: 2, stdout: "", stderr: `mcpfrisk: --repo: no such folder\n\n${USAGE}` };
  }

  // An explicit --home means "this is the whole user profile": don't mix in the real APPDATA.
  const home = values.home !== undefined ? resolve(ctx.cwd, values.home) : ctx.home;
  const env = values.home !== undefined ? {} : ctx.env;

  const candidates: Candidate[] = positionals.length > 0
    ? positionals.map((p) => ({ path: resolve(ctx.cwd, p), client: "", scope: "given" as const }))
    : candidatePaths({ cwd: repo, home, platform: ctx.platform, env });

  const reports = scanFiles(candidates, fs);
  const opts = { version: VERSION, checked: candidates.length, display: (p: string) => displayPath(p, repo, home) };
  const stdout = values.json
    ? JSON.stringify(buildInventory(reports, { ...opts, now: ctx.now ?? new Date() }), null, 2) + "\n"
    : values.sarif
    ? JSON.stringify(buildSarif(reports, { version: VERSION, uri: (p) => sarifUri(p, ctx.cwd) }), null, 2) + "\n"
    : formatText(reports, opts);
  const failed = failOn !== undefined &&
    reports.some((r) => r.findings.some((f) => SEVERITIES.indexOf(f.severity) <= SEVERITIES.indexOf(failOn)));
  return { code: failed ? 1 : 0, stdout, stderr: "" };
}

function isSeverity(s: string): s is Severity {
  return (SEVERITIES as readonly string[]).includes(s);
}

/** Relative to the working folder (code scanning resolves it from the checkout), else a file URI. */
export function sarifUri(path: string, cwd: string): string {
  const rel = relative(cwd, path);
  if (rel !== "" && !rel.startsWith("..") && !isAbsolute(rel)) return rel.split(sep).map(encodeURIComponent).join("/");
  return pathToFileURL(path).href;
}

/** `.mcp.json` for files under the repo, `~/...` for files under home, else the full path. */
export function displayPath(path: string, cwd: string, home: string): string {
  const inside = (base: string) => {
    const rel = relative(base, path);
    return rel !== "" && !rel.startsWith("..") && !isAbsolute(rel) ? rel : undefined;
  };
  const fromCwd = inside(cwd);
  if (fromCwd !== undefined) return fromCwd.split(sep).join("/");
  const fromHome = inside(home);
  if (fromHome !== undefined) return `~/${fromHome.split(sep).join("/")}`;
  return path;
}
