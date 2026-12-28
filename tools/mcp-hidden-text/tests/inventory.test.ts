import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Ajv2020 } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { run } from "../src/cli.ts";
import { SCHEMA_ID } from "../src/inventory.ts";

const fixture = (name: string) => fileURLToPath(new URL(`fixtures/${name}`, import.meta.url));
const schema = JSON.parse(readFileSync(new URL("../schemas/agent-inventory.schema.json", import.meta.url), "utf8"));
const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats.default(ajv);
const validate = ajv.compile(schema);
type Inventory = {
  generatedAt: string;
  identities: { id: string }[];
  findings: { ruleId: string; severity: string; identityId: string; evidence: string }[];
};
const NOW = new Date("2026-12-12T09:00:00Z");

test("the vendored schema is the published v0.1", () => {
  assert.equal(schema.$id, SCHEMA_ID);
  assert.equal(schema.properties.schemaVersion.const, "0.1");
});

test("inventory: each server is an identity, each finding valid against v0.1 with nothing raw", () => {
  const r = run([fixture("demo"), "--format", "inventory"], process.cwd(), NOW);
  assert.equal(r.code, 1, r.stderr);
  assert.doesNotMatch(r.stdout, /\u202E|\u200D|\u{E0041}/u);
  const doc = JSON.parse(r.stdout) as Inventory;
  assert.ok(validate(doc), JSON.stringify(validate.errors, null, 2));
  assert.equal(doc.generatedAt, "2026-12-12T09:00:00.000Z");
  assert.deepEqual(doc.identities.map((i) => i.id), ["mcp:clean-demo", "mcp:docs-demo", "mcp:notes-demo"]);
  assert.deepEqual(doc.findings.map((f) => `${f.ruleId} ${f.severity}`), [
    "mcp-hidden-text/bidi-control medium",
    "mcp-hidden-text/hidden-markup medium",
    "mcp-hidden-text/invisible-unicode high",
  ]);
  assert.equal(doc.findings[2].identityId, "mcp:notes-demo");
  assert.match(doc.findings[2].evidence, /publish_page/);
  // The validator bites: a field the schema doesn't allow fails it.
  assert.equal(validate({ ...doc, risk: "high" }), false);
});

test("inventory: a clean set is a valid document with no findings", () => {
  const r = run([fixture("clean"), "--format", "inventory"], process.cwd(), NOW);
  assert.equal(r.code, 0);
  const doc = JSON.parse(r.stdout) as Inventory;
  assert.ok(validate(doc));
  assert.deepEqual(doc.findings, []);
});
