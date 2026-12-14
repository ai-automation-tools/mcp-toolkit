// Parse one saved tools/list file into the name and description of each tool. Pure: no Node
// built-ins (the browser demo runs this file too).

/** A problem with an input file. The CLI prints the message as one line, never a stack. */
export class InputError extends Error {}

export type Tool = { name: string; description: string };
export type Server = { id: string; tools: Tool[] };

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Own property only, so a hostile `__proto__` or `constructor` key never reads the prototype. */
function own(o: Record<string, unknown>, key: string): unknown {
  return Object.hasOwn(o, key) ? o[key] : undefined;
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
  const seen = new Set<string>();
  return list.map((raw, i) => {
    if (!isObject(raw)) throw new InputError(`${label}: tool #${i + 1} is not an object`);
    const name = own(raw, "name");
    if (typeof name !== "string" || name === "") throw new InputError(`${label}: tool #${i + 1} has no name`);
    if (seen.has(name)) throw new InputError(`${label} lists tool ${JSON.stringify(name)} twice`);
    seen.add(name);
    const description = own(raw, "description");
    return { name, description: typeof description === "string" ? description : "" };
  });
}

/** Turn `<server>.json` file names into server ids, and refuse a set that can't be compared. */
export function buildServers(files: { id: string; text: string; label: string }[]): Server[] {
  const ids = new Set<string>();
  const servers = files.map((f) => {
    if (ids.has(f.id)) throw new InputError(`two files give the server id "${f.id}"`);
    ids.add(f.id);
    return { id: f.id, tools: parseTools(f.text, f.label) };
  });
  if (servers.length < 2) throw new InputError("needs the tools/list of two or more servers to compare");
  return servers;
}
