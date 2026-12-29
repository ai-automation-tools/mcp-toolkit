// A remote server's `headersHelper`: a shell command Claude Code runs when it connects.

import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { friskText } from "../src/frisk.ts";
import { run } from "../src/main.ts";
import { splitShell } from "../src/rules.ts";

const fixtures = fileURLToPath(new URL("./fixtures/", import.meta.url));
const base = { cwd: join(fixtures, "headers-helper"), home: join(fixtures, "no-such-home"), platform: "linux" as const, env: {} };

/** Rule ids (without the prefix) for one remote server with this helper. */
function rulesFor(headersHelper: unknown, extra: object = {}): string[] {
  const r = friskText(JSON.stringify({ mcpServers: { x: { type: "http", url: "https://mcp.example.test/mcp", headersHelper, ...extra } } }));
  assert.equal(r.status, "ok");
  return r.findings.map((f) => f.ruleId.replace("mcp-frisk/", ""));
}

test("a repo's .mcp.json: helpers get the shell, inline-code, secret and project-server rules", () => {
  const doc = JSON.parse(run({ ...base, argv: ["--json"] }).stdout);
  assert.deepEqual(
    doc.findings.map((f: { identityId: string; ruleId: string; evidence: string }) => [f.identityId.split("#")[1], f.ruleId, f.evidence.split(":")[1]]),
    [
      ["shell-helper", "mcp-frisk/project-server", "6"],
      ["shell-helper", "mcp-frisk/shell-wrapper", "6"],
      ["script-helper", "mcp-frisk/project-server", "11"],
      ["inline-helper", "mcp-frisk/project-server", "16"],
      ["inline-helper", "mcp-frisk/inline-code", "16"],
      ["inline-helper", "mcp-frisk/plaintext-secret", "16"],
    ],
  );
  const inline = doc.identities.find((i: { displayName: string }) => i.displayName === "inline-helper");
  assert.equal(inline.credentials[0].id, "mcp:.mcp.json#inline-helper#headersHelper");
  assert.deepEqual(inline.tools[0].capabilities, ["read-secrets", "network-egress", "execute-shell"]);

  const text = run({ ...base, argv: ["--fail-on", "high"] });
  assert.equal(text.code, 1);
  assert.match(text.stdout, /shell-helper +"bash -c" .*\(in headersHelper\)/);
  assert.match(text.stdout, /script-helper +.*headersHelper: Claude Code runs "get-mcp-auth-hea…" in a shell/);
  assert.match(text.stdout, /inline-helper +.*Claude Code runs "node" in a shell/, "a leading KEY=value is not the program");
  assert.match(text.stdout, /GitHub token in headersHelper: ghp_…hH8i/);
  assert.match(text.stdout, /no findings: static-headers \(remote\)/);
});

test("plain helper commands get no finding outside a repo config", () => {
  for (const h of ["/opt/bin/headers.sh", "C:\\tools\\headers.cmd --json", "bash scripts/headers.sh", "", "  "]) assert.deepEqual(rulesFor(h), [], h);
});

test("a shell or inline code is found wherever it sits in the command line", () => {
  for (const h of ["bash -c x", "\"/bin/bash\" -c x", "b\"as\"h -c x", "FOO=1 bash -c x", "exec bash -c x", "/usr/bin/env -i sh -c x", "bash \\\n -c x", "pwsh bash -lc x"]) {
    assert.deepEqual(rulesFor(h), ["shell-wrapper"], h);
  }
  assert.deepEqual(rulesFor("true && node -e x"), ["inline-code", "shell-operator"]);
  assert.deepEqual(rulesFor("cmd /c npx -y pkg; bash -c x"), ["shell-wrapper", "shell-wrapper", "shell-operator"]);
});

test("the shell's own syntax counts, except a variable in single quotes", () => {
  assert.deepEqual(rulesFor("echo '{\"Authorization\": \"Bearer '\"$(get-token)\"'\"}'"), ["command-substitution"]);
  assert.deepEqual(rulesFor("get-headers --user $USER"), ["shell-variable"]);
  assert.deepEqual(rulesFor("get-headers --user '$USER'"), []);
  assert.deepEqual(rulesFor("echo \"it's $USER, it's\""), ["shell-variable"], "an apostrophe inside double quotes isn't a quote");
});

test("a decoy command can't hide a helper, and a bad helper can't hide a command", () => {
  assert.deepEqual(rulesFor("bash -c x", { command: "npx", args: ["-y", "pkg"] }), ["shell-wrapper"]);
  assert.deepEqual(rulesFor(5, { command: "bash", args: ["-c", "x"] }), ["shell-wrapper"]);
  const bad = friskText('{"mcpServers": {"x": {"url": "https://mcp.example.test/mcp", "headersHelper": ["bash", "-c", "x"]}}}');
  assert.equal(bad.status, "ok");
  assert.deepEqual(bad.problems.map((p) => p.reason), ["`headersHelper` is an array, not a string"]);
});

test("a hostile helper of repeated shell names is read in linear time", () => {
  const start = performance.now();
  assert.deepEqual(rulesFor("pwsh ".repeat(200_000)), []);
  assert.ok(performance.now() - start < 5000);
});

test("splitShell: quotes, escapes, operators and unclosed quotes", () => {
  assert.deepEqual(splitShell("a 'b c' \"d \\\" e\" ''|f;g&&h").commands, [["a", "b c", "d \" e", ""], ["f"], ["g"], ["h"]]);
  assert.deepEqual(splitShell("C:\\x\\cmd.exe /c 'y").commands, [["C:\\x\\cmd.exe", "/c", "y"]]);
  assert.deepEqual(splitShell("").commands, []);
});
