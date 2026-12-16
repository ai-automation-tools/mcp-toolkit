// Read a leanproxy pin file (pins.json) into lock entries. Pure: no Node built-ins (ADR-001).
//
// leanproxy (mmornati/leanproxy-mcp, pkg/toolpin/store.go) writes:
//   { "version": 1, "servers": { "<id>": { "tools": { "<tool>": {
//       "hash": "sha256:<hex>", "definition": { <canonical definition> },
//       "pending": { ... }, "removed_at": "...", ... } } } } }
// Its hash covers the same fields, canonicalised the same way, as ours (src/canonical.ts), so
// an approved definition carries over as is. Only approved definitions are imported: a
// "pending" definition was never approved, and a tool with no "hash" was never approved at all.
// A tool leanproxy marks removed keeps its approved definition, so check reports it removed.

import { canonicaliseTool, hashDefinition, InputError, isObject, own, sortedKeys, type ToolDefinition } from "./canonical.ts";
import { lockServer, type ServerLock } from "./lockfile.ts";

export const LEANPROXY_PIN_VERSION = 1;

export type ImportedServer = { id: string; lock: ServerLock; unapproved: string[] };

/** Parse a leanproxy pin file and verify every approved definition against its hash. */
export async function importLeanproxyPins(text: string, label: string): Promise<ImportedServer[]> {
  if (text.trim() === "") throw new InputError(`${label} is empty`);
  let doc: unknown;
  try {
    doc = JSON.parse(text);
  } catch {
    throw new InputError(`${label} is not valid JSON`);
  }
  const version = isObject(doc) ? own(doc, "version") : undefined;
  if (!isObject(doc) || typeof version !== "number") {
    throw new InputError(`${label} is not a leanproxy pin file (no "version")`);
  }
  if (version !== LEANPROXY_PIN_VERSION) {
    throw new InputError(`${label} is leanproxy pin file version ${version}; rugpull-gate reads version ${LEANPROXY_PIN_VERSION}`);
  }
  const servers = own(doc, "servers");
  if (!isObject(servers)) throw new InputError(`${label} has no "servers" object`);
  const out: ImportedServer[] = [];
  for (const id of sortedKeys(servers)) {
    const server = servers[id];
    const tools = isObject(server) ? own(server, "tools") : undefined;
    if (!isObject(tools)) throw new InputError(`${label}: server ${JSON.stringify(id)} has no "tools" object`);
    const approved: ToolDefinition[] = [];
    const unapproved: string[] = [];
    for (const name of sortedKeys(tools)) {
      const where = `${label}: server ${JSON.stringify(id)}, tool ${JSON.stringify(name)}`;
      const entry = tools[name];
      if (!isObject(entry)) throw new InputError(`${where} is not a JSON object`);
      const hash = own(entry, "hash");
      if (hash === undefined || hash === "") {
        unapproved.push(name);
        continue;
      }
      const raw = own(entry, "definition");
      if (typeof hash !== "string" || !isObject(raw)) throw new InputError(`${where} needs "hash" and "definition"`);
      const def = canonicaliseTool(raw, where);
      if (def.name !== name) throw new InputError(`${where} has a definition named ${JSON.stringify(def.name)}`);
      // ponytail: Go's encoder escapes U+2028 and U+2029 and keeps integers past 2^53 exact, and
      // JSON.stringify does neither, so a definition holding one is refused here rather than
      // imported under a different hash. Port canonicalNumber/writeString if anyone hits it.
      if ((await hashDefinition(def)) !== hash) {
        throw new InputError(`${where} has a hash that does not match its definition (edited by hand, or a definition rugpull-gate can't reproduce); refusing to import it`);
      }
      approved.push(def);
    }
    out.push({ id, lock: await lockServer(approved), unapproved });
  }
  if (out.length === 0) throw new InputError(`${label} pins no servers`);
  return out;
}
