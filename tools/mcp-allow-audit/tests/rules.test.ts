import { test } from "node:test";
import assert from "node:assert/strict";
import { buildSetup, parseJsonc, InputError } from "../src/load.ts";
import { auditRules } from "../src/rules.ts";

const MCP = JSON.stringify({ mcpServers: { notes: {}, files: {} } });
const audit = (rules: object, tools: Record<string, unknown> = {}, config = MCP) =>
  auditRules(
    buildSetup(
      [{ label: "settings.json", text: JSON.stringify({ permissions: rules }) }, { label: ".mcp.json", text: config }],
      Object.entries(tools).map(([id, v]) => ({ id, label: `${id}.json`, text: JSON.stringify(v) })),
    ),
  );
const ids = (f: { rule: string; level: string }[]) => f.map((x) => `${x.rule} ${x.level}`);

test("dead-rule fires on parentheses, a bare *, and a glob in the server segment", () => {
  const f = audit({ allow: ["mcp__files__read_file(path:/tmp/*)", "*", "mcp__*", "mcp__no*__x"], deny: ["mcp__files__x(y)"] });
  assert.deepEqual(ids(f), Array(5).fill("dead-rule medium"));
});

test("dead-rule stays quiet on a plain rule, a tool glob after a literal prefix and non-MCP rules", () => {
  assert.deepEqual(audit({ allow: ["mcp__files__read_*", "mcp__files__read_file", "Bash(npm test)"], deny: ["mcp__*"] }), []);
});

test("orphan-allow: a whole-server approval for a missing server is high, a single tool medium", () => {
  const f = audit({ allow: ["mcp__calendar__*", "mcp__calendar", "mcp__mailer__send_email"] });
  assert.deepEqual(ids(f), ["orphan-allow high", "orphan-allow high", "orphan-allow medium"]);
  assert.match(f[0].reason, /inherits/);
});

test("orphan-allow stays quiet for a configured server, a deny rule, and when there is no config at all", () => {
  assert.deepEqual(audit({ allow: ["mcp__notes__add_note"], deny: ["mcp__calendar__*"] }), []);
  const bare = buildSetup([{ label: "s.json", text: '{"permissions":{"allow":["mcp__calendar__*"]}}' }]);
  assert.deepEqual(auditRules(bare), []);
});

test("a server name is matched the way Claude Code writes it into a rule", () => {
  const cfg = JSON.stringify({ mcpServers: { "my server.v2": {} } });
  assert.deepEqual(audit({ allow: ["mcp__my_server_v2__get"] }, {}, cfg), []);
});

test("broad-allow: low alone, high when the saved tool list has a write tool, and it names the tools", () => {
  assert.deepEqual(ids(audit({ allow: ["mcp__notes__*", "mcp__notes"] })), ["broad-allow low", "broad-allow low"]);
  const f = audit(
    { allow: ["mcp__files__*"] },
    { files: [{ name: "read_file", annotations: { readOnlyHint: true } }, { name: "delete_file" }, { name: "copy_file", annotations: { destructiveHint: true } }] },
  );
  assert.deepEqual(ids(f), ["broad-allow high"]);
  assert.match(f[0].reason, /covers read_file, delete_file, copy_file, including write tools: delete_file, copy_file/);
});

test("broad-allow stays low when every covered tool is read-only or neutral, and for a single-tool rule", () => {
  const tools = { files: [{ name: "read_file" }, { name: "delete_file", annotations: { readOnlyHint: true } }] };
  assert.deepEqual(ids(audit({ allow: ["mcp__files__*"] }, tools)), ["broad-allow low"]);
  assert.deepEqual(audit({ allow: ["mcp__files__delete_file"] }, tools), []);
});

test("the config shapes: .mcp.json, and ~/.claude.json per-project servers", () => {
  const claude = JSON.stringify({ projects: { "/work/a": { mcpServers: { notes: {} } } } });
  assert.deepEqual(audit({ allow: ["mcp__notes__add"] }, {}, claude), []);
});

test("JSONC comments and trailing commas load; a comment marker inside a string is kept", () => {
  assert.deepEqual(parseJsonc('{ /* c */ "a": "x // y", // d\n "b": [1,], }', "f"), { a: "x // y", b: [1] });
});

test("bad input is an InputError, not a crash", () => {
  assert.throws(() => buildSetup([{ label: "a.json", text: "{" }]), InputError);
  assert.throws(() => buildSetup([{ label: "a.json", text: "[]" }]), /not a JSON object/);
  assert.throws(() => buildSetup([{ label: "a.json", text: "" }]), /is empty/);
  assert.throws(() => buildSetup([]), /at least one/);
  assert.throws(() => buildSetup([{ label: "a.json", text: "{}" }], [{ id: "x", label: "x.json", text: '{"error":{}}' }]), /JSON-RPC error/);
});

test("a hostile __proto__ key reads nothing from the prototype", () => {
  const text = '{"permissions":{"allow":["mcp__notes__a"]},"__proto__":{"permissions":{"allow":["mcp__x"]}}}';
  assert.equal(buildSetup([{ label: "a.json", text }]).rules.length, 1);
});
