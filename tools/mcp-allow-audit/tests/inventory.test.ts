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
  findings: { id: string; ruleId: string; severity: string; identityId: string; evidence: string }[];
};
const NOW = new Date("2026-12-19T09:00:00Z");
const demo = [fixture("demo/.mcp.json"), fixture("demo/settings.local.json"), "--tools", fixture("demo/tools")];

test("the vendored schema is the published v0.1", () => {
  assert.equal(schema.$id, SCHEMA_ID);
  assert.equal(schema.properties.schemaVersion.const, "0.1");
});

test("inventory: each server named in a rule is an identity, each problem a finding, valid against v0.1", () => {
  const r = run([...demo, "--format", "inventory"], process.cwd(), NOW);
  assert.equal(r.code, 1, r.stderr);
  const doc = JSON.parse(r.stdout) as Inventory;
  assert.ok(validate(doc), JSON.stringify(validate.errors, null, 2));
  assert.equal(doc.generatedAt, "2026-12-19T09:00:00.000Z");
  assert.deepEqual(doc.identities.map((i) => i.id), ["mcp:notes", "mcp:files", "mcp:calendar", "mcp:*"]);
  assert.deepEqual(doc.findings.map((f) => `${f.ruleId} ${f.severity} ${f.identityId}`), [
    "mcp-allow-audit/broad-allow low mcp:notes",
    "mcp-allow-audit/broad-allow high mcp:files",
    "mcp-allow-audit/orphan-allow high mcp:calendar",
    "mcp-allow-audit/dead-rule medium mcp:*",
    "mcp-allow-audit/dead-rule medium mcp:files",
  ]);
  assert.equal(new Set(doc.findings.map((f) => f.id)).size, doc.findings.length);
  // The validator bites: a field the schema doesn't allow fails it.
  assert.equal(validate({ ...doc, risk: "high" }), false);
});

test("inventory: a clean setup is a valid document with no findings", () => {
  const r = run([fixture("clean/.mcp.json"), fixture("clean/settings.json"), "--format", "inventory"], process.cwd(), NOW);
  assert.equal(r.code, 0);
  const doc = JSON.parse(r.stdout) as Inventory;
  assert.ok(validate(doc));
  assert.deepEqual(doc.findings, []);
});
