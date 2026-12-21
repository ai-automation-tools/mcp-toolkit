// The demo page runs the CLI's engine. Its sample must be the demo fixtures, and must show the
// five planted problems.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";

// In the built page app.js imports the compiled core from ./engine/; here a resolve hook points
// those imports at src/*.ts, so it is the same engine either way.
registerHooks({
  resolve(specifier, context, next) {
    const m = /^\.\/engine\/(\w+)\.js$/.exec(specifier);
    if (m && context.parentURL?.endsWith("/site/app.js")) {
      return { url: new URL(`../src/${m[1]}.ts`, import.meta.url).href, shortCircuit: true };
    }
    return next(specifier, context);
  },
});
const { analyse, SAMPLE } = (await import(String(new URL("../site/app.js", import.meta.url)))) as {
  analyse: (text: string) => { level: string; banner: string; report: string; error: string };
  SAMPLE: unknown;
};

const fixture = (name: string) => JSON.parse(readFileSync(new URL(`fixtures/demo/${name}`, import.meta.url), "utf8"));

test("the sample is the demo fixtures", () => {
  assert.deepEqual(SAMPLE, {
    ".mcp.json": fixture(".mcp.json"),
    "settings.local.json": fixture("settings.local.json"),
    "tools/files.json": fixture("tools/files.json"),
  });
});

test("the sample shows all five problems, with the reason in plain words", () => {
  const out = analyse(JSON.stringify(SAMPLE));
  assert.equal(out.error, "");
  assert.equal(out.level, "high");
  assert.match(out.report, /5 findings, highest high/);
  assert.match(out.report, /orphan-allow: allow rule mcp__calendar__\*/);
  assert.match(out.report, /dead-rule: allow rule mcp__\* /);
  assert.match(out.report, /dead-rule: allow rule mcp__files__read_file\(path:\/tmp\/\*\)/);
  assert.match(out.report, /including write tools: delete_file/);
});

test("bad pasted input comes back as one line, not a throw", () => {
  assert.match(analyse("{").error, /not valid JSON/);
  assert.match(analyse("[]").error, /expected an object/);
  assert.match(analyse("{}").error, /at least one/);
});

test("the page makes no network call and takes pasted text only as text", () => {
  const html = readFileSync(new URL("../site/index.html", import.meta.url), "utf8");
  assert.match(html, /connect-src 'none'/);
  assert.doesNotMatch(readFileSync(new URL("../site/app.js", import.meta.url), "utf8"), /innerHTML|fetch\(|XMLHttpRequest/);
});
