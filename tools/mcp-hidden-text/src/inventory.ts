// `--format inventory`: an agent inventory document, schema v0.1
// (`schemas/agent-inventory.schema.json`, published at SCHEMA_ID). Each server is one identity;
// each finding hangs off its server. Pure: no Node built-ins.

import { escape } from "./escape.ts";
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
    producer: { name: "mcp-hidden-text", version: o.version, url: REPO },
    identities: servers.map((s) => ({
      id: `mcp:${escape(s.id)}`,
      kind: "mcp-server" as const,
      platform: "mcp" as const,
      displayName: escape(s.id),
      status: "unknown" as const,
      tools: s.tools.map((t) => ({ name: escape(t.name), server: escape(s.id) })),
    })),
    findings: findings.map((f) => {
      const identityId = `mcp:${f.server}`;
      const key = `${identityId}#${f.tool}/${f.path}/${f.rule}`;
      const n = (seen.get(key) ?? 0) + 1;
      seen.set(key, n);
      return {
        id: n === 1 ? key : `${key}/${n}`,
        identityId,
        ruleId: `mcp-hidden-text/${f.rule}`,
        severity: f.level,
        title: RULES[f.rule],
        evidence: `${f.tool} at ${f.path}: ${f.detail}`,
        remediation: `Read the raw ${f.path} of ${f.tool} (${f.server}) before approving the server, and ask its author to remove what you can't see. The tool never changes a file or a server itself`,
        status: "open" as const,
      };
    }),
    x: { highestRisk: highest(findings), summary: { servers: servers.length, findings: findings.length } },
  };
}

export function formatInventory(servers: Server[], findings: Finding[], o: InventoryOptions): string {
  return `${JSON.stringify(buildInventory(servers, findings, o), null, 2)}\n`;
}
