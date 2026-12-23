// Every property an inputSchema declares, wherever JSON Schema 2020-12 lets it: nested objects,
// array items, composition (allOf, $ref, if/then, ...). Pure: no Node built-ins (ADR-001).
//
// A property is identified by its place in the tool's arguments ("delivery.url"), not by its
// place in the schema, so moving one from `properties` into `allOf` or `$defs` is not a new
// property. Refs are followed inside the definition only; nothing is ever fetched.
// The schema is hostile input: both walks are iterative, refs have a cycle guard, and the
// expansion has a limit that is reported, never silent.

import { isObject, own, sortedKeys, type Json, type JsonObject } from "./canonical.ts";

/** A property of the arguments. `schemas` is every schema that applies to it or its items. */
export type DeclaredProperty = { name: string; path: string; where: string[]; schemas: Json[] };
/** A `$ref` whose target isn't in this definition. */
export type UnresolvedRef = { ref: string; where: string[] };
export type SchemaWalk = {
  properties: Map<string, DeclaredProperty>;
  unresolved: Map<string, UnresolvedRef>;
  /** False when the walk stopped at MAX_PLACES. */
  complete: boolean;
};

/** Refs that share a target multiply: a small schema can expand to billions of places. */
export const MAX_PLACES = 10_000;

type Step = "same" | "item" | "property" | "pattern" | "extra" | "definition";
/** Keywords that hold subschemas. "one" is a schema or an array of them, "map" is name -> schema.
 * The older drafts' `definitions`, `dependencies` and `additionalItems` are still in use. `propertyNames` is left out: it
 * constrains names and declares none. */
const SUBSCHEMAS: [keyword: string, shape: "one" | "map", step: Step][] = [
  ["properties", "map", "property"],
  ["patternProperties", "map", "pattern"],
  ["additionalProperties", "one", "extra"],
  ["unevaluatedProperties", "one", "extra"],
  ["allOf", "one", "same"],
  ["anyOf", "one", "same"],
  ["oneOf", "one", "same"],
  ["not", "one", "same"],
  ["if", "one", "same"],
  ["then", "one", "same"],
  ["else", "one", "same"],
  ["dependentSchemas", "map", "same"],
  ["dependencies", "map", "same"],
  ["contentSchema", "one", "same"],
  ["items", "one", "item"],
  ["prefixItems", "one", "item"],
  ["additionalItems", "one", "item"],
  ["unevaluatedItems", "one", "item"],
  ["contains", "one", "item"],
  ["$defs", "map", "definition"],
  ["definitions", "map", "definition"],
];
const REFS = ["$ref", "$dynamicRef", "$recursiveRef"];

type Child = { step: Step; name: string; schema: Json; where: string[] };

function children(schema: JsonObject, where: string[], definitions: boolean): Child[] {
  const out: Child[] = [];
  for (const [keyword, shape, step] of SUBSCHEMAS) {
    if (step === "definition" && !definitions) continue;
    const v = own(schema, keyword);
    if (v === undefined) continue;
    if (Array.isArray(v)) v.forEach((s, i) => out.push({ step, name: "*", schema: s, where: [...where, keyword, String(i)] }));
    else if (shape === "one") out.push({ step, name: "*", schema: v, where: [...where, keyword] });
    else if (isObject(v)) for (const name of sortedKeys(v)) out.push({ step, name, schema: v[name], where: [...where, keyword, name] });
  }
  return out;
}

// --- refs ----------------------------------------------------------------------------------

type Target = { schema: Json; where: string[]; base: string };

/** Split a URI reference into its document, resolved against `base`, and its fragment. */
function locate(ref: string, base: string): { doc: string; fragment: string } {
  const hash = ref.indexOf("#");
  const uri = hash < 0 ? ref : ref.slice(0, hash);
  const fragment = hash < 0 ? "" : ref.slice(hash + 1);
  if (uri === "") return { doc: base, fragment };
  try {
    return { doc: new URL(uri, base || undefined).href, fragment };
  } catch {
    return { doc: uri, fragment };
  }
}

function pointer(from: Target, fragment: string): Target | undefined {
  let tokens: string[];
  try {
    tokens = decodeURIComponent(fragment).split("/").slice(1);
  } catch {
    return undefined;
  }
  let at: Json | undefined = from.schema;
  const where = [...from.where];
  for (const token of tokens) {
    const key = token.replaceAll("~1", "/").replaceAll("~0", "~");
    if (Array.isArray(at)) at = /^\d+$/.test(key) ? at[Number(key)] : undefined;
    else at = isObject(at) ? own(at, key) : undefined;
    if (at === undefined) return undefined;
    where.push(key);
  }
  return { schema: at, where, base: from.base };
}

/** Finds a ref's targets in the definition itself: a JSON pointer, an `$anchor`, or a schema
 * bundled under its `$id`. A duplicated `$id` or anchor gives every match, so a decoy can't
 * hide the real one.
 * ponytail: `$dynamicRef` resolves like `$ref`, in its own document only; follow the dynamic
 * scope if a real server ever relies on it. */
function resolver(root: JsonObject) {
  const named = new Map<string, Target[]>();
  const bases = new Map<Json, string>();
  const add = (doc: string, fragment: string, t: Target) => {
    const key = `${doc}#${fragment}`;
    const list = named.get(key);
    if (list) list.push(t);
    else named.set(key, [t]);
  };
  const queue: Target[] = [{ schema: root, where: [], base: "" }];
  for (const t of queue) {
    if (!isObject(t.schema)) continue;
    let base = t.base;
    const id = own(t.schema, "$id");
    if (typeof id === "string") {
      const { doc, fragment } = locate(id, base);
      if (fragment === "") base = doc;
      else add(base, fragment, { ...t, base });
    }
    const here = { ...t, base };
    bases.set(t.schema, base);
    if (t.schema === root || base !== t.base) add(base, "", here);
    for (const keyword of ["$anchor", "$dynamicAnchor"]) {
      const anchor = own(t.schema, keyword);
      if (typeof anchor === "string") add(base, anchor, here);
    }
    for (const c of children(t.schema, t.where, true)) queue.push({ schema: c.schema, where: c.where, base });
  }
  return {
    baseOf: (schema: Json, otherwise: string) => bases.get(schema) ?? otherwise,
    resolve(ref: string, base: string): { uri: string; targets: Target[] } {
      const { doc, fragment } = locate(ref, base);
      const uri = `${doc}#${fragment}`;
      if (!fragment.startsWith("/")) return { uri, targets: named.get(uri) ?? [] };
      const docs = named.get(`${doc}#`) ?? [];
      return { uri, targets: docs.map((d) => pointer(d, fragment)).filter((t) => t !== undefined) };
    },
  };
}

// --- the walk ------------------------------------------------------------------------------

/** The ref targets a visit went through, innermost first: the cycle guard. */
type Entered = { schema: Json; up?: Entered };
type Visit = { schema: JsonObject; where: string[]; base: string; key: string; path: string; property?: DeclaredProperty; entered: Entered };

function hasEntered(e: Entered | undefined, schema: Json): boolean {
  for (; e; e = e.up) if (e.schema === schema) return true;
  return false;
}

export function walkSchema(root: Json | undefined): SchemaWalk {
  const out: SchemaWalk = { properties: new Map(), unresolved: new Map(), complete: true };
  if (!isObject(root)) return out;
  const { baseOf, resolve } = resolver(root);
  const queue: Visit[] = [{ schema: root, where: [], base: baseOf(root, ""), key: "", path: "", entered: { schema: root } }];
  let places = 1;

  for (const v of queue) {
    v.property?.schemas.push(v.schema);

    for (const keyword of REFS) {
      const ref = own(v.schema, keyword);
      if (typeof ref !== "string") continue;
      const { uri, targets } = resolve(ref, v.base);
      if (targets.length === 0) {
        const key = `${v.key} ${uri}`;
        if (!out.unresolved.has(key)) out.unresolved.set(key, { ref, where: [...v.where, keyword] });
      }
      for (const t of targets) {
        if (!isObject(t.schema) || hasEntered(v.entered, t.schema)) continue;
        if (++places > MAX_PLACES) return { ...out, complete: false };
        queue.push({ ...v, schema: t.schema, where: t.where, base: baseOf(t.schema, t.base), entered: { schema: t.schema, up: v.entered } });
      }
    }

    // Not the definitions: one declares nothing until a ref reaches it.
    for (const c of children(v.schema, v.where, false)) {
      if (++places > MAX_PLACES) return { ...out, complete: false };
      if (c.schema === false) continue; // `false` forbids the property
      let { key, path, property } = v;
      if (c.step === "item") {
        key += "[]";
        path += "[]";
      } else if (c.step !== "same") {
        key += `${c.step}${JSON.stringify(c.name)}`;
        path = path === "" ? c.name : `${path}.${c.name}`;
        // `additionalProperties: true` is the default written out, not a declaration.
        if (c.step === "extra" && !isObject(c.schema)) continue;
        property = out.properties.get(key);
        if (!property) {
          property = { name: c.name, path, where: c.where, schemas: [] };
          out.properties.set(key, property);
        }
      }
      if (isObject(c.schema)) {
        queue.push({ schema: c.schema, where: c.where, base: baseOf(c.schema, v.base), key, path, property, entered: v.entered });
      }
    }
  }
  return out;
}
