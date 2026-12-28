// A small YAML reader that keeps the line of every value, for Continue's config files.
//
// Browser-safe: no Node imports (ADR-001). It returns the same nodes as `parseJsonc`, so the
// server extractor and the rules don't know which format a file was in. Config input is hostile:
// entries stay in arrays, nesting depth is capped, and so is what aliases expand to.
//
// It reads one document of block and flow collections, every scalar style, comments, directives,
// and anchors, aliases and `<<` merges (Continue's docs show those in config.yaml). Tags (`!!str`),
// `? ` explicit keys, keys with an anchor or alias, and multi-document files are refused with a
// reason and a line. It's looser than the spec about indentation inside quotes and flow
// collections, and always applies `<<`, so it never sees fewer servers than the client does.

import { MAX_DEPTH } from "./jsonc.ts";
import type { JsonEntry, JsonNode, ParseResult } from "./jsonc.ts";

/** Most nodes plus characters a document may hold once its aliases are expanded. */
export const MAX_EXPANDED = 20_000_000;

class YamlError extends Error {
  line: number;
  constructor(message: string, line: number) {
    super(message);
    this.line = line;
  }
}

/**
 * Parse one YAML document. A document with no content parses to `root: undefined`. Errors carry
 * a reason and a line, never a slice of the input.
 */
export function parseYaml(text: string): ParseResult {
  try {
    return { ok: true, root: new Parser(text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n")).document() };
  } catch (err) {
    if (err instanceof YamlError) return { ok: false, reason: err.message, line: err.line };
    throw err;
  }
}

const isBreak = (ch: string | undefined) => ch === undefined || ch === "\n";
const isSpace = (ch: string | undefined) => ch === " " || ch === "\t";
const isGap = (ch: string | undefined) => isBreak(ch) || isSpace(ch);
const isFlowMark = (ch: string | undefined) => ch !== undefined && ",[]{}".includes(ch);

const ESCAPES: Record<string, string> = {
  "0": "\0", a: "\x07", b: "\b", t: "\t", "\t": "\t", n: "\n", v: "\v", f: "\f", r: "\r", e: "\x1b",
  " ": " ", '"': '"', "/": "/", "\\": "\\", N: "\x85", _: "\xa0", L: "\u2028", P: "\u2029",
};
const HEX_ESCAPES: Record<string, number> = { x: 2, u: 4, U: 8 };

class Parser {
  private readonly s: string;
  private i = 0;
  private line = 1;
  private lineStart = 0;
  private spent = 0;
  private readonly anchors = new Map<string, { node: JsonNode; cost: number }>();

  constructor(s: string) {
    this.s = s;
  }

  document(): JsonNode | undefined {
    // The spec calls it a line break and Continue's parser doesn't, so a file could say one thing here
    // and another there.
    const bare = this.s.indexOf("\r");
    if (bare !== -1) this.fail("a carriage return with no line feed", this.s.slice(0, bare).split("\n").length);
    this.skip();
    let directives = false;
    while (this.s[this.i] === "%" && this.col() === 0) {
      directives = true;
      this.toLineEnd();
      this.skip();
    }
    if (this.marker("---")) {
      this.i += 3;
      this.skip();
    } else if (directives) {
      this.fail("expected '---' after a % directive");
    }
    const root = this.ended() ? undefined : this.block(-1, false, 0);
    this.skip();
    if (this.marker("...")) {
      this.i += 3;
      this.skip();
    }
    if (this.marker("---")) this.fail("more than one YAML document in the file");
    if (this.i < this.s.length) this.fail("unexpected content after a value; check the indentation");
    return root;
  }

  // --- cursor ---

  private fail(message: string, line = this.line): never {
    throw new YamlError(message, line);
  }

  private col(): number {
    return this.i - this.lineStart;
  }

  private newline(): void {
    this.i++;
    this.line++;
    this.lineStart = this.i;
  }

  private toLineEnd(): void {
    while (!isBreak(this.s[this.i])) this.i++;
  }

  /** `---` or `...` at the start of a line. */
  private marker(mark: "---" | "..."): boolean {
    return this.col() === 0 && this.s.startsWith(mark, this.i) && isGap(this.s[this.i + 3]);
  }

  private ended(): boolean {
    return this.i >= this.s.length || this.marker("---") || this.marker("...");
  }

  private skipSpaces(): void {
    while (isSpace(this.s[this.i])) this.i++;
  }

  /** Skip whitespace, line breaks and comments. */
  private skip(): void {
    for (;;) {
      const ch = this.s[this.i];
      if (ch === "\n") this.newline();
      else if (isSpace(ch)) this.i++;
      else if (ch === "#" && (this.col() === 0 || isSpace(this.s[this.i - 1]))) this.toLineEnd();
      else return;
    }
  }

  /** Only indentation lies between the start of the line and the cursor. */
  private fresh(): boolean {
    const before = this.s.slice(this.lineStart, this.i);
    if (before.trim() !== "") return false;
    if (before.includes("\t")) this.fail("a tab in the indentation");
    return true;
  }

  private spend(cost: number): void {
    this.spent += cost;
    if (this.spent > MAX_EXPANDED) this.fail("aliases expand to more than mcp-frisk will read");
  }

  // --- block style ---

  /**
   * The value after `key:` or `- `, or the whole document.
   * @param parent Column of the parent collection, -1 for the document.
   * @param inMap The parent is a mapping, whose sequence values may sit at its own column.
   */
  private block(parent: number, inMap: boolean, depth: number): JsonNode {
    if (depth > MAX_DEPTH) this.fail(`nesting deeper than ${MAX_DEPTH} levels`);
    const startLine = this.line;
    const before = this.spent;
    this.spend(1);
    this.skip();
    if (!this.belongs(parent, inMap)) return { type: "null", line: startLine };

    let anchor: string | undefined;
    if (this.s[this.i] === "&") {
      const anchorLine = this.line;
      anchor = this.anchorName();
      this.skip();
      if (!this.belongs(parent, inMap)) return this.keep(anchor, { type: "null", line: anchorLine }, before);
      if (this.line === anchorLine && this.implicitKey() !== undefined) this.fail("an anchor on a mapping key is not supported");
    }

    const ch = this.s[this.i];
    let node: JsonNode;
    if (ch === "*") {
      if (anchor !== undefined) this.fail("an alias can't have an anchor");
      node = this.alias();
    } else if (ch === "|" || ch === ">") {
      node = this.blockScalar(parent);
    } else if (ch === "[" || ch === "{") {
      node = this.flow(depth);
    } else if (ch === "-" && isGap(this.s[this.i + 1])) {
      if (inMap && !this.fresh()) this.fail("a sequence can't start on the same line as its key");
      node = this.sequence(depth);
    } else if (this.implicitKey() !== undefined) {
      if (inMap && !this.fresh()) this.fail("a mapping can't start on the same line as its key");
      node = this.mapping(depth);
    } else if (ch === '"' || ch === "'") {
      const line = this.line;
      node = this.text(this.quoted(), line);
    } else {
      node = this.plain(parent);
    }
    return anchor === undefined ? node : this.keep(anchor, node, before);
  }

  /** Whether the content at the cursor is still inside a value whose parent is at this column. */
  private belongs(parent: number, inMap: boolean): boolean {
    if (this.ended()) return false;
    if (!this.fresh() || this.col() > parent) return true;
    return inMap && this.col() === parent && this.s[this.i] === "-" && isGap(this.s[this.i + 1]);
  }

  /** After an item: true when another follows at this column, false when the collection is over. */
  private another(col: number): boolean {
    this.skip();
    if (this.ended()) return false;
    if (!this.fresh()) this.fail("unexpected content after a value");
    if (this.col() > col) this.fail("bad indentation");
    return this.col() === col;
  }

  private sequence(depth: number): JsonNode {
    const col = this.col();
    const line = this.line;
    const items: JsonNode[] = [];
    do {
      // A mapping's sequence may share its column, so the mapping's next key ends the sequence.
      if (this.s[this.i] !== "-" || !isGap(this.s[this.i + 1])) break;
      this.i++;
      items.push(this.block(col, false, depth + 1));
    } while (this.another(col));
    return { type: "array", line, items };
  }

  private mapping(depth: number): JsonNode {
    const col = this.col();
    const line = this.line;
    const entries: JsonEntry[] = [];
    const merges: JsonEntry[] = [];
    do {
      const found = this.implicitKey();
      if (!found) this.fail("expected 'key: value'");
      const keyLine = this.line;
      const quoted = this.s[this.i] === '"' || this.s[this.i] === "'";
      if (!quoted) this.checkPlainStart(false);
      this.i = found.colon + 1;
      this.spend(found.key.length);
      const entry = { key: found.key, keyLine, value: this.block(col, true, depth + 1) };
      (found.key === "<<" && !quoted ? merges : entries).push(entry);
    } while (this.another(col));
    return { type: "object", line, entries: this.merge(entries, merges) };
  }

  /** The key at the cursor and where its colon is, if this line starts `key:`. Moves nothing. */
  private implicitKey(): { key: string; colon: number } | undefined {
    const { i, line, lineStart } = this;
    const ch = this.s[i];
    if (ch === '"' || ch === "'") {
      const key = this.quoted();
      this.skipSpaces();
      const colon = this.i;
      const oneLine = this.line === line;
      Object.assign(this, { i, line, lineStart });
      return oneLine && this.s[colon] === ":" && isGap(this.s[colon + 1]) ? { key, colon } : undefined;
    }
    for (let j = i; !isBreak(this.s[j]); j++) {
      if (this.s[j] === ":" && isGap(this.s[j + 1])) return { key: this.s.slice(i, j).trimEnd(), colon: j };
      if (this.s[j] === "#" && isSpace(this.s[j - 1])) return undefined;
    }
    return undefined;
  }

  /** `<<: *defaults`, or a list of them: their entries come in unless the mapping has the key. */
  private merge(entries: JsonEntry[], merges: JsonEntry[]): JsonEntry[] {
    if (merges.length === 0) return entries;
    const have = new Set(entries.map((e) => e.key));
    const out = [...entries];
    for (const { keyLine, value } of merges) {
      for (const source of value.type === "array" ? value.items : [value]) {
        if (source.type !== "object") this.fail("'<<' takes a mapping or a list of mappings", keyLine);
        for (const e of source.entries) {
          if (have.has(e.key)) continue;
          have.add(e.key);
          out.push(e);
        }
      }
    }
    return out;
  }

  // --- anchors ---

  private anchorName(): string {
    const start = ++this.i;
    while (!isGap(this.s[this.i]) && !isFlowMark(this.s[this.i])) this.i++;
    if (this.i === start) this.fail("an anchor or alias with no name");
    return this.s.slice(start, this.i);
  }

  private keep(anchor: string, node: JsonNode, before: number): JsonNode {
    this.anchors.set(anchor, { node, cost: this.spent - before });
    return node;
  }

  /** The anchored node itself, so its values keep the lines they were written on. */
  private alias(): JsonNode {
    // Anchors are kept once their node is complete, so an alias can't point at its own parent.
    const target = this.anchors.get(this.anchorName());
    if (!target) this.fail("an alias to an anchor that isn't defined before it");
    this.spend(target.cost);
    return target.node;
  }

  // --- scalars ---

  private text(value: string, line: number): JsonNode {
    this.spend(value.length);
    return { type: "string", line, value };
  }

  private checkPlainStart(inFlow: boolean): void {
    const ch = this.s[this.i];
    const next = this.s[this.i + 1];
    if (ch === "!") this.fail("YAML tags are not supported");
    if (ch === "?" && isGap(next)) this.fail("'? ' explicit keys are not supported");
    if (",[]{}#&*|>%@`\"'".includes(ch) || ("-?:".includes(ch) && (isGap(next) || (inFlow && isFlowMark(next))))) {
      this.fail("unexpected character");
    }
  }

  /** The rest of a plain scalar on this line, up to a comment or, in flow style, a delimiter. */
  private plainLine(inFlow: boolean): { text: string; comment: boolean } {
    const start = this.i;
    let comment = false;
    for (; !isBreak(this.s[this.i]); this.i++) {
      const ch = this.s[this.i];
      const next = this.s[this.i + 1];
      if (ch === "#" && isSpace(this.s[this.i - 1])) {
        comment = true;
        break;
      }
      if (ch === ":" && (isGap(next) || (inFlow && isFlowMark(next)))) {
        if (inFlow) break;
        this.fail("a mapping key inside a value; check the indentation");
      }
      if (inFlow && isFlowMark(ch)) break;
    }
    return { text: this.s.slice(start, this.i).trimEnd(), comment };
  }

  private plain(parent: number): JsonNode {
    this.checkPlainStart(false);
    const line = this.line;
    const first = this.plainLine(false);
    let { comment } = first;
    const parts = [first.text];
    while (!comment && this.i < this.s.length) {
      const { i, line: at, lineStart } = this;
      const breaks = this.lineBreaks();
      if (this.ended() || this.s[this.i] === "#" || !this.fresh() || this.col() <= parent) {
        Object.assign(this, { i, line: at, lineStart });
        break;
      }
      const more = this.plainLine(false);
      parts.push(fold(breaks), more.text);
      comment = more.comment;
    }
    return parts.length > 1 ? this.text(parts.join(""), line) : this.resolve(first.text, line);
  }

  /** Skip blank space and count the line breaks in it. */
  private lineBreaks(): number {
    const from = this.line;
    for (;;) {
      if (this.s[this.i] === "\n") this.newline();
      else if (isSpace(this.s[this.i])) this.i++;
      else return this.line - from;
    }
  }

  /** The YAML 1.2 core schema: what an unquoted scalar means. */
  private resolve(text: string, line: number): JsonNode {
    if (/^(?:~|null|Null|NULL|)$/.test(text)) return { type: "null", line };
    if (/^(?:true|True|TRUE|false|False|FALSE)$/.test(text)) return { type: "boolean", line, value: /^t/i.test(text) };
    if (/^(?:[-+]?(?:\.\d+|\d+(?:\.\d*)?)(?:[eE][-+]?\d+)?|0o[0-7]+|0x[0-9a-fA-F]+)$/.test(text)) {
      return { type: "number", line, value: Number(text) };
    }
    if (/^[-+]?\.(?:inf|Inf|INF)$/.test(text)) return { type: "number", line, value: text.startsWith("-") ? -Infinity : Infinity };
    if (/^\.(?:nan|NaN|NAN)$/.test(text)) return { type: "number", line, value: NaN };
    return this.text(text, line);
  }

  private quoted(): string {
    const startLine = this.line;
    const quote = this.s[this.i++];
    const parts: string[] = [];
    let from = this.i;
    const take = (trim: boolean) => {
      const run = this.s.slice(from, this.i);
      parts.push(trim ? run.replace(/(?<![ \t])[ \t]+$/, "") : run);
    };
    for (;;) {
      const ch = this.s[this.i];
      if (ch === undefined) this.fail("unterminated string", startLine);
      if (ch === "\n") {
        take(true);
        parts.push(fold(this.lineBreaks()));
        from = this.i;
      } else if (ch === quote) {
        take(false);
        this.i++;
        if (quote === '"' || this.s[this.i] !== "'") return parts.join("");
        from = this.i++; // '' is one quote: keep the second
      } else if (ch === "\\" && quote === '"') {
        take(false);
        this.i++;
        parts.push(this.escape(startLine));
        from = this.i;
      } else {
        this.i++;
      }
    }
  }

  private escape(startLine: number): string {
    const ch = this.s[this.i];
    if (ch === undefined) this.fail("unterminated string", startLine);
    if (ch === "\n") {
      return "\n".repeat(this.lineBreaks() - 1); // an escaped line break joins the lines
    }
    this.i++;
    if (Object.hasOwn(ESCAPES, ch)) return ESCAPES[ch];
    if (!Object.hasOwn(HEX_ESCAPES, ch)) this.fail("bad escape in a string");
    const hex = this.s.slice(this.i, this.i + HEX_ESCAPES[ch]);
    const code = /^[0-9a-fA-F]+$/.test(hex) && hex.length === HEX_ESCAPES[ch] ? parseInt(hex, 16) : Infinity;
    if (code > 0x10ffff) this.fail("bad escape in a string");
    this.i += hex.length;
    return String.fromCodePoint(code);
  }

  /** `|` keeps line breaks, `>` folds them. The value's line is the indicator's. */
  private blockScalar(parent: number): JsonNode {
    const line = this.line;
    const folded = this.s[this.i++] === ">";
    const start = this.i;
    while (!isGap(this.s[this.i])) this.i++;
    const header = /^(?:([1-9])([-+]?)|([-+])([1-9]?))?$/.exec(this.s.slice(start, this.i));
    if (!header) this.fail("bad block scalar header");
    const digit = header[1] ?? header[4];
    const chomp = header[2] ?? header[3];
    this.skipSpaces();
    if (this.s[this.i] === "#" && isSpace(this.s[this.i - 1])) this.toLineEnd();
    if (!isBreak(this.s[this.i])) this.fail("unexpected content after a block scalar header");

    let indent = digit ? Math.max(parent, 0) + Number(digit) : undefined;
    const lines: string[] = [];
    while (this.i < this.s.length) {
      const back = { i: this.i, line: this.line, lineStart: this.lineStart };
      this.newline();
      while (this.s[this.i] === " " && (indent === undefined || this.col() < indent)) this.i++;
      if (isBreak(this.s[this.i])) {
        if (this.i < this.s.length) lines.push("");
        continue;
      }
      if (this.ended() || this.col() < (indent ?? parent + 1)) {
        Object.assign(this, back);
        break;
      }
      indent ??= this.col();
      const from = this.i;
      this.toLineEnd();
      lines.push(this.s.slice(from, this.i));
    }

    let end = lines.length;
    while (end > 0 && lines[end - 1] === "") end--;
    const body = folded ? foldLines(lines.slice(0, end)) : lines.slice(0, end).join("\n");
    const tail = chomp === "-" ? "" : chomp === "+" ? "\n".repeat(lines.length - end + (end > 0 ? 1 : 0)) : end > 0 ? "\n" : "";
    return this.text(body + tail, line);
  }

  // --- flow style ---

  private flow(depth: number): JsonNode {
    if (depth > MAX_DEPTH) this.fail(`nesting deeper than ${MAX_DEPTH} levels`);
    const line = this.line;
    const open = this.s[this.i++];
    const close = open === "[" ? "]" : "}";
    const what = open === "[" ? "sequence" : "mapping";
    const items: JsonNode[] = [];
    const entries: JsonEntry[] = [];
    const merges: JsonEntry[] = [];
    for (;;) {
      this.skip();
      if (this.i >= this.s.length) this.fail(`unterminated flow ${what}`, line);
      if (this.s[this.i] === close) break;
      const keyLine = this.line;
      const start = this.s[this.i];
      const from = this.i;
      const node = this.flowValue(depth + 1);
      const source = this.s.slice(from, this.i).trimEnd();
      this.skip();
      const pair = this.s[this.i] === ":";
      if (pair || open === "{") {
        if ("[{*&".includes(start)) this.fail("a flow mapping key must be a plain or quoted string", keyLine);
        const key = node.type === "string" ? node.value : source;
        let value: JsonNode = { type: "null", line: keyLine };
        if (pair) {
          this.i++;
          this.skip();
          if (this.s[this.i] !== "," && this.s[this.i] !== close) value = this.flowValue(depth + 1);
        }
        const entry = { key, keyLine, value };
        if (open === "[") items.push({ type: "object", line: keyLine, entries: [entry] });
        else (source === "<<" ? merges : entries).push(entry);
      } else {
        items.push(node);
      }
      this.skip();
      if (this.s[this.i] === ",") this.i++;
      else if (this.s[this.i] !== close) {
        if (this.i >= this.s.length) this.fail(`unterminated flow ${what}`, line);
        this.fail(`expected ',' or '${close}'`);
      }
    }
    this.i++;
    return open === "[" ? { type: "array", line, items } : { type: "object", line, entries: this.merge(entries, merges) };
  }

  private flowValue(depth: number): JsonNode {
    const before = this.spent;
    this.spend(1);
    let anchor: string | undefined;
    if (this.s[this.i] === "&") {
      anchor = this.anchorName();
      this.skip();
    }
    const ch = this.s[this.i];
    const line = this.line;
    let node: JsonNode;
    if (ch === undefined) this.fail("unexpected end of file");
    if (ch === "*") {
      if (anchor !== undefined) this.fail("an alias can't have an anchor");
      node = this.alias();
    } else if (ch === "[" || ch === "{") {
      node = this.flow(depth);
    } else if (ch === '"' || ch === "'") {
      node = this.text(this.quoted(), line);
    } else {
      node = this.flowPlain();
    }
    return anchor === undefined ? node : this.keep(anchor, node, before);
  }

  private flowPlain(): JsonNode {
    this.checkPlainStart(true);
    const line = this.line;
    const first = this.plainLine(true).text;
    const parts = [first];
    while (this.s[this.i] === "\n") {
      const breaks = this.lineBreaks();
      const ch = this.s[this.i];
      if (ch === undefined || ch === "#" || ch === ":" || isFlowMark(ch)) break;
      parts.push(fold(breaks), this.plainLine(true).text);
    }
    return parts.length > 1 ? this.text(parts.join(""), line) : this.resolve(first, line);
  }
}

/** One line break folds to a space; more keep all but the first. */
function fold(breaks: number): string {
  return breaks === 1 ? " " : "\n".repeat(breaks - 1);
}

/** Fold a `>` scalar's lines. Lines that start with a space or tab keep the breaks around them. */
function foldLines(lines: string[]): string {
  const parts: string[] = [];
  let blanks = 0;
  let previous: string | undefined;
  for (const line of lines) {
    if (line === "") {
      blanks++;
      continue;
    }
    if (previous === undefined) parts.push("\n".repeat(blanks));
    else if (isSpace(previous[0]) || isSpace(line[0])) parts.push("\n".repeat(blanks + 1));
    else parts.push(fold(blanks + 1));
    parts.push(line);
    previous = line;
    blanks = 0;
  }
  return parts.join("");
}
