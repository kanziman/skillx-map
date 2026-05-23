import { basename, dirname } from "node:path";
import type { PlatformAdapter } from "../adapters.js";
import type { AdapterSearchRoot, ManagedItemType } from "../types.js";
import { defaultClaudeRoots } from "../paths.js";

export function createClaudeAdapter(options: {
  cwd: string;
  homeDir: string;
  roots?: AdapterSearchRoot[];
}): PlatformAdapter {
  return {
    source: "claude",
    roots: options.roots ?? defaultClaudeRoots(options.cwd, options.homeDir),
    detectType: detectClaudeType
  };
}

function detectClaudeType(itemPath: string, childNames: string[]): ManagedItemType | undefined {
  const rootName = basename(dirname(itemPath));
  if (rootName === "skills") {
    return "skill";
  }
  if (rootName === "plugins") {
    return "plugin";
  }
  if (childNames.includes("SKILL.md")) {
    return "skill";
  }
  if (childNames.includes(".claude-plugin") || childNames.includes(".codex-plugin")) {
    return "plugin";
  }
  return undefined;
}
