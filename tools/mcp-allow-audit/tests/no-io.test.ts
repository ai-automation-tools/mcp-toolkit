// The CLI runs with every socket, DNS and process API trapped (tests/helpers/no-io.ts) and must
// still audit in every format without tripping one. This test spawns `node` itself to get a
// clean process; mcp-allow-audit's own code never does.

import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const helper = new URL("./helpers/no-io.ts", import.meta.url).href;
const cli = fileURLToPath(new URL("../src/cli.ts", import.meta.url));
const fixture = (name: string) => fileURLToPath(new URL(`fixtures/${name}`, import.meta.url));

function node(args: string[]) {
  return spawnSync(process.execPath, ["--import", helper, ...args], { cwd: tmpdir(), encoding: "utf8" });
}

test("the trap works: a socket, a fetch or a child process under it is reported", () => {
  const r = node([
    "--input-type=module",
    "-e",
    "import net from 'node:net'; import https from 'node:https'; import cp from 'node:child_process'; try { net.connect(80) } catch {} try { https.get('https://x.test') } catch {} try { cp.spawnSync('x') } catch {} try { await fetch('http://x.test') } catch {}",
  ]);
  assert.match(r.stderr, /NO-IO VIOLATION: net\.connect, https\.get, child_process\.spawnSync, fetch/);
});

test("the CLI audits in every format with sockets and processes blocked", () => {
  const demo = [fixture("demo/.mcp.json"), fixture("demo/settings.local.json"), "--tools", fixture("demo/tools")];
  const runs = [
    node([cli, ...demo]),
    node([cli, ...demo, "--format", "inventory"]),
    node([cli, fixture("clean/.mcp.json"), fixture("clean/settings.json")]),
    node([cli, fixture("missing.json")]),
  ];
  for (const r of runs) {
    assert.doesNotMatch(r.stderr, /NO-IO VIOLATION/);
    assert.equal(r.error, undefined);
  }
  assert.deepEqual(runs.map((r) => r.status), [1, 1, 0, 2]);
  assert.equal(JSON.parse(runs[1].stdout).schemaVersion, "0.1");
});
