// Where each client keeps its MCP config. Node-only (it joins paths); the browser never needs it.
//
// Everything comes in as an argument (the repo folder, the home folder, the platform and the
// environment) so tests build fixture homes for Windows, macOS and Linux on any machine.

import { join, resolve } from "node:path";

export type Platform = "win32" | "darwin" | "linux";

export interface Candidate {
  path: string;
  client: string;
  scope: "repo" | "user" | "given";
  /**
   * The path is a folder of config files, not a file: every `.json`, `.yaml` and `.yml` file
   * under it is read, and a JSON file that is itself one server entry is that server, named
   * after the file (Continue).
   */
  folder?: true;
}

export interface DiscoverOptions {
  /** The repo to check: `.mcp.json`, `.claude/settings*.json`, `.vscode/mcp.json` and the other repo files are read from here. */
  cwd: string;
  /** The user's home folder. */
  home: string;
  platform: Platform;
  /**
   * Only `APPDATA` (Windows), `XDG_CONFIG_HOME` (Linux, and macOS for Windsurf), `COPILOT_HOME`,
   * `GEMINI_CLI_HOME` and `CONTINUE_GLOBAL_DIR` are read. Pass `{}` to derive them all from `home`.
   */
  env?: Record<string, string | undefined>;
}

/** The per-user application data folder Claude Desktop and VS Code keep their settings in. */
export function appDataDir({ home, platform, env = {} }: Omit<DiscoverOptions, "cwd">): string {
  if (platform === "win32") return env.APPDATA || join(home, "AppData", "Roaming");
  if (platform === "darwin") return join(home, "Library", "Application Support");
  return env.XDG_CONFIG_HOME || join(home, ".config");
}

/** Every path mcp-frisk checks, repo files first. Duplicates (cwd = home) are dropped. */
export function candidatePaths(opts: DiscoverOptions): Candidate[] {
  const { cwd, home, platform, env = {} } = opts;
  const appData = appDataDir(opts);
  // Windsurf's Cascade keeps its servers in the Devin config folder, which is XDG-style on macOS too.
  const devinDir = platform === "win32" ? join(appData, "devin") : join(env.XDG_CONFIG_HOME || join(home, ".config"), "devin");
  const continueDir = env.CONTINUE_GLOBAL_DIR || join(home, ".continue");
  const list: Candidate[] = [
    { path: join(cwd, ".mcp.json"), client: "Claude Code", scope: "repo" },
    // Not MCP configs, but they decide whether `.mcp.json` starts with no prompt (auto-enable).
    { path: join(cwd, ".claude", "settings.json"), client: "Claude Code", scope: "repo" },
    { path: join(cwd, ".claude", "settings.local.json"), client: "Claude Code", scope: "repo" },
    { path: join(cwd, ".vscode", "mcp.json"), client: "VS Code", scope: "repo" },
    { path: join(cwd, ".cursor", "mcp.json"), client: "Cursor", scope: "repo" },
    { path: join(cwd, ".gemini", "settings.json"), client: "Gemini CLI", scope: "repo" },
    { path: join(cwd, ".devin", "mcp_config.json"), client: "Windsurf", scope: "repo" },
    { path: join(cwd, ".devin", "mcp_config.local.json"), client: "Windsurf", scope: "repo" },
    // Older Devin builds kept `mcpServers` here; newer ones move them to mcp_config.json on startup.
    { path: join(cwd, ".devin", "config.json"), client: "Windsurf", scope: "repo" },
    { path: join(cwd, ".continue", "mcpServers"), client: "Continue", scope: "repo", folder: true },
    { path: join(home, ".claude.json"), client: "Claude Code", scope: "user" },
    { path: join(appData, "Claude", "claude_desktop_config.json"), client: "Claude Desktop", scope: "user" },
    { path: join(home, ".cursor", "mcp.json"), client: "Cursor", scope: "user" },
    { path: join(appData, "Code", "User", "mcp.json"), client: "VS Code", scope: "user" },
    { path: join(appData, "Code", "User", "settings.json"), client: "VS Code", scope: "user" },
    { path: join(devinDir, "mcp_config.json"), client: "Windsurf", scope: "user" },
    { path: join(home, ".codeium", "windsurf", "mcp_config.json"), client: "Windsurf", scope: "user" },
    { path: join(home, ".codeium", "windsurf-next", "mcp_config.json"), client: "Windsurf", scope: "user" },
    { path: join(env.GEMINI_CLI_HOME || home, ".gemini", "settings.json"), client: "Gemini CLI", scope: "user" },
    { path: join(env.COPILOT_HOME || join(home, ".copilot"), "mcp-config.json"), client: "GitHub Copilot", scope: "user" },
    { path: join(continueDir, "config.yaml"), client: "Continue", scope: "user" },
    { path: join(continueDir, "mcpServers"), client: "Continue", scope: "user", folder: true },
  ];
  const seen = new Set<string>();
  return list.filter((c) => {
    const key = resolve(c.path);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
