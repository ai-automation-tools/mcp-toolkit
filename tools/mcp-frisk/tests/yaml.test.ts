// The YAML reader, and what the extractor does with Continue's `mcpServers` list.

import { test } from "node:test";
import assert from "node:assert/strict";
import { friskText } from "../src/frisk.ts";
import { getEntry, MAX_DEPTH } from "../src/jsonc.ts";
import type { JsonNode } from "../src/jsonc.ts";
import { parseYaml } from "../src/yaml.ts";

function root(text: string): JsonNode | undefined {
  const r = parseYaml(text);
  assert.ok(r.ok, r.ok ? "" : `line ${r.line}: ${r.reason}`);
  return r.root;
}

/** The value as JSON.parse would give it. */
function plain(node: JsonNode | undefined): unknown {
  if (node === undefined || node.type === "null") return null;
  if (node.type === "array") return node.items.map(plain);
  if (node.type === "object") return Object.fromEntries(node.entries.map((e) => [e.key, plain(e.value)]));
  return node.value;
}

test("reads block and flow collections and every scalar style", () => {
  const cases: [string, unknown][] = [
    ["a:\n- 1\n- b: 2\n  c: x\nd:\n  - - y\n    - z\n", { a: [1, { b: 2, c: "x" }], d: [["y", "z"]] }],
    ['a: [1, "b", c d, {e: f, g}, h: i]\nb: {"y":1, z: }', { a: [1, "b", "c d", { e: "f", g: null }, { h: "i" }], b: { y: 1, z: null } }],
    ["a: [\n  x, # note\n  'y',\n]\n", { a: ["x", "y"] }],
    ["a: null\nb: ~\nc:\nd: true\ne: -2.5e3\nf: 0x1F\ng: yes\nh: 1.0.0", { a: null, b: null, c: null, d: true, e: -2500, f: 31, g: "yes", h: "1.0.0" }],
    ["a: b\n  c\n\n  d # note\ne: http://x.example/y#z", { a: "b c\nd", e: "http://x.example/y#z" }],
    ["a: 'it''s\n  on'\nb: \"\\x41\\u00e9\\n\\\"\\\n   c\"", { a: "it's on", b: 'Aé\n"c' }],
    ["a: |\n  x\n   y\n\n  z\n\nb: >-\n  p\n  q\n\n  r\n    s\n  t\n", { a: "x\n y\n\nz\n", b: "p q\nr\n  s\nt" }],
    ["- |2\n    x\n- |+\n  y\n\n- |-\n  z\n", ["  x\n", "y\n\n", "z"]],
    ["'q k': 1\nkey with spaces: ${{ secrets.K }}", { "q k": 1, "key with spaces": "${{ secrets.K }}" }],
    ["---\na: 1\n...\n", { a: 1 }],
  ];
  for (const [text, want] of cases) assert.deepEqual(plain(root(text)), want, text);
});

test("anchors, aliases and << merges: the mapping's own keys win, then the first source", () => {
  const text = "%YAML 1.1\n---\nd: &d\n  p: 1\n  q: 2\nm:\n  - <<: *d\n    q: 3\n  - *d\n  - <<: [*d, {p: 9, z: 1}]\n";
  assert.deepEqual(plain(getEntry(root(text), "m")?.value), [{ p: 1, q: 3 }, { p: 1, q: 2 }, { p: 1, q: 2, z: 1 }]);
});

test("records the line of every key and value, CRLF included", () => {
  const node = root("# head\r\na: 1\r\nb:\r\n\r\n  - x\r\n  - |\r\n    y\r\nc:\r\n  d: e\r\n");
  assert.equal(getEntry(node, "a")?.keyLine, 2);
  const b = getEntry(node, "b");
  assert.equal(b?.keyLine, 3);
  assert.deepEqual(b?.value.type === "array" && b.value.items.map((n) => n.line), [5, 6]);
  assert.equal(getEntry(getEntry(node, "c")?.value, "d")?.value.line, 9);
});

test("an empty document has no root, a byte-order mark is skipped, and __proto__ is just a key", () => {
  for (const text of ["", " \n# nothing\n", "---\n"]) assert.deepEqual(parseYaml(text), { ok: true, root: undefined }, text);
  assert.equal(root("\uFEFFa: 1")?.type, "object");
  assert.equal(getEntry(root("__proto__: {polluted: true}"), "__proto__")?.value.type, "object");
  assert.equal(({} as Record<string, unknown>).polluted, undefined);
});

test("reports what it can't read with a line and a reason, never the content", () => {
  const cases: [string, number, RegExp][] = [
    ["a: 1\nb: [secret-ish, 2", 2, /unterminated flow sequence/],
    ["a: 1\nb: {c: 2", 2, /unterminated flow mapping/],
    ["a: 1\nb: 'secret-ish\n\n", 2, /unterminated string/],
    ["a:\n  - b\n c: d", 3, /bad indentation/],
    ["a: secret-ish: c", 1, /same line as its key/],
    ["a: 'x' y", 1, /unexpected content/],
    ["a:\n\t- b", 2, /a tab in the indentation/],
    ["a: 1\nsecret-ish\n", 2, /expected 'key: value'/],
    ["a: 1\n---\nb: 2", 2, /more than one YAML document/],
    ["a: 1\nb: !!str 2", 2, /tags are not supported/],
    ["? a\n: b", 1, /explicit keys/],
    ["&x a: 1", 1, /anchor on a mapping key/],
    ["a: *secret-ish", 1, /isn't defined/],
    ["a: &x [*x]", 1, /isn't defined/],
    ["<<: 1", 1, /takes a mapping/],
    ['a: "\\q"', 1, /bad escape/],
    ['a: "\\UFFFFFFFF"', 1, /bad escape/],
    ["%YAML 1.1\na: 1", 2, /expected '---'/],
    // Continue's parser reads on past a bare CR, so `command: npx` would be part of the comment.
    ["command: bash\n# x\rcommand: npx", 2, /carriage return/],
  ];
  for (const [text, line, reason] of cases) {
    const r = parseYaml(text);
    assert.equal(r.ok, false, text);
    if (r.ok) continue;
    assert.match(r.reason, reason, text);
    assert.equal(r.line, line, text);
    assert.ok(!r.reason.includes("secret-ish"), "reason must not echo input");
  }
});

test("caps nesting and alias expansion instead of overflowing or hanging", () => {
  for (const text of ["[".repeat(100_000), "- ".repeat(100_000), "{a: ".repeat(MAX_DEPTH + 2)]) {
    const r = parseYaml(text);
    assert.ok(!r.ok && /nesting deeper/.test(r.reason));
  }
  let laughs = "a0: &a0 [x, x, x, x, x, x, x, x, x, x]\n";
  for (let i = 1; i < 12; i++) laughs += `a${i}: &a${i} [${Array(10).fill(`*a${i - 1}`).join(", ")}]\n`;
  const r = parseYaml(laughs);
  assert.ok(!r.ok && /aliases expand/.test(r.reason));
});

test("Continue's mcpServers list: names, lines, problems and hub references", () => {
  const r = friskText(
    "mcpServers:\n  - name: one\n    command: bash\n    args: [-c, x]\n  -\n  - command: node\n  - uses: example/hub\n  - name: bad\n    args: x\n  - just text\n",
    { yaml: true, project: true },
  );
  assert.ok(r.status === "ok");
  assert.deepEqual(r.servers.map((s) => [s.server.name, s.server.line]), [["one", 2], ["(mcpServers[2])", 6]]);
  assert.deepEqual(r.findings.map((f) => `${f.line} ${f.ruleId}`), ["3 mcp-frisk/project-server", "4 mcp-frisk/shell-wrapper", "6 mcp-frisk/project-server"]);
  assert.deepEqual(r.problems.map((p) => [p.name, p.line, p.reason]), [
    ["(mcpServers[3])", 7, "`uses` points to a server defined elsewhere, which mcp-frisk doesn't read"],
    ["bad", 8, "no `command` or `url`"],
    ["(mcpServers[5])", 10, "the entry is a string, not an object"],
  ]);
});

test("a list is only read in YAML, and an empty mcpServers there is no problem", () => {
  const json = friskText('{"mcpServers": [{"name": "a", "command": "npx"}]}');
  assert.ok(json.status === "ok" && json.servers.length === 0);
  assert.match(json.problems[0].reason, /an array, not an object/);
  const none = friskText("name: x\nmcpServers:\n", { yaml: true });
  assert.ok(none.status === "ok" && none.problems.length === 0 && none.servers.length === 0);
});
