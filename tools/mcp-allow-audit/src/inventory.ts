// `--format inventory`: an agent inventory document, schema v0.1
// (`schemas/agent-inventory.schema.json`, published at SCHEMA_ID). Each server named in a rule is
// one identity, and each finding hangs off the server its rule names. Pure: no Node built-ins.

import type { Setup } from "./load.ts";
import { highest, RULES, type Finding } from "./rules.ts";

export const SCHEMA_ID = "https://ai-automation-tools.dev/schemas/agent-inventory/v0.1.json";
const REPO = "https://github.com/ai-automation-tools/mcp-toolkit";

export type InventoryOptions = { version: string; now: Date };

export function buildInventory(setup: Setup, findings: Finding[], o: InventoryOptions) {
  const named = [...new Set(findings.map((f) => f.server))];
  const seen = new Map<string, number>();
  return {
    schemaVersion: "0.1" as const,
    generatedAt: o.now.toISOString(),
    producer: { name: "mcp-allow-audit", version: o.version, url: REPO },
    identities: named.map((s) => ({
      id: `mcp:${s === "" ? "(none)" : s}`,
      kind: "mcp-server" as const,
      platform: "mcp" as const,
      displayName: s === "" ? "(no server)" : s,
      status: "unknown" as const,
      tools: (setup.tools.get(s) ?? []).map((t) => ({ name: t.name, server: s })),
    })),
    findings: findings.map((f) => {
      const identityId = `mcp:${f.server === "" ? "(none)" : f.server}`;
      const key = `${identityId}#${f.ruleText}/${f.rule}`;
      const n = (seen.get(key) ?? 0) + 1;
      seen.set(key, n);
      return {
        id: n === 1 ? key : `${key}/${n}`,
        identityId,
        ruleId: `mcp-allow-audit/${f.rule}`,
        severity: f.level,
        title: RULES[f.rule],
        evidence: f.reason,
        remediation: `Review ${f.ruleText} in ${f.source}: remove it, or write it as mcp__<server>__<tool> for the tools you mean. The tool never edits a settings file itself`,
        status: "open" as const,
      };
    }),
    x: { highestRisk: highest(findings), summary: { files: setup.files, rules: setup.rules.length, findings: findings.length } },
  };
}

export function formatInventory(setup: Setup, findings: Finding[], o: InventoryOptions): string {
  return `${JSON.stringify(buildInventory(setup, findings, o), null, 2)}\n`;
}
