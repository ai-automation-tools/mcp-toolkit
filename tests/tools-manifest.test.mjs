// tools.json lists every tool, and only real ones: the homepage draws its cards from it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
const { tools } = JSON.parse(read("tools.json"));
const FIELDS = ["id", "name", "kind", "summary", "docs", "demo", "source"];
const OPTIONAL = ["question", "icon", "color"];

test("entries are well formed", () => {
  assert.equal(new Set(tools.map((t) => t.id)).size, tools.length, "duplicate id in tools.json");
  for (const t of tools) {
    for (const f of FIELDS) assert.ok(typeof t[f] === "string" && t[f], `${t.id}: no ${f}`);
    for (const k of Object.keys(t)) assert.ok([...FIELDS, ...OPTIONAL].includes(k), `${t.id}: unknown field ${k}`);
    assert.equal(t.source, `tools/${t.id}/`);
    assert.equal(t.demo, `${t.id}/`);
  }
});

test("lists every folder under tools/", () => {
  const folders = readdirSync(new URL("tools/", root), { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(new URL(`tools/${d.name}/package.json`, root)))
    .map((d) => d.name);
  assert.deepEqual(tools.map((t) => t.id).sort(), folders.sort());
});

test("the README table and the demo index link every tool", () => {
  const readme = read("README.md"), demo = read("site/index.html");
  for (const t of tools) {
    assert.ok(readme.includes(`(tools/${t.id}/)`), `${t.id} has no README row`);
    assert.ok(demo.includes(`href="./${t.id}/"`), `${t.id} has no link in site/index.html`);
  }
});
