import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { run } from "../src/cli.ts";

const fixture = (name: string) => fileURLToPath(new URL(`fixtures/${name}`, import.meta.url));
const cwd = fileURLToPath(new URL("./", import.meta.url));

test("a folder with the planted clashes exits 1 and says why in plain words", () => {
  const r = run([fixture("demo")], cwd);
  assert.equal(r.code, 1);
  assert.equal(r.stderr, "");
  assert.match(r.stdout, /3 servers \(files, mailer, notes\), 9 tools/);
  assert.match(r.stdout, /duplicate-name: search is exported by files, notes/);
  assert.match(r.stdout, /lookalike-name: read_file \(files\) and read_fi1e \(files\)/);
  assert.match(r.stdout, /cross-server-reference: the description of add_note \(notes\) names server mailer, send_email \(mailer\)/);
  assert.match(r.stdout, /3 findings, highest high/);
});

test("files work as well as a folder, and a clean set exits 0", () => {
  const r = run([fixture("clean/notes.json"), fixture("clean/files.json")], cwd);
  assert.equal(r.code, 0);
  assert.match(r.stdout, /No clashes found/);
});

test("--fail-on medium trips on a medium finding that the default lets through", () => {
  assert.equal(run([fixture("medium")], cwd).code, 0);
  assert.equal(run([fixture("medium"), "--fail-on", "medium"], cwd).code, 1);
});

test("bad input exits 2 with one line", () => {
  for (const args of [["nope"], [fixture("demo/notes.json")], [fixture("demo"), "--format", "xml"], [fixture("demo"), "--fail-on", "low"], ["--bogus"]]) {
    const r = run(args, cwd);
    assert.equal(r.code, 2, args.join(" "));
    assert.match(r.stderr, /^mcp-tool-clash: /);
    assert.equal(r.stdout, "");
  }
});

test("--help and --version exit 0", () => {
  assert.match(run(["--help"], cwd).stdout, /Usage:/);
  assert.match(run(["--version"], cwd).stdout, /^mcp-tool-clash \d/);
});
