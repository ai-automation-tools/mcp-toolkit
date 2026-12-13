// The text report, and the one-line banner the demo shows. Pure: no Node built-ins.

import { highest, rank, type Finding } from "./rules.ts";
import type { Server } from "./load.ts";

export function formatText(servers: Server[], findings: Finding[]): string {
  const tools = servers.reduce((n, s) => n + s.tools.length, 0);
  const head = `mcp-tool-clash: ${servers.length} servers (${servers.map((s) => s.id).join(", ")}), ${tools} tools`;
  if (findings.length === 0) return `${head}\nNo clashes found.\n`;
  const sorted = [...findings].sort((a, b) => rank(b.level) - rank(a.level));
  const lines = sorted.map((f) => `${f.level.padEnd(6)} ${f.rule}: ${f.reason}`);
  const top = highest(findings);
  return `${head}\n${lines.join("\n")}\n\n${findings.length} findings, highest ${top}\n`;
}
