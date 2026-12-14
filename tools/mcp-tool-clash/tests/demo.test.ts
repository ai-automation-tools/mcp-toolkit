// The demo page runs the CLI's engine. Its sample must be the same three servers as the fixtures,
// and must show the three planted clashes.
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

const fixture = (name: string) => JSON.parse(readFileSync(new URL(`fixtures/demo/${name}.json`, import.meta.url), "utf8"));

test("the sample is the demo fixtures", () => {
  assert.deepEqual(SAMPLE, { notes: fixture("notes"), mailer: fixture("mailer"), files: fixture("files") });
});

test("the sample shows all three clashes, with the reason in plain words", () => {
  const out = analyse(JSON.stringify(SAMPLE));
  assert.equal(out.error, "");
  assert.equal(out.level, "high");
  assert.match(out.report, /duplicate-name: search is exported by notes, files/);
  assert.match(out.report, /lookalike-name: read_file \(files\) and read_fi1e \(files\)/);
  assert.match(out.report, /cross-server-reference: the description of add_note/);
});

test("bad pasted input comes back as one line, not a throw", () => {
  assert.match(analyse("{").error, /not valid JSON/);
  assert.match(analyse("[]").error, /expected an object/);
  assert.match(analyse('{"a":{"tools":[]}}').error, /two or more/);
});

test("the page makes no network call and takes pasted text only as text", () => {
  const html = readFileSync(new URL("../site/index.html", import.meta.url), "utf8");
  assert.match(html, /connect-src 'none'/);
  assert.doesNotMatch(readFileSync(new URL("../site/app.js", import.meta.url), "utf8"), /innerHTML|fetch\(|XMLHttpRequest/);
});
