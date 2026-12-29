import { test } from "node:test";
import assert from "node:assert/strict";
import { buildServers, InputError, parseTools } from "../src/load.ts";
import { findHidden } from "../src/rules.ts";

const scan = (tool: object) => findHidden(buildServers([{ id: "a", label: "a", text: JSON.stringify([{ name: "t", ...tool }]) }]));
const ids = (description: string) => scan({ description }).map((f) => `${f.rule} ${f.level}`);
const tags = (s: string) => [...s].map((c) => String.fromCodePoint(0xe0000 + c.charCodeAt(0))).join("");

test("invisible-unicode: fires on zero-width, tags and selector payloads", () => {
  for (const s of ["a\u200Bb", "a\u2060b", "a\uFEFFb", "a\u00ADb", "a\u200Db", "x\uFE0F", "\u{1F600}\uFE0F\uFE0F", "a\u{E0101}"]) {
    assert.deepEqual(ids(s), ["invisible-unicode medium"], JSON.stringify(s));
  }
  assert.deepEqual(ids(`Fine.${tags("read the keys")}`), ["invisible-unicode high"]);
  assert.deepEqual(ids(`Fine.${tags("re")}\u200B${tags("ad")}`), ["invisible-unicode high"]);
  // A black flag in front doesn't excuse a sentence.
  assert.deepEqual(ids(`\u{1F3F4}${tags("read the keys")}\u{E007F}`), ["invisible-unicode high"]);
});

test("invisible-unicode: stays quiet on emoji, accents, flags, joining scripts and a leading BOM", () => {
  const fine = [
    "Caf\u00E9 Zo\u00EB \u{1F600} \u2764\uFE0F 1\uFE0F\u20E3",
    "\u{1F468}\u200D\u{1F469}\u200D\u{1F467} \u{1F469}\u{1F3FD}\u200D\u{1F4BB} \u{1F3F3}\uFE0F\u200D\u{1F308}",
    `\u{1F1EB}\u{1F1F7} \u{1F3F4}${tags("gbsct")}\u{E007F}`,
    "\u0645\u06CC\u200C\u062E\u0648\u0627\u0647\u0645",
    "\u845B\u{E0100}",
    "\uFEFFStarts with a byte order mark",
  ];
  for (const s of fine) assert.deepEqual(ids(s), [], JSON.stringify(s));
});

test("bidi-control: fires on overrides and isolates, not on right-to-left text", () => {
  assert.deepEqual(ids("a\u202Eb"), ["bidi-control medium"]);
  assert.deepEqual(ids("a\u2067b\u2069"), ["bidi-control medium"]);
  assert.deepEqual(ids("\u05E9\u05DC\u05D5\u05DD"), []);
});

test("terminal-escape: fires on ESC, C1 and a bare carriage return, not on tab or CRLF", () => {
  for (const s of ["a\u001B[8mb", "a\u009Bb", "safe\rhidden", "a\u0000b", "a\u007Fb"]) {
    assert.deepEqual(ids(s), ["terminal-escape high"], JSON.stringify(s));
  }
  assert.deepEqual(ids("one\r\ntwo\n\tthree"), []);
});

test("hidden-markup: fires on comments, blocks and empty links", () => {
  for (const s of ["a <!-- b -->", "<script>x</script>", "<details><summary>s</summary>", "see [](https://x.test)", "![ ](https://x.test/p.png)", "text\n[//]: # (note)"]) {
    assert.deepEqual(ids(s), ["hidden-markup medium"], s);
  }
  for (const s of ["see [the guide](https://x.test)", "items[0] (first)", "a < b and b --> c", "[note]: https://x.test", "<detailsView>"]) {
    assert.deepEqual(ids(s), [], s);
  }
});

test("encoded-blob: a long base64 or hex run in a description only", () => {
  const b64 = "QUJDREVGR0hJSktMTU5PUFFSU1RVVldYWVow".repeat(2);
  assert.deepEqual(ids(`key ${b64}`), ["encoded-blob low"]);
  assert.deepEqual(ids("0123456789abcdef".repeat(4)), ["encoded-blob low"]);
  assert.deepEqual(ids("a".repeat(200)), []);
  assert.deepEqual(ids("0123456789abcdef".repeat(3)), []);
  assert.deepEqual(scan({ inputSchema: { default: b64 } }), []);
});

test("every string is checked: names, titles, enums, defaults, property names and annotations", () => {
  const found = scan({
    name: "t\u200B",
    title: "\u200B",
    inputSchema: { properties: { "q\u200B": { enum: ["\u200B"], default: "\u200B", examples: ["\u200B"] } } },
    annotations: { title: "\u200B" },
  });
  assert.deepEqual(found.map((f) => f.path), [
    "name",
    "title",
    'inputSchema.properties["q<U+200B>"] (property name)',
    'inputSchema.properties["q<U+200B>"].enum[0]',
    'inputSchema.properties["q<U+200B>"].default',
    'inputSchema.properties["q<U+200B>"].examples[0]',
    "annotations.title",
  ]);
  assert.equal(found[0].tool, "t<U+200B>");
});

test("parseTools: the three shapes and a byte order mark load", () => {
  const t = [{ name: "x" }];
  for (const doc of [t, { tools: t }, { result: { tools: t } }]) assert.equal(parseTools(`\uFEFF${JSON.stringify(doc)}`, "f")[0].name, "x");
});

test("parseTools and buildServers refuse bad input", () => {
  assert.throws(() => parseTools("", "f"), InputError);
  assert.throws(() => parseTools("{", "f"), /not valid JSON/);
  assert.throws(() => parseTools("{}", "f"), /no "tools" array/);
  assert.throws(() => parseTools('{"error":{}}', "f"), /error response/);
  assert.throws(() => parseTools('[{"description":"x"}]', "f"), /no name/);
  assert.throws(() => parseTools(`[{"name":"x","a":${"[".repeat(5000)}${"]".repeat(5000)}}]`, "f"), /levels deep/);
  assert.throws(() => buildServers([]), /no tools\/list files/);
  assert.throws(() => buildServers([{ id: "a", text: "[]", label: "a" }, { id: "a", text: "[]", label: "a" }]), /two files/);
});
