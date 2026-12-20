// The three checks on MCP permission rules. Pure: no Node built-ins (the browser demo runs this
// file too). Each reads the parsed setup and returns findings; none reads a file or a network.

import { normalise, type Rule, type Setup, type Tool } from "./load.ts";

export type Level = "low" | "medium" | "high";
export const RULE_IDS = ["dead-rule", "orphan-allow", "broad-allow"] as const;
export type RuleId = (typeof RULE_IDS)[number];

export const RULES: Record<RuleId, string> = {
  "dead-rule": "an MCP permission rule Claude Code skips, so it does nothing",
  "orphan-allow": "an approval for a server that no config in this setup defines",
  "broad-allow": "a whole-server approval that covers every tool the server has, now and later",
};

export type Finding = {
  rule: RuleId;
  level: Level;
  /** The server segment as the rule writes it, `*` for `mcp__*`. */
  server: string;
  ruleText: string;
  source: string;
  reason: string;
};

const RANK: Record<Level, number> = { low: 1, medium: 2, high: 3 };
export const rank = (l: Level) => RANK[l];

/** The server and tool a rule names. `mcp__files__read_file(x)` is server `files`, tool
 * `read_file(x)`; `mcp__files` and `mcp__files__*` both have no tool part (a whole-server rule). */
function parse(text: string): { server: string; tool: string | null } | null {
  if (!text.startsWith("mcp__")) return null;
  const rest = text.slice(5);
  const cut = rest.indexOf("__");
  if (cut < 0) return { server: rest, tool: null };
  const tool = rest.slice(cut + 2);
  return { server: rest.slice(0, cut), tool: tool === "" || tool === "*" ? null : tool };
}

/** Why Claude Code skips this rule, or null when it takes it. Globs are checked on allow rules
 * only: the docs name the unanchored allow as the skipped one. */
function deadReason(r: Rule): string | null {
  const p = parse(r.text);
  if (p && r.text.includes("(")) return "an mcp__ rule with parentheses is skipped when the file loads";
  if (r.kind !== "allow") return null;
  if (r.text === "*") return "a bare * allow is skipped; an allow glob needs a literal mcp__<server>__ prefix";
  if (p && (p.server === "" || /[*?]/.test(p.server))) {
    return "an allow glob is skipped unless it follows a literal mcp__<server>__ prefix";
  }
  return null;
}

const WRITE_NAME = /^(delete_|write_|send_|exec)/i;
const writeShaped = (t: Tool) => !t.readOnly && (t.destructive || WRITE_NAME.test(t.name));

export function auditRules(setup: Setup): Finding[] {
  const known = new Set(setup.servers.map(normalise));
  const out: Finding[] = [];
  for (const r of setup.rules) {
    const p = parse(r.text);
    const base = { server: p?.server ?? "*", ruleText: r.text, source: r.source };
    const dead = deadReason(r);
    if (dead) {
      out.push({ ...base, rule: "dead-rule", level: "medium", reason: `${r.kind} rule ${r.text} in ${r.source} does nothing: ${dead}` });
      continue;
    }
    if (r.kind !== "allow" || !p) continue;
    const whole = p.tool === null;
    if (!known.has(p.server)) {
      // With no MCP config in the set, every server would look missing: skip rather than cry wolf.
      if (known.size === 0) continue;
      out.push({
        ...base,
        rule: "orphan-allow",
        level: whole ? "high" : "medium",
        reason: `allow rule ${r.text} in ${r.source} approves ${p.server}, which no config in this setup defines${whole ? "; a server added later under that name inherits the whole-server approval" : ""}`,
      });
      continue;
    }
    if (!whole) continue;
    const tools = setup.tools.get(p.server);
    const risky = tools?.filter(writeShaped) ?? [];
    const covers = tools && tools.length > 0 ? `covers ${tools.map((t) => t.name).join(", ")}` : "covers every tool it has now or adds later";
    out.push({
      ...base,
      rule: "broad-allow",
      level: risky.length > 0 ? "high" : "low",
      reason: `allow rule ${r.text} in ${r.source} ${covers}${risky.length > 0 ? `, including write tools: ${risky.map((t) => t.name).join(", ")}` : ""}`,
    });
  }
  return out;
}

export function highest(findings: Finding[]): Level | "none" {
  return findings.reduce<Level | "none">((top, f) => (top === "none" || rank(f.level) > rank(top) ? f.level : top), "none");
}
