#!/usr/bin/env node
// The bin entry: argument parsing, file reads and writes, exit codes. Everything else is the
// pure core, which the browser demo imports too.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { hashDefinition, InputError, parseInitialize, parseToolsList } from "./canonical.ts";
import { checkInstructions, checkServer } from "./diff.ts";
import { formatInventory } from "./inventory.ts";
import { importLeanproxyPins } from "./leanproxy.ts";
import { emptyLockfile, lockInstructions, lockServer, parseLockfile, serialiseLockfile, type Lockfile } from "./lockfile.ts";
import { formatJson, formatText, highestRisk } from "./report.ts";
import { rank, type Risk } from "./risk.ts";
import { formatSarif } from "./sarif.ts";
import { VERSION } from "./version.ts";

export const DEFAULT_LOCK = "mcp-tools.lock.json";
const FORMATS = ["text", "json", "inventory", "sarif"];
const FAIL_ON = ["low", "medium", "high"];

const USAGE = `rugpull-gate ${VERSION}

Usage:
  rugpull-gate lock <tools-list.json> --server <id> [--initialize <initialize.json>] [--lock <path>]
  rugpull-gate check <tools-list.json> [--initialize <initialize.json>] [--server <id>] [--lock <path>]
                     [--fail-on low|medium|high] [--format text|json|inventory|sarif]
  rugpull-gate approve <tool> <tools-list.json> [--server <id>] [--lock <path>]
  rugpull-gate approve --initialize <initialize.json> [--server <id>] [--lock <path>]
  rugpull-gate import <pins.json> [--server <id>] [--lock <path>]

lock     writes the hash and definition of every tool to the lock file (${DEFAULT_LOCK})
check    reports each tool as unchanged, cosmetic-only, changed, new or removed, with a risk
         level and the reason for it; exits 1 when any tool's risk is at or above --fail-on
         (default low; a title-only change is risk none and never counts), 2 on bad input
approve  accepts one tool's definition from <tools-list.json> into the lock, or drops it
         from the lock if the tools/list no longer has it; every other entry is left as is
import   copies the approved tool definitions from a leanproxy pin file (pins.json) into the
         lock, replacing each imported server's tools; tools leanproxy never approved are
         left out, and --server imports one server only

--initialize  a saved initialize response; its "instructions" string is pinned by lock,
              diffed by check (required once the lock pins them) and accepted by approve`;

export type RunResult = { code: number; stdout: string; stderr: string };

/** Read a file as text, or undefined when it doesn't exist. */
function readText(path: string, label: string): string | undefined {
  try {
    return readFileSync(path, "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw new InputError(`cannot read ${label}: ${(e as Error).message}`);
  }
}

function readInput(path: string, cwd: string): string {
  const text = readText(resolve(cwd, path), path);
  if (text === undefined) throw new InputError(`${path} not found`);
  return text;
}

function readToolsList(path: string, cwd: string) {
  return parseToolsList(readInput(path, cwd), path);
}

function readInitialize(path: string, cwd: string) {
  return parseInitialize(readInput(path, cwd), path);
}

/** The server to check or approve: --server, or the lock's only one. */
function pickServer(lock: Lockfile, lockLabel: string, server: string | undefined): string {
  const ids = Object.keys(lock.servers);
  if (server === undefined) {
    if (ids.length !== 1) {
      throw new InputError(`${lockLabel} holds ${ids.length} servers; pick one with --server (${ids.join(", ")})`);
    }
    return ids[0];
  }
  if (!Object.hasOwn(lock.servers, server)) {
    throw new InputError(`${lockLabel} has no server "${server}" (it has: ${ids.join(", ") || "none"})`);
  }
  return server;
}

export async function run(argv: string[], cwd = process.cwd(), now = new Date()): Promise<RunResult> {
  try {
    let parsed;
    try {
      parsed = parseArgs({
        args: argv,
        allowPositionals: true,
        options: {
          server: { type: "string" },
          initialize: { type: "string" },
          lock: { type: "string", default: DEFAULT_LOCK },
          format: { type: "string", default: "text" },
          "fail-on": { type: "string", default: "low" },
          version: { type: "boolean" },
          help: { type: "boolean", short: "h" },
        },
      });
    } catch (e) {
      throw new InputError(`${(e as Error).message}\n\n${USAGE}`);
    }
    const { values, positionals } = parsed;
    if (values.version) return { code: 0, stdout: `rugpull-gate ${VERSION}\n`, stderr: "" };
    const [command, ...args] = positionals;
    if (values.help || command === undefined) return { code: 0, stdout: `${USAGE}\n`, stderr: "" };
    if (command !== "lock" && command !== "check" && command !== "approve" && command !== "import") {
      throw new InputError(`unknown command "${command}"\n\n${USAGE}`);
    }
    const initialize = values.initialize;
    // `approve --initialize <file>` with no tool approves the server instructions.
    const approveInstructions = command === "approve" && initialize !== undefined && args.length === 0;
    const wanted = command === "approve" ? (approveInstructions ? 0 : 2) : 1;
    if (args.length < wanted) {
      const what =
        command === "approve"
          ? "a tool name and a tools/list JSON file"
          : command === "import"
            ? "a leanproxy pin file (pins.json)"
            : "a tools/list JSON file";
      throw new InputError(`${command} needs ${what}\n\n${USAGE}`);
    }
    if (args.length > wanted) throw new InputError(`unexpected argument "${args[wanted]}"`);
    if (command === "approve" && initialize !== undefined && !approveInstructions) {
      throw new InputError("approve takes a tool and its tools/list, or --initialize alone; approve them one at a time");
    }
    if (!FORMATS.includes(values.format)) throw new InputError(`--format must be one of ${FORMATS.join(", ")}`);
    if (!FAIL_ON.includes(values["fail-on"])) throw new InputError(`--fail-on must be one of ${FAIL_ON.join(", ")}`);

    const lockLabel = values.lock;
    const lockPath = resolve(cwd, lockLabel);
    const lockText = readText(lockPath, lockLabel);

    if (command === "lock") {
      if (!values.server) throw new InputError("lock needs --server <id>");
      // Parse the existing lock before anything else: a corrupt one is refused, never overwritten.
      let lock;
      try {
        lock = lockText === undefined ? emptyLockfile() : await parseLockfile(lockText, lockLabel);
      } catch (e) {
        throw new InputError(`${(e as Error).message}; refusing to overwrite it`);
      }
      const tools = readToolsList(args[0], cwd);
      const instructions = initialize === undefined ? undefined : readInitialize(initialize, cwd);
      lock.servers[values.server] = await lockServer(tools, instructions);
      writeFileSync(lockPath, serialiseLockfile(lock));
      const also = instructions === undefined ? "" : " and the server instructions";
      return {
        code: 0,
        stdout: `Locked ${tools.length} tools${also} for server ${values.server} in ${lockLabel}\n`,
        stderr: "",
      };
    }

    if (command === "import") {
      let lock;
      try {
        lock = lockText === undefined ? emptyLockfile() : await parseLockfile(lockText, lockLabel);
      } catch (e) {
        throw new InputError(`${(e as Error).message}; refusing to overwrite it`);
      }
      let imported = await importLeanproxyPins(readInput(args[0], cwd), args[0]);
      if (values.server !== undefined) {
        const ids = imported.map((s) => s.id);
        imported = imported.filter((s) => s.id === values.server);
        if (imported.length === 0) throw new InputError(`${args[0]} has no server "${values.server}" (it has: ${ids.join(", ")})`);
      }
      const lines = imported.map(({ id, lock: entry, unapproved }) => {
        // leanproxy doesn't pin initialize instructions, so a pin this lock already has stays.
        const pinned = Object.hasOwn(lock.servers, id) ? lock.servers[id].instructions : undefined;
        lock.servers[id] = pinned ? { instructions: pinned, tools: entry.tools } : entry;
        const left = unapproved.length ? `; left out ${unapproved.length} leanproxy never approved: ${unapproved.join(", ")}` : "";
        return `Imported ${Object.keys(entry.tools).length} tools for server ${id} from ${args[0]} into ${lockLabel}${left}\n`;
      });
      writeFileSync(lockPath, serialiseLockfile(lock));
      return { code: 0, stdout: lines.join(""), stderr: "" };
    }

    if (lockText === undefined) throw new InputError(`${lockLabel} not found; run "rugpull-gate lock" first`);

    if (command === "approve") {
      const [tool, input] = args;
      let lock;
      try {
        lock = await parseLockfile(lockText, lockLabel);
      } catch (e) {
        throw new InputError(`${(e as Error).message}; refusing to overwrite it`);
      }
      const server = pickServer(lock, lockLabel, values.server);
      if (approveInstructions) {
        const entry = lock.servers[server];
        const current = readInitialize(initialize, cwd);
        const locked = entry.instructions;
        let message;
        if (current !== undefined) {
          const pinned = await lockInstructions(current);
          if (locked?.hash === pinned.hash) {
            return { code: 0, stdout: `The server instructions already match ${lockLabel}; nothing to approve\n`, stderr: "" };
          }
          entry.instructions = pinned;
          message = `Approved ${locked ? "the new" : "new"} server instructions for server ${server} in ${lockLabel}`;
        } else if (locked) {
          delete entry.instructions;
          message = `Dropped the server instructions from server ${server} in ${lockLabel}; ${initialize} has none`;
        } else {
          throw new InputError(`neither ${lockLabel} (server ${server}) nor ${initialize} has server instructions`);
        }
        writeFileSync(lockPath, serialiseLockfile(lock));
        return { code: 0, stdout: `${message}\n`, stderr: "" };
      }
      const entries = lock.servers[server].tools;
      const def = readToolsList(input, cwd).find((t) => t.name === tool);
      const locked = Object.hasOwn(entries, tool) ? entries[tool] : undefined;
      let message;
      if (def) {
        const hash = await hashDefinition(def);
        if (locked?.hash === hash) {
          return { code: 0, stdout: `${tool} already matches ${lockLabel}; nothing to approve\n`, stderr: "" };
        }
        entries[tool] = { hash, definition: def };
        message = `Approved ${locked ? "the new definition of" : "new tool"} ${tool} for server ${server} in ${lockLabel}`;
      } else if (locked) {
        delete entries[tool];
        message = `Dropped ${tool} from server ${server} in ${lockLabel}; ${input} no longer lists it`;
      } else {
        throw new InputError(`tool "${tool}" is in neither ${lockLabel} (server ${server}) nor ${input}`);
      }
      writeFileSync(lockPath, serialiseLockfile(lock));
      return { code: 0, stdout: `${message}\n`, stderr: "" };
    }

    const lock = await parseLockfile(lockText, lockLabel);
    const server = pickServer(lock, lockLabel, values.server);
    const input = args[0];
    const inputText = readInput(input, cwd);
    const results = await checkServer(lock.servers[server], parseToolsList(inputText, input));
    const pinned = lock.servers[server].instructions;
    let checked;
    if (initialize !== undefined) {
      const text = readInput(initialize, cwd);
      const result = await checkInstructions(pinned, parseInitialize(text, initialize));
      if (result) checked = { result, initialize: { path: initialize, text } };
    } else if (pinned) {
      // Skipping them would report a pinned string as fine without ever reading it.
      throw new InputError(`${lockLabel} pins the instructions of server ${server}; pass its saved initialize response with --initialize <file>`);
    }
    const instructions = checked?.result;
    const failOn = values["fail-on"] as Risk;
    // A title-only change is risk none, so it never reaches any --fail-on level.
    const fail = rank(highestRisk(results, instructions)) >= rank(failOn);
    const stdout =
      values.format === "json"
        ? formatJson(server, lockLabel, results, instructions)
        : values.format === "inventory"
          ? formatInventory(results, {
              server,
              lock: lockLabel,
              input,
              version: VERSION,
              now,
              instructions: checked && { result: checked.result, initialize: checked.initialize.path },
            })
          : values.format === "sarif"
            ? formatSarif(results, {
                server,
                version: VERSION,
                input: { path: input, text: inputText },
                lock: { path: lockLabel, text: lockText },
                instructions: checked,
              })
            : formatText(server, lockLabel, results, instructions);
    return { code: fail ? 1 : 0, stdout, stderr: "" };
  } catch (e) {
    // Bad input gets one line (plus usage where it helps), never a stack trace.
    const message = e instanceof InputError ? e.message : `unexpected error: ${(e as Error).message}`;
    return { code: 2, stdout: "", stderr: `rugpull-gate: ${message}\n` };
  }
}

if (import.meta.main) {
  const { code, stdout, stderr } = await run(process.argv.slice(2));
  process.stdout.write(stdout);
  process.stderr.write(stderr);
  process.exitCode = code;
}
