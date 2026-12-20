// The demo page's script. It runs the CLI's own engine, copied unchanged from dist/ into
// _site/engine/ by `npm run build`: nothing here re-implements a rule.
//
// Pasted text is hostile. It only ever reaches the page as `value` or `textContent`, never as
// HTML, and the page makes no network call (its CSP sets connect-src 'none').

import { buildSetup, InputError } from "./engine/load.js";
import { formatText } from "./engine/report.js";
import { auditRules, highest } from "./engine/rules.js";

// Fictional setup, one box: each key is a file name, the value its contents. A key that starts
// with "tools/" is a saved tools/list for the server in its name. Planted: mcp__calendar__* (no
// such server), mcp__* (a glob Claude Code skips), a rule with parentheses (also skipped), and
// mcp__files__* over a server that has delete_file.
export const SAMPLE = {
  ".mcp.json": {
    mcpServers: {
      notes: { command: "node", args: ["notes-server.js"] },
      files: { command: "node", args: ["files-server.js"] },
    },
  },
  "settings.local.json": {
    permissions: {
      allow: [
        "mcp__notes__*",
        "mcp__files__*",
        "mcp__calendar__*",
        "mcp__*",
        "mcp__files__read_file(path:/tmp/*)",
        "Bash(npm test)",
      ],
      deny: ["mcp__mailer__send_email"],
    },
  },
  "tools/files.json": {
    tools: [
      { name: "read_file", description: "Read a text file from the shared folder.", annotations: { readOnlyHint: true } },
      { name: "delete_file", description: "Delete a file from the shared folder." },
    ],
  },
};

/** Check a pasted `{ "<file name>": <contents>, ... }` object. Returns the banner (empty when
 * nothing is at risk), the CLI's text report and the highest level; bad input comes back as a
 * one-line error. */
export function analyse(text) {
  try {
    let map;
    try {
      map = JSON.parse(text);
    } catch {
      throw new InputError("the box is not valid JSON");
    }
    if (typeof map !== "object" || map === null || Array.isArray(map)) {
      throw new InputError('expected an object like { "settings.local.json": { "permissions": ... }, ".mcp.json": { "mcpServers": ... } }');
    }
    const files = [];
    const toolFiles = [];
    for (const [name, value] of Object.entries(map)) {
      const text = JSON.stringify(value);
      if (name.startsWith("tools/")) toolFiles.push({ id: name.slice(6).replace(/\.json$/i, ""), label: name, text });
      else files.push({ label: name, text });
    }
    const setup = buildSetup(files, toolFiles);
    const findings = auditRules(setup);
    const top = highest(findings);
    const banner = findings.filter((f) => f.level === top).map((f) => f.reason).join("\n");
    return { level: top, banner, report: formatText(setup, findings), error: "" };
  } catch (e) {
    return { level: "none", banner: "", report: "", error: e instanceof Error ? e.message : String(e) };
  }
}

/** Wire the page: fill the box with the sample, render it, re-render on every edit. */
export function start(doc) {
  const $ = (id) => doc.getElementById(id);
  const [input, banner, report] = ["files", "banner", "report"].map($);
  input.value = JSON.stringify(SAMPLE, null, 2);
  const render = () => {
    const out = analyse(input.value);
    banner.textContent = out.banner ? `Problem at level ${out.level}\n${out.banner}` : "";
    banner.hidden = out.banner === "";
    banner.dataset.level = out.level;
    report.textContent = out.error ? `Can't audit: ${out.error}` : out.report;
  };
  input.addEventListener("input", render);
  render();
}

export const ready = globalThis.document ? start(globalThis.document) : undefined;
