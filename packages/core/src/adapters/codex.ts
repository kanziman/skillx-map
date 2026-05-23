import { basename, dirname } from "node:path";
import type { PlatformAdapter } from "../adapters.js";
import type { AdapterSearchRoot, ManagedItemType } from "../types.js";
import { defaultCodexRoots } from "../paths.js";

export function createCodexAdapter(options: {
  cwd: string;
  homeDir: string;
  roots?: AdapterSearchRoot[];
}): PlatformAdapter {
  return {
    source: "codex",
    roots: options.roots ?? defaultCodexRoots(options.cwd, options.homeDir),
    detectType: detectCodexType
  };
}

function detectCodexType(itemPath: string, childNames: string[]): ManagedItemType | undefined {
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
  if (childNames.includes(".codex-plugin")) {
    return "plugin";
  }
  return undefined;
}
