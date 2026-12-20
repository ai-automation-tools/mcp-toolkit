import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { run } from "../src/cli.ts";

const fixture = (name: string) => fileURLToPath(new URL(`fixtures/${name}`, import.meta.url));
const cwd = fileURLToPath(new URL("./", import.meta.url));
const demo = [fixture("demo/.mcp.json"), fixture("demo/settings.local.json")];

test("the demo setup exits 1 and says why in plain words", () => {
  const r = run([...demo, "--tools", fixture("demo/tools")], cwd);
  assert.equal(r.code, 1);
  assert.equal(r.stderr, "");
  assert.match(r.stdout, /2 files, 7 permission rules, 2 servers/);
  assert.match(r.stdout, /orphan-allow: allow rule mcp__calendar__\* in settings.local.json approves calendar/);
  assert.match(r.stdout, /dead-rule: allow rule mcp__\* in settings.local.json does nothing/);
  assert.match(r.stdout, /dead-rule: allow rule mcp__files__read_file\(path:\/tmp\/\*\)/);
  assert.match(r.stdout, /broad-allow: allow rule mcp__files__\* in settings.local.json covers read_file, delete_file, including write tools: delete_file/);
  assert.match(r.stdout, /broad-allow: allow rule mcp__notes__\* .* every tool it has now or adds later/);
  assert.match(r.stdout, /5 findings, highest high/);
});

test("without --tools a whole-server approval names no write tool", () => {
  const r = run(demo, cwd);
  assert.equal(r.code, 1); // the orphan approval is still high
  assert.doesNotMatch(r.stdout, /including write tools/);
});

test("a clean setup exits 0", () => {
  const clean = [fixture("clean/.mcp.json"), fixture("clean/settings.json")];
  const r = run([...clean, "--tools", fixture("clean/tools")], cwd);
  assert.equal(r.code, 0);
  assert.match(r.stdout, /No problems found/);
});

test("--fail-on gates on level", () => {
  const dir = fixture("low");
  const args = [`${dir}/.mcp.json`, `${dir}/settings.json`];
  assert.equal(run(args, cwd).code, 0);
  assert.equal(run([...args, "--fail-on", "low"], cwd).code, 1);
});

test("a settings file alone works, and says approvals for missing servers were not checked", () => {
  const r = run([fixture("demo/settings.local.json")], cwd);
  assert.match(r.stdout, /No MCP config in the set/);
  assert.doesNotMatch(r.stdout, /orphan-allow/);
});

test("bad input exits 2 with one line", () => {
  for (const args of [["nope.json"], [fixture("demo")], [...demo, "--tools", fixture("nope")], [...demo, "--format", "xml"], [...demo, "--fail-on", "info"], ["--bogus"]]) {
    const r = run(args, cwd);
    assert.equal(r.code, 2, args.join(" "));
    assert.match(r.stderr, /^mcp-allow-audit: /);
    assert.equal(r.stdout, "");
  }
});

test("--help and --version exit 0", () => {
  assert.match(run(["--help"], cwd).stdout, /Usage:/);
  assert.match(run(["--version"], cwd).stdout, /^mcp-allow-audit \d/);
});
