#!/usr/bin/env node
// The bin entry: argument parsing, file reads, exit codes. Everything else is the pure core,
// which the browser demo imports too.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { formatInventory } from "./inventory.ts";
import { buildSetup, InputError } from "./load.ts";
import { formatText } from "./report.ts";
import { auditRules, highest, rank, type Level } from "./rules.ts";
import { VERSION } from "./version.ts";

const FORMATS = ["text", "inventory"];
const FAIL_ON = ["low", "medium", "high"];

const USAGE = `mcp-allow-audit ${VERSION}

Usage:
  mcp-allow-audit <settings-or-mcp-config.json ...> [--tools <folder>] [--fail-on low|medium|high] [--format text|inventory]

Reads Claude Code settings files (permissions.allow, deny, ask) and the MCP config files of the
same setup (.mcp.json, ~/.claude.json), and reports MCP permission rules that do nothing,
approvals for servers no config defines, and whole-server approvals. --tools names a folder of
saved <server>.json tools/list files, so a whole-server approval can name the write tools it
covers. It never starts or contacts a server, and never edits a file.

Exit 0 when nothing is at or above --fail-on (default high), 1 when something is, 2 on bad input.`;

export type RunResult = { code: number; stdout: string; stderr: string };

function read(path: string): string {
  try {
    return readFileSync(path, "utf8");
  } catch (e) {
    throw new InputError(`cannot read ${path}: ${(e as Error).message}`);
  }
}

export function run(argv: string[], cwd = process.cwd(), now = new Date()): RunResult {
  try {
    let parsed;
    try {
      parsed = parseArgs({
        args: argv,
        allowPositionals: true,
        options: {
          format: { type: "string", default: "text" },
          "fail-on": { type: "string", default: "high" },
          tools: { type: "string" },
          version: { type: "boolean" },
          help: { type: "boolean", short: "h" },
        },
      });
    } catch (e) {
      throw new InputError(`${(e as Error).message}\n\n${USAGE}`);
    }
    const { values, positionals } = parsed;
    if (values.version) return { code: 0, stdout: `mcp-allow-audit ${VERSION}\n`, stderr: "" };
    if (values.help || positionals.length === 0) return { code: 0, stdout: `${USAGE}\n`, stderr: "" };
    if (!FORMATS.includes(values.format)) throw new InputError(`--format must be one of ${FORMATS.join(", ")}`);
    if (!FAIL_ON.includes(values["fail-on"])) throw new InputError(`--fail-on must be one of ${FAIL_ON.join(", ")}`);

    const files = positionals.map((arg) => {
      const path = resolve(cwd, arg);
      let isDir = false;
      try {
        isDir = statSync(path).isDirectory();
      } catch {
        throw new InputError(`${arg} not found`);
      }
      if (isDir) throw new InputError(`${arg} is a folder; name the files (a folder is only for --tools)`);
      return { label: basename(path), text: read(path) };
    });
    let toolFiles: { id: string; label: string; text: string }[] = [];
    if (values.tools !== undefined) {
      const dir = resolve(cwd, values.tools);
      let names: string[];
      try {
        names = readdirSync(dir).filter((n) => n.toLowerCase().endsWith(".json")).sort();
      } catch {
        throw new InputError(`--tools ${values.tools} is not a folder`);
      }
      toolFiles = names.map((n) => ({ id: n.replace(/\.json$/i, ""), label: n, text: read(join(dir, n)) }));
    }
    const setup = buildSetup(files, toolFiles);
    const findings = auditRules(setup);
    const top = highest(findings);
    const fail = top !== "none" && rank(top) >= rank(values["fail-on"] as Level);
    const stdout = values.format === "inventory" ? formatInventory(setup, findings, { version: VERSION, now }) : formatText(setup, findings);
    return { code: fail ? 1 : 0, stdout, stderr: "" };
  } catch (e) {
    // Bad input gets one line (plus usage where it helps), never a stack trace.
    const message = e instanceof InputError ? e.message : `unexpected error: ${(e as Error).message}`;
    return { code: 2, stdout: "", stderr: `mcp-allow-audit: ${message}\n` };
  }
}

if (import.meta.main) {
  const { code, stdout, stderr } = run(process.argv.slice(2));
  process.stdout.write(stdout);
  process.stderr.write(stderr);
  process.exitCode = code;
}
