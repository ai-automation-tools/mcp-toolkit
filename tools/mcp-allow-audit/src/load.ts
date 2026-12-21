// Parse the files of one setup: Claude Code settings files (permission rules), MCP config files
// (server names) and saved tools/list files (tool names and hints). Pure: no Node built-ins
// (the browser demo runs this file too).

/** A problem with an input file. The CLI prints the message as one line, never a stack. */
export class InputError extends Error {}

export type Kind = "allow" | "deny" | "ask";
export type Rule = { kind: Kind; text: string; source: string };
export type Tool = { name: string; readOnly: boolean; destructive: boolean };
export type Setup = {
  rules: Rule[];
  /** Server names as the configs write them. */
  servers: string[];
  /** Saved tool lists by server id. */
  tools: Map<string, Tool[]>;
  files: number;
};

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Own property only, so a hostile `__proto__` or `constructor` key never reads the prototype. */
const own = (o: Record<string, unknown>, key: string): unknown => (Object.hasOwn(o, key) ? o[key] : undefined);

/** JSON with `//` and `/* *\/` comments and trailing commas, the way editors write settings files.
 * String contents are never touched. */
export function parseJsonc(text: string, label: string): unknown {
  let out = "";
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      let j = i + 1;
      while (j < text.length && text[j] !== '"') j += text[j] === "\\" ? 2 : 1;
      out += text.slice(i, j + 1);
      i = j;
    } else if (c === "/" && text[i + 1] === "/") {
      while (i < text.length && text[i] !== "\n") i++;
      out += "\n";
    } else if (c === "/" && text[i + 1] === "*") {
      const end = text.indexOf("*/", i + 2);
      i = end < 0 ? text.length : end + 1;
      out += " ";
    } else {
      out += c;
    }
  }
  try {
    return JSON.parse(out.replace(/^\uFEFF/, "").replace(/,(\s*[}\]])/g, "$1"));
  } catch {
    throw new InputError(`${label} is not valid JSON`);
  }
}

/** Claude Code names a server in a rule with every character outside letters, digits, `_` and `-`
 * turned into `_`. */
export const normalise = (name: string) => name.replace(/[^A-Za-z0-9_-]/g, "_");

/** Rules from a settings file's `permissions` block, and server names from `mcpServers` (a
 * `.mcp.json`) or `projects.<path>.mcpServers` (`~/.claude.json`). A file may hold either or both,
 * and a file with neither adds nothing. */
export function readFile(text: string, label: string): { rules: Rule[]; servers: string[] } {
  if (text.trim() === "") throw new InputError(`${label} is empty`);
  const doc = parseJsonc(text, label);
  if (!isObject(doc)) throw new InputError(`${label} is not a JSON object`);
  const rules: Rule[] = [];
  const permissions = own(doc, "permissions");
  if (isObject(permissions)) {
    for (const kind of ["allow", "deny", "ask"] as const) {
      const list = own(permissions, kind);
      if (!Array.isArray(list)) continue;
      for (const entry of list) if (typeof entry === "string") rules.push({ kind, text: entry, source: label });
    }
  }
  const servers: string[] = [];
  const keysOf = (v: unknown) => (isObject(v) ? Object.keys(v) : []);
  servers.push(...keysOf(own(doc, "mcpServers")));
  const projects = own(doc, "projects");
  if (isObject(projects)) for (const p of Object.values(projects)) if (isObject(p)) servers.push(...keysOf(own(p, "mcpServers")));
  return { rules, servers };
}

/** A bare array of tools, `{ "tools": [...] }`, or a JSON-RPC `{ "result": { "tools": [...] } }`. */
export function parseTools(text: string, label: string): Tool[] {
  if (text.trim() === "") throw new InputError(`${label} is empty`);
  let doc: unknown;
  try {
    doc = JSON.parse(text);
  } catch {
    throw new InputError(`${label} is not valid JSON`);
  }
  let list: unknown = doc;
  if (isObject(doc)) {
    if (own(doc, "error") !== undefined) throw new InputError(`${label} is a JSON-RPC error response, not a tools/list result`);
    const result = own(doc, "result");
    list = own(isObject(result) ? result : doc, "tools");
  }
  if (!Array.isArray(list)) throw new InputError(`${label} has no "tools" array`);
  return list.map((raw, i) => {
    if (!isObject(raw)) throw new InputError(`${label}: tool #${i + 1} is not an object`);
    const name = own(raw, "name");
    if (typeof name !== "string" || name === "") throw new InputError(`${label}: tool #${i + 1} has no name`);
    const a = own(raw, "annotations");
    const hint = (k: string) => (isObject(a) ? own(a, k) : undefined);
    return { name, readOnly: hint("readOnlyHint") === true, destructive: hint("destructiveHint") === true };
  });
}

export type Files = { label: string; text: string }[];
export type ToolFiles = { id: string; label: string; text: string }[];

export function buildSetup(files: Files, toolFiles: ToolFiles = []): Setup {
  const setup: Setup = { rules: [], servers: [], tools: new Map(), files: files.length };
  for (const f of files) {
    const got = readFile(f.text, f.label);
    setup.rules.push(...got.rules);
    setup.servers.push(...got.servers);
  }
  for (const t of toolFiles) {
    const id = normalise(t.id);
    if (setup.tools.has(id)) throw new InputError(`two tool lists give the server id "${t.id}"`);
    setup.tools.set(id, parseTools(t.text, t.label));
  }
  if (files.length === 0) throw new InputError("needs at least one settings or MCP config file");
  return setup;
}
