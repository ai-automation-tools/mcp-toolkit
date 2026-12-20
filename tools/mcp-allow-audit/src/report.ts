// The text report. Pure: no Node built-ins.

import { highest, rank, type Finding } from "./rules.ts";
import type { Setup } from "./load.ts";

export function formatText(setup: Setup, findings: Finding[]): string {
  const head = `mcp-allow-audit: ${setup.files} files, ${setup.rules.length} permission rules, ${new Set(setup.servers).size} servers`;
  const note = setup.servers.length === 0 ? "\nNo MCP config in the set, so approvals for missing servers were not checked." : "";
  if (findings.length === 0) return `${head}${note}\nNo problems found.\n`;
  const sorted = [...findings].sort((a, b) => rank(b.level) - rank(a.level));
  const lines = sorted.map((f) => `${f.level.padEnd(6)} ${f.rule}: ${f.reason}`);
  return `${head}${note}\n${lines.join("\n")}\n\n${findings.length} findings, highest ${highest(findings)}\n`;
}
