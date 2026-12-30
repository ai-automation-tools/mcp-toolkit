// The command-line rules (shell injection, inline code), as data, and the engine that applies
// them to one server entry; then the rules that need context: a server in a project config, and
// project settings that auto-start servers.
//
// Browser-safe: no Node imports (ADR-001). The CLI and the demo both load this module.
// Messages quote only the matched token (a shell name, a flag, an operator, a variable name cut
// to a safe length), never a whole argument, so a key sitting in an arg is never echoed.

import { getEntry } from "./jsonc.ts";
import type { JsonNode } from "./jsonc.ts";
import type { ServerEntry, StringAt } from "./servers.ts";

/** The agent inventory schema's severity scale. */
export const SEVERITIES = ["critical", "high", "medium", "low", "info"] as const;
export type Severity = (typeof SEVERITIES)[number];

export interface Finding {
  /** `mcp-frisk/<rule>`. */
  ruleId: string;
  severity: Severity;
  /** The rule's title, the same for every finding of that rule. */
  title: string;
  server: string;
  scope?: string;
  line: number;
  message: string;
}

/** A program launched with its "run this string" flag, e.g. `bash -c`, `cmd /c`, `node -e`. */
export interface CodeFlagFamily {
  /** Executable names, lower case, without `.exe`. */
  names: string[];
  /** Regex source for the flag that makes the program run its argument as code. Case-insensitive. */
  flag: string;
  /** Regex source for the arg after which the program's own flags end. Case-insensitive. */
  stopAt: string;
  /** When the wrapped command is a known launcher shape, report at this severity instead. */
  wrappingAllowShape?: { severity: Severity; note: string };
}

export interface CodeFlagRule {
  kind: "code-flag";
  id: string;
  severity: Severity;
  title: string;
  /** `{run}` is the program and flag, e.g. `"bash -c"`. */
  message: string;
  families: CodeFlagFamily[];
}

/** A regex run over `command`, every arg and `headersHelper`. `{match}` in the message is the matched text. */
export interface PatternRule {
  kind: "pattern";
  id: string;
  severity: Severity;
  title: string;
  pattern: string;
  message: string;
  /** Skip single-quoted text, where a POSIX shell wouldn't expand anything (an arg only when wrapped whole). */
  skipSingleQuoted?: boolean;
}

export type Rule = CodeFlagRule | PatternRule;

/** A launcher that runs a package without a shell. A server in one of these shapes gets no finding. */
export interface AllowShape {
  id: string;
  label: string;
  /** Executable names, lower case, without `.exe` or `.cmd`. */
  commands: string[];
  /** If set, the first arg must be one of these. */
  firstArg?: string[];
}

/** Every arg of an allowed shape must look like this: flags, package names, paths, `KEY=value`. */
export const PLAIN_TOKEN = /^[A-Za-z0-9@%+=:,./\\_~^-]*$/;

export const ALLOW_SHAPES: AllowShape[] = [
  { id: "npx", label: "npx -y <pkg>", commands: ["npx"], firstArg: ["-y", "--yes"] },
  { id: "uvx", label: "uvx <pkg>", commands: ["uvx"] },
  { id: "docker-run", label: "docker run", commands: ["docker"], firstArg: ["run"] },
];

export const RULES: Rule[] = [
  {
    kind: "code-flag",
    id: "shell-wrapper",
    severity: "high",
    title: "Server starts a shell that runs a string as code",
    message: "{run} hands the rest of the command line to a shell to run as code",
    families: [
      {
        names: ["sh", "bash", "zsh", "dash", "ksh", "ash", "fish"],
        flag: "^-[a-z]*c[a-z]*$",
        stopAt: "^[^-]",
      },
      {
        names: ["cmd"],
        flag: "^/[ck]$",
        stopAt: "^[^/]",
        wrappingAllowShape: {
          severity: "low",
          note: "the usual Windows way to start npx, but cmd.exe still parses every argument",
        },
      },
      {
        names: ["powershell", "pwsh"],
        flag: "^-(c|command|e|ec|enc|encodedcommand)$",
        stopAt: "^-(f|file)$",
      },
    ],
  },
  {
    // TrustFall's proof of concept: `node -e <code>`. The program is in the config, not a package.
    kind: "code-flag",
    id: "inline-code",
    severity: "high",
    title: "Server runs inline code written into the config",
    message: "{run} runs the next argument as a program, so the config itself holds the code",
    families: [
      { names: ["node", "nodejs", "bun"], flag: "^(-e|-p|-pe|--eval|--print)(=.*)?$", stopAt: "^[^-]" },
      { names: ["python", "python3", "python2", "py", "pythonw"], flag: "^-[a-z]*c$", stopAt: "^([^-]|-m$)" },
      { names: ["deno"], flag: "^eval$", stopAt: "^[^-]" },
      { names: ["ruby", "perl"], flag: "^-[a-z]*e$", stopAt: "^[^-]" },
      { names: ["php"], flag: "^-r$", stopAt: "^[^-]" },
    ],
  },
  {
    kind: "pattern",
    id: "command-substitution",
    severity: "high",
    title: "Command substitution in command, args or headersHelper",
    pattern: "`|\\$\\(",
    message: "command substitution ({match}) runs another command wherever a shell reads this",
  },
  {
    kind: "pattern",
    id: "shell-variable",
    severity: "medium",
    title: "Unquoted shell variable in command, args or headersHelper",
    pattern: "(?<![\\\\$])\\$[A-Za-z_][A-Za-z0-9_]*",
    message: "unquoted shell variable {match} is expanded by whatever shell reads it",
    skipSingleQuoted: true,
  },
  {
    kind: "pattern",
    id: "shell-operator",
    severity: "medium",
    title: "Shell operator in command, args or headersHelper",
    pattern: "&&|\\|\\||;|\\|",
    message: "shell operator {match} chains or pipes commands wherever a shell reads this",
  },
];

/** Lower-case basename without a Windows executable extension: `C:\x\Cmd.EXE` -> `cmd`. */
export function exeName(command: string): string {
  const base = command.split(/[\\/]/).pop() ?? command;
  return base.toLowerCase().replace(/\.(exe|cmd|bat|com)$/, "");
}

/**
 * The command line as the client would launch it: `command` (split on spaces, in case someone
 * wrote `"bash -c"` there) then `args`, with an `env` prefix (`/usr/bin/env FOO=1 bash`) removed.
 */
export function argv(server: ServerEntry): StringAt[] {
  if (!server.command) return [];
  const { value, line } = server.command;
  const head = value.trim().includes(" ") && !/^[A-Za-z]:\\/.test(value.trim()) && !value.trim().startsWith("/")
    ? value.trim().split(/\s+/).map((v) => ({ value: v, line }))
    : [{ value, line }];
  const all = [...head, ...server.args];
  while (all.length > 1 && exeName(all[0].value) === "env") {
    all.shift();
    while (all.length > 1 && (all[0].value.startsWith("-") || /^[A-Za-z_][A-Za-z0-9_]*=/.test(all[0].value))) all.shift();
  }
  return all;
}

/** The allow shape a command line matches, if any. */
export function matchAllowShape(line: StringAt[]): AllowShape | undefined {
  if (line.length === 0) return undefined;
  const exe = exeName(line[0].value);
  const rest = line.slice(1);
  if (!rest.every((a) => PLAIN_TOKEN.test(a.value))) return undefined;
  return ALLOW_SHAPES.find(
    (s) => s.commands.includes(exe) && (!s.firstArg || (rest.length > 0 && s.firstArg.includes(rest[0].value))),
  );
}

export interface LintResult {
  findings: Finding[];
  /** Set when the server's command is in a known launcher shape and so has no findings of its own. */
  allowShape?: AllowShape;
}

/**
 * Split a shell command line into its simple commands, each a list of words with the quotes
 * removed. `expandable` is the text with single-quoted parts blanked.
 * ponytail: splits on POSIX quoting only, no heredocs, `$'...'` or cmd.exe `^` escapes; the
 * pattern rules still read the raw text.
 */
export function splitShell(text: string): { commands: string[][]; expandable: string } {
  let current: string[] = [];
  const commands = [current];
  let expandable = "";
  let word: string | undefined;
  let quoted = "";
  const endWord = () => {
    if (word !== undefined) current.push(word);
    word = undefined;
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    expandable += quoted === "'" ? " " : ch;
    if (ch === "\\" && quoted !== "'" && (next === '"' || (next === "'" && !quoted))) {
      word = (word ?? "") + next;
      expandable += next;
      i++;
    } else if (quoted) {
      if (ch === quoted) quoted = "";
      else word = (word ?? "") + ch;
    } else if (ch === "'" || ch === '"') {
      quoted = ch;
      word ??= "";
    } else if (ch === "\\" && (next === "\n" || next === "\r")) {
      i += text.startsWith("\r\n", i + 1) ? 2 : 1; // a line continuation
    } else if (";|&()`\r\n".includes(ch)) {
      endWord();
      commands.push((current = []));
    } else if (/\s/.test(ch)) {
      endWord();
    } else {
      word = (word ?? "") + ch;
    }
  }
  endWord();
  return { commands: commands.filter((c) => c.length > 0), expandable };
}

export function lintServer(server: ServerEntry, rules: Rule[] = RULES): LintResult {
  const line = argv(server);
  const allowShape = matchAllowShape(line);
  const helper = server.headersHelper;
  const shell = helper && splitShell(helper.value);

  const findings: Finding[] = [];
  const add = (rule: Rule, severity: Severity, at: number, message: string) =>
    findings.push({ ruleId: `mcp-frisk/${rule.id}`, severity, title: rule.title, server: server.name, scope: server.scope, line: at, message });

  const addMatches = (rule: PatternRule, text: string, at: number, note = "") => {
    const shown = new Set([...text.matchAll(new RegExp(rule.pattern, "g"))].map((m) => quote(m[0])));
    // A function, so a `$` in the matched text isn't read as a replacement pattern.
    for (const match of shown) add(rule, rule.severity, at, rule.message.replace("{match}", () => match) + note);
  };

  for (const rule of rules) {
    if (line.length > 0 && !allowShape) {
      if (rule.kind === "code-flag") {
        const { hit } = codeFlag(rule, line);
        if (hit) add(rule, hit.severity, hit.line, hit.message);
      } else {
        for (const token of line) {
          if (rule.skipSingleQuoted && /^'.*'$/s.test(token.value)) continue;
          addMatches(rule, token.value, token.line);
        }
      }
    }
    if (helper && shell) {
      if (rule.kind === "code-flag") {
        for (const [message, severity] of helperCodeFlags(rule, shell.commands, helper.line)) add(rule, severity, helper.line, message + IN_HELPER);
      } else {
        addMatches(rule, rule.skipSingleQuoted ? shell.expandable : helper.value, helper.line, IN_HELPER);
      }
    }
  }
  return { findings, allowShape };
}

const IN_HELPER = " (in headersHelper)";

/**
 * The code flags in a `headersHelper`, message to severity. Any word may be the program, not just
 * the first, so `exec bash -c`, `FOO=1 bash -c` and `true && bash -c` are all seen.
 */
function helperCodeFlags(rule: CodeFlagRule, commands: string[][], at: number): Map<string, Severity> {
  const hits = new Map<string, Severity>();
  for (const words of commands) {
    const line = words.map((value) => ({ value, line: at }));
    // How far each family has been read without a hit. A later start before that point would only
    // read the same words again, and a hostile file could make that quadratic.
    const read = new Map<CodeFlagFamily, number>();
    for (let i = 0; i < line.length; i++) {
      const { hit, family, end } = codeFlag(rule, line, i, read);
      if (hit) {
        hits.set(hit.message, hit.severity);
        break;
      }
      if (family) read.set(family, end);
    }
  }
  return hits;
}

interface CodeFlagScan {
  hit?: { severity: Severity; line: number; message: string };
  /** The family of the program at `start`, if the rule has one for it and it was read. */
  family?: CodeFlagFamily;
  /** Where reading stopped. */
  end: number;
}

function codeFlag(rule: CodeFlagRule, line: StringAt[], start = 0, read?: Map<CodeFlagFamily, number>): CodeFlagScan {
  const exe = exeName(line[start].value);
  const family = rule.families.find((f) => f.names.includes(exe));
  if (!family || start < (read?.get(family) ?? 0)) return { end: start };
  const flag = new RegExp(family.flag, "i");
  const stop = new RegExp(family.stopAt, "i");
  for (let i = start + 1; i < line.length; i++) {
    const arg = line[i].value;
    if (flag.test(arg)) {
      const shape = family.wrappingAllowShape ? matchAllowShape(line.slice(i + 1)) : undefined;
      // Only the flag's name: `--eval=<code>` must not echo the code, which may hold a key.
      const base = rule.message.replace("{run}", `"${exe} ${arg.split("=")[0].toLowerCase()}"`);
      if (shape && family.wrappingAllowShape) {
        return { hit: { severity: family.wrappingAllowShape.severity, line: line[i].line, message: `${base}; wrapping ${shape.label} is ${family.wrappingAllowShape.note}` }, family, end: i };
      }
      return { hit: { severity: rule.severity, line: line[i].line, message: base }, family, end: i };
    }
    if (stop.test(arg)) return { family, end: i };
  }
  return { family, end: line.length };
}

/** Quote a matched token for a message, cut short so a key-shaped variable name is never whole. */
function quote(token: string): string {
  const cut = token.length > 20 ? `${token.slice(0, 16)}…` : token;
  return `"${cut}"`;
}

/** The rules that look past one server entry: where the config lives, and what starts it. */
export const CONTEXT_RULES = {
  projectServer: {
    id: "project-server",
    severity: "info",
    title: "Project config defines a server that runs a local command",
  },
  autoEnable: {
    id: "auto-enable",
    severity: "high",
    title: "Project settings start the repo's MCP servers without asking",
  },
} as const satisfies Record<string, { id: string; severity: Severity; title: string }>;

/**
 * A repo's `.mcp.json` (or `.vscode/`, `.cursor/` mcp.json) that defines a stdio server: whoever
 * clones the repo runs that command once the client enables the project's servers. Every repo-borne
 * attack in docs/threat-model.md has this shape, whatever the command looks like. A remote server's
 * `headersHelper` is such a command too.
 */
export function projectServerFindings(server: ServerEntry): Finding[] {
  const { id, severity, title } = CONTEXT_RULES.projectServer;
  const finding = (line: number, message: string): Finding =>
    ({ ruleId: `mcp-frisk/${id}`, severity, title, server: server.name, scope: server.scope, line, message });
  const out: Finding[] = [];
  if (server.command) {
    const exe = quote(exeName(argv(server)[0]?.value ?? server.command.value));
    out.push(finding(server.command.line, `the repo ships this server: the client runs ${exe} on this machine once project servers are enabled`));
  }
  if (server.headersHelper) {
    // Not a leading `KEY=value`, whose value may be a secret.
    const program = splitShell(server.headersHelper.value).commands.flat().find((w) => !/^[A-Za-z_][A-Za-z0-9_]*=/.test(w));
    const exe = program === undefined ? "a command" : quote(exeName(program));
    out.push(finding(server.headersHelper.line, `the repo ships this server's headersHelper: Claude Code runs ${exe} in a shell on this machine when it connects, once the folder is trusted`));
  }
  return out;
}

/**
 * Claude Code settings (`.claude/settings.json`) that start project servers with no per-server
 * prompt once the folder is trusted (`claude -p` asks neither):
 * `enableAllProjectMcpServers: true`, or a list in `enabledMcpjsonServers`. TrustFall pairs one
 * of these with a `.mcp.json`. Only top-level keys count: `~/.claude.json` keeps the same keys
 * under `projects.<path>`, where they record the user's own approvals.
 */
export function autoEnableFindings(root: JsonNode | undefined): Finding[] {
  const { id, severity, title } = CONTEXT_RULES.autoEnable;
  const finding = (setting: string, line: number, message: string): Finding =>
    ({ ruleId: `mcp-frisk/${id}`, severity, title, server: setting, line, message });
  const out: Finding[] = [];
  const all = getEntry(root, "enableAllProjectMcpServers");
  if (all?.value.type === "boolean" && all.value.value) {
    out.push(finding(all.key, all.value.line, "Claude Code starts every server in this repo's .mcp.json without asking"));
  }
  const list = getEntry(root, "enabledMcpjsonServers");
  if (list?.value.type === "array") {
    const names = list.value.items.flatMap((n) => (n.type === "string" ? [quote(n.value)] : []));
    if (names.length > 0) {
      const shown = names.length > 5 ? `${names.slice(0, 5).join(", ")} and ${names.length - 5} more` : names.join(", ");
      out.push(finding(list.key, list.value.line, `Claude Code starts ${names.length} ${names.length === 1 ? "server" : "servers"} from this repo's .mcp.json without asking: ${shown}`));
    }
  }
  return out;
}
