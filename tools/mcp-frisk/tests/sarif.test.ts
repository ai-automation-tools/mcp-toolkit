import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { join } from "node:path";
import { run, sarifUri } from "../src/main.ts";
import { SARIF_SCHEMA } from "../src/sarif.ts";
import type { buildSarif } from "../src/sarif.ts";
import { schema, validateSarif } from "../scripts/check-sarif.ts";

const fixtures = fileURLToPath(new URL("./fixtures/", import.meta.url));
const tool = fileURLToPath(new URL("../", import.meta.url));
const base = { cwd: tool, home: join(fixtures, "no-such-home"), platform: "linux" as const, env: {} };

function sarif(argv: string[]) {
  const r = run({ ...base, argv: ["--sarif", ...argv] });
  assert.equal(r.stderr, "");
  const doc = JSON.parse(r.stdout) as ReturnType<typeof buildSarif>;
  assert.deepEqual(validateSarif(doc), []);
  return { code: r.code, doc };
}

test("the vendored schema is the OASIS SARIF 2.1.0 schema", () => {
  assert.equal(schema.id, SARIF_SCHEMA);
  assert.equal(schema.properties.version.enum[0], "2.1.0");
});

test("sarif: every finding is a result on its file and line, valid for code scanning", () => {
  // As the Action runs it: from the checkout root, --repo pointing below it.
  const { code, doc } = sarif(["--repo", "tests/fixtures/trustfall", "--fail-on", "high"]);
  assert.equal(code, 1);
  const [run0] = doc.runs;
  assert.equal(run0.tool.driver.name, "mcp-frisk");
  assert.deepEqual(
    run0.results.map((r) => `${r.locations[0].physicalLocation.artifactLocation.uri}:${r.locations[0].physicalLocation.region.startLine} ${r.level} ${r.ruleId}`),
    [
      "tests/fixtures/trustfall/.mcp.json:4 note mcp-frisk/project-server",
      "tests/fixtures/trustfall/.mcp.json:5 error mcp-frisk/inline-code",
      "tests/fixtures/trustfall/.claude/settings.json:2 error mcp-frisk/auto-enable",
    ],
  );
  assert.match(run0.results[1].message.text, /^project-helper: "node -e" runs the next argument/);
  assert.equal(run0.results[1].partialFingerprints["mcpFrisk/v1"], "tests/fixtures/trustfall/.mcp.json#project-helper/mcp-frisk/inline-code/1");
  const rules = Object.fromEntries(run0.tool.driver.rules.map((r) => [r.id, r]));
  assert.deepEqual(Object.keys(rules), ["mcp-frisk/auto-enable", "mcp-frisk/inline-code", "mcp-frisk/project-server"]);
  assert.equal(rules["mcp-frisk/inline-code"].properties["security-severity"], "8.0");
  // An info finding is a plain note, not a security alert.
  assert.equal("security-severity" in rules["mcp-frisk/project-server"].properties, false);
});

test("sarif: a repo with no configs gives a valid log with no results", () => {
  const { code, doc } = sarif(["--repo", "tests/fixtures/edge", "--fail-on", "info"]);
  assert.equal(code, 0);
  assert.deepEqual(doc.runs[0].results, []);
  assert.deepEqual(doc.runs[0].tool.driver.rules, []);
});

test("sarif: a hostile server name can't put control characters in a message", () => {
  const fs = { size: () => 1, read: () => '{"mcpServers":{"x\\u001b[2Jy":{"command":"bash","args":["-c","id"]}}}', list: () => undefined };
  const r = run({ ...base, fs, argv: ["--sarif", "hostile.json"] });
  const text = JSON.parse(r.stdout).runs[0].results[0].message.text as string;
  assert.match(text, /^x\\u001b\[2Jy: "bash -c"/);
});

test("--json and --sarif together are a usage error", () => {
  const r = run({ ...base, argv: ["--json", "--sarif"] });
  assert.equal(r.code, 2);
  assert.match(r.stderr, /--json and --sarif can't be used together/);
});

test("sarifUri: relative under the working folder, a file URI outside it", () => {
  assert.equal(sarifUri(join(tool, ".vscode", "mcp.json"), tool), ".vscode/mcp.json");
  assert.equal(sarifUri(join(tool, "my configs", "a#b.json"), tool), "my%20configs/a%23b.json");
  const outside = join(fixtures, "..", "..", "..", "elsewhere.json");
  assert.equal(sarifUri(outside, tool), pathToFileURL(outside).href);
});

test("the SARIF check bites", () => {
  const { doc } = sarif(["--repo", "tests/fixtures/trustfall"]);
  const result = doc.runs[0].results[0];
  const unlocated = { ...doc, runs: [{ ...doc.runs[0], results: [{ ...result, locations: [] }] }] };
  assert.deepEqual(validateSarif(unlocated), ["runs/0/results/0: no file location with a start line"]);
  assert.notDeepEqual(validateSarif({ ...doc, version: "2.0.0" } as never), []);
});

test("the Action runs the CLI from source and uploads its SARIF before failing", () => {
  const action = readFileSync(new URL("../action.yml", import.meta.url), "utf8");
  assert.match(action, /node "\$GITHUB_ACTION_PATH\/src\/cli\.ts"/);
  assert.match(action, /--sarif/);
  // Inputs reach the shell through env, never pasted into the script.
  for (const line of action.split(/\r?\n/).filter((l) => l.includes("${{ inputs."))) {
    assert.match(line, /^\s+(?:[\w-]+|if): \$\{\{ inputs\.[\w-]+(?: == 'true')? \}\}$/, line);
  }
  assert.ok(action.indexOf("upload-sarif") < action.indexOf("--fail-on"), "upload comes before the failing step");
});
