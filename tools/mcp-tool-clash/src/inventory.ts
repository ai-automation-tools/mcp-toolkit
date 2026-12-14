// `--format inventory`: an agent inventory document, schema v0.1
// (`schemas/agent-inventory.schema.json`, published at SCHEMA_ID). Each server is one identity;
// each finding hangs off the first server it involves. Pure: no Node built-ins.

import type { Server } from "./load.ts";
import { highest, RULES, type Finding } from "./rules.ts";

export const SCHEMA_ID = "https://ai-automation-tools.dev/schemas/agent-inventory/v0.1.json";
const REPO = "https://github.com/ai-automation-tools/mcp-toolkit";

export type InventoryOptions = { version: string; now: Date };

export function buildInventory(servers: Server[], findings: Finding[], o: InventoryOptions) {
  const seen = new Map<string, number>();
  return {
    schemaVersion: "0.1" as const,
    generatedAt: o.now.toISOString(),
    producer: { name: "mcp-tool-clash", version: o.version, url: REPO },
    identities: servers.map((s) => ({
      id: `mcp:${s.id}`,
      kind: "mcp-server" as const,
      platform: "mcp" as const,
      displayName: s.id,
      status: "unknown" as const,
      tools: s.tools.map((t) => ({ name: t.name, server: s.id })),
    })),
    findings: findings.map((f) => {
      const identityId = `mcp:${f.refs[0].server}`;
      const key = `${identityId}#${f.refs.map((r) => r.tool).join("+")}/${f.rule}`;
      const n = (seen.get(key) ?? 0) + 1;
      seen.set(key, n);
      return {
        id: n === 1 ? key : `${key}/${n}`,
        identityId,
        ruleId: `mcp-tool-clash/${f.rule}`,
        severity: f.level,
        title: RULES[f.rule],
        evidence: f.reason,
        remediation: `Check ${f.refs.map((r) => `${r.tool} (${r.server})`).join(", ")}: rename a tool, prefix tool names by server or reword the description. The tool never changes a server or a config itself`,
        status: "open" as const,
      };
    }),
    x: { highestRisk: highest(findings), summary: { servers: servers.length, findings: findings.length } },
  };
}

export function formatInventory(servers: Server[], findings: Finding[], o: InventoryOptions): string {
  return `${JSON.stringify(buildInventory(servers, findings, o), null, 2)}\n`;
}
