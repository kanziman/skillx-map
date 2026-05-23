import type { AdapterSearchRoot, ManagedItemType, SkillSource } from "./types.js";

export type PlatformAdapter = {
  source: SkillSource;
  roots: AdapterSearchRoot[];
  detectType(path: string, childNames: string[]): ManagedItemType | undefined;
};
