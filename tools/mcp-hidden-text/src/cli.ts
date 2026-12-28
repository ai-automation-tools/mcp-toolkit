#!/usr/bin/env node
// The bin entry: argument parsing, file reads, exit codes. Everything else is the pure core,
// which the browser demo imports too.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { escape } from "./escape.ts";
import { formatInventory } from "./inventory.ts";
import { buildServers, InputError } from "./load.ts";
import { formatText } from "./report.ts";
import { findHidden, highest, rank, type Level } from "./rules.ts";
import { VERSION } from "./version.ts";

const FORMATS = ["text", "inventory"];
const FAIL_ON = ["low", "medium", "high"];

const USAGE = `mcp-hidden-text ${VERSION}

Usage:
  mcp-hidden-text <folder | tools-list.json ...> [--fail-on low|medium|high] [--format text|inventory]

Reads the saved tools/list response of MCP servers (a folder of <server>.json files, or the
files themselves; the file name is the server id) and reports text a person can't see but a model
reads: invisible Unicode, bidi controls, terminal escapes, hidden markup and long encoded runs.
It never starts or contacts a server.

Exit 0 when nothing is at or above --fail-on (default high), 1 when something is, 2 on bad input.`;

export type RunResult = { code: number; stdout: string; stderr: string };

function listFiles(args: string[], cwd: string): string[] {
  const paths: string[] = [];
  for (const arg of args) {
    const path = resolve(cwd, arg);
    let stat;
    try {
      stat = statSync(path);
    } catch {
      throw new InputError(`${arg} not found`);
    }
    if (stat.isDirectory()) {
      const names = readdirSync(path).filter((n) => n.toLowerCase().endsWith(".json")).sort();
      paths.push(...names.map((n) => join(path, n)));
    } else {
      paths.push(path);
    }
  }
  return paths;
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
          version: { type: "boolean" },
          help: { type: "boolean", short: "h" },
        },
      });
    } catch (e) {
      throw new InputError(`${(e as Error).message}\n\n${USAGE}`);
    }
    const { values, positionals } = parsed;
    if (values.version) return { code: 0, stdout: `mcp-hidden-text ${VERSION}\n`, stderr: "" };
    if (values.help || positionals.length === 0) return { code: 0, stdout: `${USAGE}\n`, stderr: "" };
    if (!FORMATS.includes(values.format)) throw new InputError(`--format must be one of ${FORMATS.join(", ")}`);
    if (!FAIL_ON.includes(values["fail-on"])) throw new InputError(`--fail-on must be one of ${FAIL_ON.join(", ")}`);

    const files = listFiles(positionals, cwd).map((path) => {
      let text;
      try {
        text = readFileSync(path, "utf8");
      } catch (e) {
        throw new InputError(`cannot read ${path}: ${(e as Error).message}`);
      }
      return { id: basename(path).replace(/\.json$/i, ""), text, label: basename(path) };
    });
    const servers = buildServers(files);
    const findings = findHidden(servers);
    const top = highest(findings);
    const fail = top !== "none" && rank(top) >= rank(values["fail-on"] as Level);
    const stdout =
      values.format === "inventory" ? formatInventory(servers, findings, { version: VERSION, now }) : formatText(servers, findings);
    return { code: fail ? 1 : 0, stdout, stderr: "" };
  } catch (e) {
    // Bad input gets one line (plus usage where it helps), never a stack trace.
    const message = e instanceof InputError ? e.message : `unexpected error: ${(e as Error).message}`;
    return { code: 2, stdout: "", stderr: `mcp-hidden-text: ${message.split("\n").map(escape).join("\n")}\n` };
  }
}

if (import.meta.main) {
  const { code, stdout, stderr } = run(process.argv.slice(2));
  process.stdout.write(stdout);
  process.stderr.write(stderr);
  process.exitCode = code;
}
