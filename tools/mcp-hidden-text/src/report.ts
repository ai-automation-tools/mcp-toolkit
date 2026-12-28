// The text report the CLI prints and the demo shows. Pure: no Node built-ins.

import { escape } from "./escape.ts";
import type { Server } from "./load.ts";
import { highest, rank, type Finding } from "./rules.ts";

export function formatText(servers: Server[], findings: Finding[]): string {
  const tools = servers.reduce((n, s) => n + s.tools.length, 0);
  const head = `mcp-hidden-text: ${servers.length} servers (${servers.map((s) => escape(s.id)).join(", ")}), ${tools} tools`;
  if (findings.length === 0) return `${head}\nNo hidden text found.\n`;
  const sorted = [...findings].sort((a, b) => rank(b.level) - rank(a.level));
  const lines = sorted.map((f) => `${f.level.padEnd(6)} ${f.rule}: ${f.server} / ${f.tool} / ${f.path}\n       ${f.detail}`);
  return `${head}\n${lines.join("\n")}\n\n${findings.length} findings, highest ${highest(findings)}\n`;
}
