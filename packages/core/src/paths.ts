import { join } from "node:path";
import type { AdapterSearchRoot } from "./types.js";

export function defaultCodexRoots(cwd: string, homeDir: string): AdapterSearchRoot[] {
  return [
    { scope: "user", path: join(homeDir, ".codex", "skills") },
    { scope: "user", path: join(homeDir, ".codex", "plugins") },
    { scope: "project", path: join(cwd, ".codex", "skills") },
    { scope: "project", path: join(cwd, ".codex", "plugins") }
  ];
}

export function defaultClaudeRoots(cwd: string, homeDir: string): AdapterSearchRoot[] {
  return [
    { scope: "user", path: join(homeDir, ".claude", "skills") },
    { scope: "user", path: join(homeDir, ".claude", "plugins") },
    { scope: "project", path: join(cwd, ".claude", "skills") },
    { scope: "project", path: join(cwd, ".claude", "plugins") }
  ];
}

export function defaultGeminiRoots(cwd: string, homeDir: string): AdapterSearchRoot[] {
  return [
    { scope: "user", path: join(homeDir, ".gemini", "config", "skills") },
    { scope: "user", path: join(homeDir, ".gemini", "config", "plugins") },
    { scope: "project", path: join(cwd, ".agents", "skills") },
    { scope: "project", path: join(cwd, ".agents", "plugins") }
  ];
}
