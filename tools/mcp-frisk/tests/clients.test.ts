// Slice 5: Windsurf, Gemini CLI, GitHub Copilot and Continue, in a fixture repo and in fixture
// homes on Linux and Windows paths.

import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { join, relative, sep } from "node:path";
import { candidatePaths } from "../src/discover.ts";
import { run } from "../src/main.ts";
import { scanFiles } from "../src/scan.ts";
import { extractServers } from "../src/servers.ts";
import { parseJsonc } from "../src/jsonc.ts";

const fixtures = fileURLToPath(new URL("./fixtures/", import.meta.url));
const repo = join(fixtures, "clients");
const noHome = join(fixtures, "no-such-home");
const rel = (base: string, p: string) => relative(base, p).split(sep).join("/");

test("the clients repo: Gemini CLI, Windsurf and Continue files are read as repo configs", () => {
  const reports = scanFiles(candidatePaths({ cwd: repo, home: noHome, platform: "linux", env: {} }));
  assert.deepEqual(
    reports.map((r) => [rel(repo, r.path), r.client, r.scope, r.status, r.servers.map((s) => s.server.name)]),
    [
      [".gemini/settings.json", "Gemini CLI", "repo", "ok", ["gemini-build", "gemini-docs"]],
      [".devin/mcp_config.json", "Windsurf", "repo", "ok", ["devin-helper"]],
      // A Continue JSON file with no `mcpServers` is one server named after the file.
      [".continue/mcpServers/browser.json", "Continue", "repo", "ok", ["browser"]],
      [".continue/mcpServers/notes.yaml", "Continue", "repo", "ok", ["notes"]],
      [".continue/mcpServers/team/mcp.json", "Continue", "repo", "ok", ["team-db"]],
    ],
  );
  const findings = reports.flatMap((r) => r.findings.map((f) => `${rel(repo, r.path)}:${f.line} ${f.ruleId} ${f.server}`));
  assert.deepEqual(findings, [
    ".gemini/settings.json:7 mcp-frisk/project-server gemini-build",
    ".gemini/settings.json:8 mcp-frisk/shell-wrapper gemini-build",
    ".devin/mcp_config.json:4 mcp-frisk/project-server devin-helper",
    ".devin/mcp_config.json:5 mcp-frisk/inline-code devin-helper",
    ".continue/mcpServers/browser.json:2 mcp-frisk/project-server browser",
    ".continue/mcpServers/notes.yaml:6 mcp-frisk/project-server notes",
    ".continue/mcpServers/notes.yaml:8 mcp-frisk/shell-wrapper notes",
    ".continue/mcpServers/team/mcp.json:4 mcp-frisk/project-server team-db",
    ".continue/mcpServers/team/mcp.json:5 mcp-frisk/shell-wrapper team-db",
  ]);
  const docs = reports[0].servers.find((s) => s.server.name === "gemini-docs");
  assert.equal(docs?.server.transport, "remote", "Gemini's httpUrl is a remote server");
});

test("the CLI reports the clients repo, and --fail-on high fails on it", () => {
  const r = run({ cwd: repo, home: noHome, platform: "linux", env: {}, argv: ["--fail-on", "high"] });
  assert.equal(r.code, 1);
  assert.match(r.stdout, /checked 22 locations, found 5 configs with 6 servers\./);
  assert.match(r.stdout, /\.gemini\/settings\.json \(Gemini CLI, repo\)/);
  assert.match(r.stdout, /\.continue\/mcpServers\/notes\.yaml:8 +high +mcp-frisk\/shell-wrapper +notes/);
  assert.match(r.stdout, /\.continue\/mcpServers\/team\/mcp\.json:5 +high +mcp-frisk\/shell-wrapper +team-db/);
});

for (const platform of ["linux", "win32"] as const) {
  const home = join(fixtures, "client-homes", platform);
  const tag = platform === "linux" ? "lin" : "win";

  test(`${platform}: the client home yields Windsurf, Gemini CLI, GitHub Copilot and Continue user configs`, () => {
    const reports = scanFiles(candidatePaths({ cwd: join(fixtures, "edge"), home, platform, env: {} }));
    assert.deepEqual(
      reports.map((r) => [r.client, r.scope, r.status, r.servers.map((s) => s.server.name)]),
      [
        ["Windsurf", "user", "ok", [`${tag}-cascade`]],
        ["Windsurf", "user", "ok", [`${tag}-windsurf`, `${tag}-windsurf-shell`]],
        ["Gemini CLI", "user", "ok", [`${tag}-gemini`]],
        ["GitHub Copilot", "user", "ok", [`${tag}-copilot`]],
        ["Continue", "user", "ok", [`${tag}-files`, `${tag}-shell`, `${tag}-docs`]],
        ["Continue", "user", "ok", ["notes"]],
      ],
    );
    const rules = reports.flatMap((r) => r.findings.map((f) => `${f.server} ${f.ruleId}`));
    assert.deepEqual(rules, [
      `${tag}-windsurf-shell mcp-frisk/shell-wrapper`,
      `${tag}-shell mcp-frisk/shell-wrapper`,
      `${tag}-shell mcp-frisk/plaintext-secret`,
      "notes mcp-frisk/inline-code",
    ]);
    const config = reports.find((r) => r.path.endsWith("config.yaml"));
    assert.equal(config?.servers[0].allowShape, "npx -y <pkg>", "a merged `command` is read");
    assert.deepEqual(config?.problems.map((p) => p.line), [30], "the `uses` entry is reported, not skipped");
    // A user's own files are not repo configs: no project-server finding.
    assert.ok(!rules.some((r) => r.endsWith("project-server")));
  });
}

test("a malformed YAML file is unparseable with its line, and .yaml and .yml are read as YAML by name", () => {
  const file = join(fixtures, "edge", "malformed.yaml");
  const r = run({ cwd: repo, home: noHome, platform: "linux", env: {}, argv: [file] });
  assert.equal(r.code, 0);
  assert.match(r.stdout, /malformed\.yaml: unparseable at line 8, expected ',' or '\]'/);
  const fs = { size: () => 1, read: () => "mcpServers:\n  - {name: a, command: npx}\n", list: () => ["b.yml", "a.yaml", "c.txt"] };
  const folder = scanFiles([{ path: "servers", client: "Continue", scope: "repo", folder: true }], fs);
  assert.deepEqual(folder.map((f) => [f.path, f.servers.map((s) => s.server.name)]), [[join("servers", "a.yaml"), ["a"]], [join("servers", "b.yml"), ["a"]]]);
});

test("a single-server file: only with a name, and only when the file has no server block", () => {
  const parse = (t: string) => {
    const p = parseJsonc(t);
    assert.ok(p.ok);
    return p.root;
  };
  const one = parse('{ "command": "bash", "args": ["-c", "x"] }');
  assert.deepEqual(extractServers(one).servers, [], "without a name, the top level is not a server");
  assert.deepEqual(extractServers(one, "srv").servers.map((s) => s.name), ["srv"]);
  const block = parse('{ "mcpServers": { "a": { "command": "npx" } }, "command": "bash" }');
  assert.deepEqual(extractServers(block, "srv").servers.map((s) => s.name), ["a"]);
  const junk = parse('{ "name": "not a server" }');
  assert.deepEqual(extractServers(junk, "srv").problems.map((p) => [p.name, p.reason]), [["srv", "no `command` or `url`"]]);
});
