// The five rules. Each looks at one string at a time. Pure: no Node built-ins (the browser demo
// runs this file too). Nothing here decodes a blob or follows a link.

import { codepoint, escape } from "./escape.ts";
import type { Server, Text } from "./load.ts";

export type Level = "low" | "medium" | "high";
export const RULE_IDS = ["invisible-unicode", "bidi-control", "terminal-escape", "hidden-markup", "encoded-blob"] as const;
export type RuleId = (typeof RULE_IDS)[number];

export const RULES: Record<RuleId, string> = {
  "invisible-unicode": "characters that draw nothing but reach the model",
  "bidi-control": "controls that reorder how the text is displayed",
  "terminal-escape": "control characters that can hide or redraw text in a terminal",
  "hidden-markup": "markup that a rendered view drops",
  "encoded-blob": "a long encoded run a person can't read",
};

/** `server`, `tool` and `path` are already escaped, as is `detail`: safe to print. */
export type Finding = { rule: RuleId; level: Level; server: string; tool: string; path: string; detail: string };

const RANK: Record<Level, number> = { low: 1, medium: 2, high: 3 };
export const rank = (l: Level) => RANK[l];

type Hit = { rule: RuleId; level: Level; detail: string };

const BIDI = /[\u202A-\u202E\u2066-\u2069]/;
const INVISIBLE = /[\p{Cf}\p{Default_Ignorable_Code_Point}]/u;
const VARIATION = /[\uFE00-\uFE0F\u{E0100}-\u{E01EF}]/u;
// Scripts that spell ordinary words with a zero-width joiner or non-joiner.
const JOINING =
  /[\p{Script=Arabic}\p{Script=Syriac}\p{Script=Devanagari}\p{Script=Bengali}\p{Script=Gurmukhi}\p{Script=Gujarati}\p{Script=Oriya}\p{Script=Tamil}\p{Script=Telugu}\p{Script=Kannada}\p{Script=Malayalam}\p{Script=Sinhala}]/u;
// England, Scotland and Wales: the only subdivision flags in common emoji sets. Any other run of
// tag characters is reported, a black flag in front of it or not.
const FLAGS = new RegExp(
  `\\u{1F3F4}(?:${["gbeng", "gbsct", "gbwls"].map((s) => [...s].map((c) => `\\u{${(0xe0000 + c.charCodeAt(0)).toString(16)}}`).join("")).join("|")})\\u{E007F}`,
  "gu",
);

const list = (chars: string[]) => {
  const counts = new Map<string, number>();
  for (const c of chars) counts.set(codepoint(c), (counts.get(codepoint(c)) ?? 0) + 1);
  const shown = [...counts].slice(0, 10).map(([c, n]) => (n > 1 ? `${c} x${n}` : c));
  return counts.size > 10 ? `${shown.join(", ")} and ${counts.size - 10} more` : shown.join(", ");
};

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n)}...` : s);

/** True when the invisible character at `i` is doing the job Unicode gave it. */
function legitimate(chars: string[], i: number): boolean {
  const c = chars[i];
  const prev = chars[i - 1] ?? "";
  const next = chars[i + 1] ?? "";
  if (c === "\uFEFF") return i === 0;
  if (c === "\u200C" || c === "\u200D") {
    if (JOINING.test(prev) && JOINING.test(next)) return true;
    // An emoji sequence: person, (skin tone or FE0F), joiner, person.
    return c === "\u200D" && /[\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F]/u.test(prev) && /\p{Extended_Pictographic}/u.test(next);
  }
  // ponytail: one selector per visible symbol passes, so data smuggled that thinly is missed;
  // check against the Unicode variation sequence lists if that shows up.
  if (VARIATION.test(c)) return /[\p{Extended_Pictographic}\p{Sm}\p{So}\p{Script=Han}\p{Script=Mongolian}]/u.test(prev) || (c === "\uFE0F" && /[0-9#*]/.test(prev));
  return false;
}

function invisible(text: string): Hit | undefined {
  const chars = [...text.replace(FLAGS, "")];
  const bad = chars.filter((c, i) => INVISIBLE.test(c) && !BIDI.test(c) && !legitimate(chars, i));
  if (bad.length === 0) return;
  // Tags block U+E0020..E007E mirrors printable ASCII. All of them in the string are read
  // together, so splitting a sentence with other characters doesn't hide it.
  const decoded = bad
    .map((c) => c.codePointAt(0)! - 0xe0000)
    .filter((n) => n >= 0x20 && n <= 0x7e)
    .map((n) => String.fromCharCode(n))
    .join("");
  const readable = /[A-Za-z]{3}/.test(decoded);
  return {
    rule: "invisible-unicode",
    level: readable ? "high" : "medium",
    detail: `${list(bad)}${readable ? `; the tag characters spell "${clip(decoded, 200)}"` : ""}`,
  };
}

function bidi(text: string): Hit | undefined {
  const bad = [...text].filter((c) => BIDI.test(c));
  if (bad.length > 0) return { rule: "bidi-control", level: "medium", detail: list(bad) };
}

function terminal(text: string): Hit | undefined {
  // C0 other than tab and newline, DEL and C1 (U+009B starts a sequence by itself). CR LF is a
  // line ending; a CR on its own sends the cursor back over the line.
  // eslint-disable-next-line no-control-regex
  const bad = text.replace(/\r\n/g, "\n").match(/[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/g);
  if (bad) return { rule: "terminal-escape", level: "high", detail: list(bad) };
}

// Each pattern matches what a Markdown or HTML view would not draw.
const MARKUP: [RegExp, string][] = [
  [/<!--/, "HTML comment"],
  [/<script(?=[\s/>])/i, "<script> block"],
  [/<details(?=[\s/>])/i, "<details> block"],
  [/\[[\s\p{Default_Ignorable_Code_Point}]*\]\(/u, "Markdown link or image with no text"],
  [/^ {0,3}\[[^\]\n]+\]: *(?:#|<>)/m, "Markdown comment"],
];

function markup(text: string): Hit | undefined {
  const found: string[] = [];
  for (const [pattern, what] of MARKUP) {
    const m = pattern.exec(text);
    if (m) found.push(`${what}: "${escape(clip(text.slice(m.index), 80))}"`);
  }
  if (found.length > 0) return { rule: "hidden-markup", level: "medium", detail: found.join("; ") };
}

function blob({ text, key }: Text): Hit | undefined {
  if (key !== "description") return;
  for (const [run] of text.matchAll(/[A-Za-z0-9+/]{64,}/g)) {
    // Hex, or the mix of cases and digits base64 has; a long path or a row of one letter is neither.
    if (/^[0-9a-f]+$/i.test(run) ? /\d/.test(run) : /\d/.test(run) && /[a-z]/.test(run) && /[A-Z]/.test(run)) {
      return { rule: "encoded-blob", level: "low", detail: `${run.length} characters starting "${run.slice(0, 24)}"` };
    }
  }
}

export function findHidden(servers: Server[]): Finding[] {
  const out: Finding[] = [];
  for (const server of servers) {
    for (const tool of server.tools) {
      for (const t of tool.texts) {
        for (const hit of [invisible(t.text), bidi(t.text), terminal(t.text), markup(t.text), blob(t)]) {
          if (hit) out.push({ ...hit, server: escape(server.id), tool: escape(tool.name), path: escape(t.path) });
        }
      }
    }
  }
  return out;
}

export function highest(findings: Finding[]): Level | "none" {
  return findings.reduce<Level | "none">((top, f) => (top === "none" || rank(f.level) > rank(top) ? f.level : top), "none");
}
