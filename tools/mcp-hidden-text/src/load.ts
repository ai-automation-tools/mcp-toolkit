// Parse one saved tools/list file and walk every string in each tool. Pure: no Node built-ins
// (the browser demo runs this file too).

/** A problem with an input file. The CLI prints the message as one line, never a stack. */
export class InputError extends Error {}

/** One string in a tool: `key` is the property it sits under, `path` its JSON path in the tool. */
export type Text = { path: string; key: string; text: string };
export type Tool = { name: string; texts: Text[] };
export type Server = { id: string; tools: Tool[] };

// Real schemas are a handful of levels deep; a file past this is built to exhaust memory.
const MAX_DEPTH = 100;

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Own property only, so a hostile `__proto__` or `constructor` key never reads the prototype. */
function own(o: Record<string, unknown>, key: string): unknown {
  return Object.hasOwn(o, key) ? o[key] : undefined;
}

/** Every string value and every property name in a tool, in document order. */
function walk(tool: unknown, label: string): Text[] {
  const out: Text[] = [];
  const visit = (v: unknown, path: string, key: string, depth: number) => {
    if (depth > MAX_DEPTH) throw new InputError(`${label} is nested more than ${MAX_DEPTH} levels deep`);
    if (typeof v === "string") out.push({ path, key, text: v });
    else if (Array.isArray(v)) v.forEach((item, i) => visit(item, `${path}[${i}]`, key, depth + 1));
    else if (isObject(v)) {
      for (const [k, item] of Object.entries(v)) {
        // Clipped: every string under a key repeats it in its path.
        const short = k.length > 80 ? `${k.slice(0, 80)}...` : k;
        const at = /^[A-Za-z_$][\w$]*$/.test(short) ? `${path ? `${path}.` : ""}${short}` : `${path}[${JSON.stringify(short)}]`;
        out.push({ path: `${at} (property name)`, key: "", text: k });
        visit(item, at, k, depth + 1);
      }
    }
  };
  visit(tool, "", "", 0);
  return out;
}

/** A bare array of tools, `{ "tools": [...] }`, or a JSON-RPC `{ "result": { "tools": [...] } }`. */
export function parseTools(text: string, label: string): Tool[] {
  const body = text.replace(/^\uFEFF/, ""); // Windows editors save a byte order mark
  if (body.trim() === "") throw new InputError(`${label} is empty`);
  let doc: unknown;
  try {
    doc = JSON.parse(body);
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
    return { name, texts: walk(raw, label) };
  });
}

/** Turn `<server>.json` file names into server ids. */
export function buildServers(files: { id: string; text: string; label: string }[]): Server[] {
  if (files.length === 0) throw new InputError("no tools/list files to check");
  const ids = new Set<string>();
  return files.map((f) => {
    if (ids.has(f.id)) throw new InputError(`two files give the server id "${f.id}"`);
    ids.add(f.id);
    return { id: f.id, tools: parseTools(f.text, f.label) };
  });
}
