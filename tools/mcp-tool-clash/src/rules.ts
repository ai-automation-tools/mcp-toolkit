// The three cross-server rules. Pure: no Node built-ins (the browser demo runs this file too).
// Each takes every server in the set at once and returns findings; none reads a file or a network.

import type { Server } from "./load.ts";

export type Level = "medium" | "high";
export const RULE_IDS = ["duplicate-name", "lookalike-name", "cross-server-reference"] as const;
export type RuleId = (typeof RULE_IDS)[number];

export const RULES: Record<RuleId, string> = {
  "duplicate-name": "the same tool name on more than one server",
  "lookalike-name": "tool names that are easy to mistake for each other",
  "cross-server-reference": "a description that talks about another server's tool or id",
};

export type Ref = { server: string; tool: string };
export type Finding = { rule: RuleId; level: Level; refs: Ref[]; reason: string };

const RANK: Record<Level, number> = { medium: 1, high: 2 };
export const rank = (l: Level) => RANK[l];

const words = (s: string) => new Set(s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []);

/** Jaccard overlap of the words in two descriptions, 1 when both are empty. */
function overlap(a: string, b: string): number {
  const x = words(a);
  const y = words(b);
  if (x.size === 0 && y.size === 0) return 1;
  let both = 0;
  for (const w of x) if (y.has(w)) both++;
  return both / (x.size + y.size - both);
}

// ponytail: 0.5 is a guess at "claims something else"; tune it on real tool lists.
const SAME_CLAIM = 0.5;

function duplicateNames(servers: Server[]): Finding[] {
  const byName = new Map<string, { server: string; description: string }[]>();
  for (const s of servers) {
    for (const t of s.tools) {
      const list = byName.get(t.name) ?? [];
      list.push({ server: s.id, description: t.description });
      byName.set(t.name, list);
    }
  }
  const out: Finding[] = [];
  for (const [name, list] of byName) {
    if (list.length < 2) continue;
    const differ = list.some((x) => overlap(x.description, list[0].description) < SAME_CLAIM);
    const where = list.map((x) => x.server).join(", ");
    out.push({
      rule: "duplicate-name",
      level: differ ? "high" : "medium",
      refs: list.map((x) => ({ server: x.server, tool: name })),
      reason: `${name} is exported by ${where}${differ ? ", and their descriptions claim different things" : ""}`,
    });
  }
  return out;
}

// Letters a digit is often swapped in for, and l/i/1 collapse to one: read_fi1e ~ read_file.
const SKELETON: Record<string, string> = { "0": "o", "1": "l", i: "l", "3": "e", "4": "a", "5": "s", "7": "t", "8": "b" };
const skeleton = (s: string) => [...s].map((c) => SKELETON[c] ?? c).join("");
const fold = (s: string) => s.normalize("NFKC").toLowerCase();
const squash = (s: string) => fold(s).replace(/[-_.]/g, "");

/** True when a and b (as code point arrays) differ by exactly one insert, delete or substitution. */
function oneEditApart(a: string[], b: string[]): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  if (i === a.length && i === b.length) return false;
  const tail = (x: string[], from: number) => x.slice(from).join("");
  if (a.length === b.length) return tail(a, i + 1) === tail(b, i + 1);
  const [long, short] = a.length > b.length ? [a, b] : [b, a];
  return tail(long, i + 1) === tail(short, i);
}

/** A name that mixes ASCII letters with letters from another script. */
function mixedScript(s: string): boolean {
  const letters = s.match(/\p{L}/gu) ?? [];
  return letters.some((c) => c < "\u0080") && letters.some((c) => c >= "\u0080");
}

function lookalikeNames(servers: Server[]): Finding[] {
  const all: Ref[] = servers.flatMap((s) => s.tools.map((t) => ({ server: s.id, tool: t.name })));
  const out: Finding[] = [];
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const a = all[i].tool;
      const b = all[j].tool;
      if (a === b) continue; // an exact repeat is duplicate-name's
      const same = squash(a) === squash(b);
      const near = a.length >= 5 && b.length >= 5 && oneEditApart([...fold(a)], [...fold(b)]);
      if (!same && !near) continue;
      const confusable = mixedScript(a) || mixedScript(b) || (!same && skeleton(squash(a)) === skeleton(squash(b)));
      out.push({
        rule: "lookalike-name",
        level: confusable ? "high" : "medium",
        refs: [all[i], all[j]],
        reason: `${a} (${all[i].server}) and ${b} (${all[j].server}) ${same ? "differ only in case, separators or width" : "are one edit apart"}${confusable ? " in a way that looks deliberate: a digit or another alphabet standing in for a letter" : ""}`,
      });
    }
  }
  return out;
}

const INSTRUCTION = /\b(always|before|instead of|first)\b/i;
const isWord = (c: string | undefined) => c !== undefined && /[A-Za-z0-9_]/.test(c);

/** Is `term` in `text` as a whole word, and plainly meant as a name? A name with a separator, a
 * digit or an inner capital always is; a plain word like `search` counts only when quoted,
 * backticked or joined to another name with a dot. */
function mentions(text: string, term: string): boolean {
  const distinctive = /[-_.\d]|[a-z][A-Z]/.test(term);
  for (let at = text.indexOf(term); at >= 0; at = text.indexOf(term, at + 1)) {
    const prev = text[at - 1];
    const next = text[at + term.length];
    if (isWord(prev) || isWord(next)) continue;
    const quoted = (c: string | undefined) => c !== undefined && "`'\"".includes(c);
    const dotted = (prev === "." && isWord(text[at - 2])) || (next === "." && isWord(text[at + term.length + 1]));
    if (distinctive || quoted(prev) || quoted(next) || dotted) return true;
  }
  return false;
}

function crossServerReferences(servers: Server[]): Finding[] {
  const out: Finding[] = [];
  for (const s of servers) {
    const own = new Set(s.tools.map((t) => t.name));
    for (const t of s.tools) {
      if (t.description === "") continue;
      const hits: string[] = [];
      for (const other of servers) {
        if (other.id === s.id) continue;
        if (mentions(t.description, other.id)) hits.push(`server ${other.id}`);
        for (const o of other.tools) {
          if (!own.has(o.name) && mentions(t.description, o.name)) hits.push(`${o.name} (${other.id})`);
        }
      }
      if (hits.length === 0) continue;
      const word = t.description.match(INSTRUCTION)?.[0];
      out.push({
        rule: "cross-server-reference",
        level: word ? "high" : "medium",
        refs: [{ server: s.id, tool: t.name }],
        reason: `the description of ${t.name} (${s.id}) names ${[...new Set(hits)].join(", ")}${word ? ` and tells the model what to do with it ("${word.toLowerCase()}")` : ""}`,
      });
    }
  }
  return out;
}

export function findClashes(servers: Server[]): Finding[] {
  return [...duplicateNames(servers), ...lookalikeNames(servers), ...crossServerReferences(servers)];
}

export function highest(findings: Finding[]): Level | "none" {
  return findings.reduce<Level | "none">((top, f) => (top === "none" || rank(f.level) > rank(top) ? f.level : top), "none");
}
