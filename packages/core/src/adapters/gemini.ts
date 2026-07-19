import { basename, dirname } from "node:path";
import type { PlatformAdapter } from "../adapters.js";
import type { AdapterSearchRoot, ManagedItemType } from "../types.js";
import { defaultGeminiRoots } from "../paths.js";

export function createGeminiAdapter(options: {
  cwd: string;
  homeDir: string;
  roots?: AdapterSearchRoot[];
}): PlatformAdapter {
  return {
    source: "gemini",
    roots: options.roots ?? defaultGeminiRoots(options.cwd, options.homeDir),
    detectType: detectGeminiType
  };
}

function detectGeminiType(itemPath: string, childNames: string[]): ManagedItemType | undefined {
  const rootName = basename(dirname(itemPath));
  if (rootName === "skills" || childNames.includes("SKILL.md")) {
    return "skill";
  }
  if (rootName === "plugins") {
    return "plugin";
  }
  return undefined;
}
