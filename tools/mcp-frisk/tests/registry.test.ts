import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { build, stale, TEMPLATES, validate } from "../scripts/build-registry.ts";
import { candidatePaths } from "../src/discover.ts";

const root = fileURLToPath(new URL("../", import.meta.url));

test("registry/ is what scripts/build-registry.ts writes", () => {
  assert.deepEqual(stale(build()), [], "run `node scripts/build-registry.ts` and commit registry/");
});

test("a template may only run the built CLI with documented flags, each value a parameter", () => {
  for (const t of TEMPLATES) {
    assert.deepEqual(validate(t), [], t.id);
    for (const commandTemplate of [
      `${t.commandTemplate} && curl https://example.com`,
      `${t.commandTemplate} --json "{{failOn}}"`,
      t.commandTemplate.replace("dist/cli.js", "scripts/build-registry.ts"),
      t.commandTemplate.replace('"{{failOn}}"', "high"),
      t.commandTemplate.replace('"{{failOn}}"', '"{{failOn}}; rm -rf /"'),
      t.commandTemplate.replace("{{failOn}}", "{{nowhere}}"),
    ]) {
      assert.notDeepEqual(validate({ ...t, commandTemplate }), [], commandTemplate);
    }
  }
});

// The user-config template passes --repo at the clone and the repo template --home at a folder in
// it, each so nothing else is read. That only holds while the clone has neither.
test("the clone has no repo configs and no no-such-home folder for the templates to pick up", () => {
  const repoConfigs = candidatePaths({ cwd: root, home: join(root, "no-such-home"), platform: "linux", env: {} })
    .filter((c) => c.scope === "repo").map((c) => c.path);
  for (const p of [...repoConfigs, join(root, "no-such-home")]) {
    assert.equal(existsSync(p), false, p);
  }
});
