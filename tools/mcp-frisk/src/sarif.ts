// The `--sarif` report: a SARIF 2.1.0 log for GitHub code scanning
// (`schemas/sarif-2.1.0.schema.json`, the OASIS schema). Every finding is one result, located
// on its file and line. Unreadable and unparseable files are left out, as they are not findings
// and never trip --fail-on; the text and JSON reports carry them.
// No Node imports: the caller turns paths into URIs.

import { clean } from "./format.ts";
import { SEVERITIES } from "./rules.ts";
import type { Severity } from "./rules.ts";
import type { FileReport } from "./scan.ts";

export const SARIF_SCHEMA = "https://docs.oasis-open.org/sarif/sarif/v2.1.0/errata01/os/schemas/sarif-schema-2.1.0.json";
const REPO = "https://github.com/ai-automation-tools/mcp-toolkit";
// Each rule's help link: the rule reference on the suite's docs site.
const RULES_DOC = "https://mcp-toolkit.ai-automation-tools.dev/docs/mcp-frisk-rules.html#rule-reference";

const LEVEL: Record<Severity, "error" | "warning" | "note"> = { critical: "error", high: "error", medium: "warning", low: "note", info: "note" };
// GitHub bands security-severity: 9.0 and up is critical, 7.0 high, 4.0 medium, above 0 low.
// An info finding gets none, so code scanning files it as a plain note, not a security alert.
const SECURITY_SEVERITY: Record<Severity, string | undefined> = { critical: "9.5", high: "8.0", medium: "5.0", low: "2.0", info: undefined };

export interface SarifOptions {
  version: string;
  /** A config's path as a SARIF URI: relative to the repo root for code scanning. */
  uri: (path: string) => string;
}

export function buildSarif(reports: FileReport[], opts: SarifOptions) {
  const rules = new Map<string, { title: string; severity: Severity }>();
  const results = [];
  for (const r of reports) {
    const uri = opts.uri(r.path);
    const seen = new Map<string, number>();
    for (const f of r.findings) {
      // A rule can report below its usual severity (`bash -c` around `npx`): keep the highest.
      const known = rules.get(f.ruleId);
      if (!known || SEVERITIES.indexOf(f.severity) < SEVERITIES.indexOf(known.severity)) rules.set(f.ruleId, { title: f.title, severity: f.severity });
      // Stable across runs while the file keeps the same servers: code scanning tracks the alert.
      const key = `${uri}#${f.scope === undefined ? "" : `${f.scope}/`}${f.server}/${f.ruleId}`;
      const n = (seen.get(key) ?? 0) + 1;
      seen.set(key, n);
      results.push({
        ruleId: f.ruleId,
        level: LEVEL[f.severity],
        message: { text: clean(`${f.server}${f.scope === undefined ? "" : ` [project ${f.scope}]`}: ${f.message}`) },
        locations: [{ physicalLocation: { artifactLocation: { uri }, region: { startLine: f.line } } }],
        partialFingerprints: { "mcpFrisk/v1": `${key}/${n}` },
      });
    }
  }
  return {
    $schema: SARIF_SCHEMA,
    version: "2.1.0" as const,
    runs: [
      {
        tool: {
          driver: {
            name: "mcp-frisk",
            version: opts.version,
            informationUri: REPO,
            rules: [...rules].sort(([a], [b]) => a.localeCompare(b)).map(([id, { title, severity }]) => {
              const score = SECURITY_SEVERITY[severity];
              return {
                id,
                name: id.replace(/^mcp-frisk\//, ""),
                shortDescription: { text: title },
                helpUri: RULES_DOC,
                defaultConfiguration: { level: LEVEL[severity] },
                properties: { tags: ["security", "mcp"], ...(score === undefined ? {} : { "security-severity": score }) },
              };
            }),
          },
        },
        results,
      },
    ],
  };
}
