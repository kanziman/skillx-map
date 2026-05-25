import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { ManagedItem } from "./types.js";

async function readJson(path: string) {
  const raw = await readFile(path, "utf8");
  return JSON.parse(raw) as unknown;
}

async function readOptional(path: string) {
  try {
    return await readFile(path, "utf8");
  } catch {
    return undefined;
  }
}

export async function inspectManagedItem(item: ManagedItem): Promise<ManagedItem> {
  const root = item.status === "missing-target" ? item.path : item.targetPath ?? item.path;
  const skillPath = join(root, "SKILL.md");
  const readmePath = join(root, "README.md");
  const codexManifestPath = join(root, ".codex-plugin", "plugin.json");
  const pluginManifestPath = join(root, "plugin.json");

  const skillText = await readOptional(skillPath);
  const readmeText = await readOptional(readmePath);
  const manifestPath = (await readOptional(codexManifestPath)) ? codexManifestPath : (await readOptional(pluginManifestPath)) ? pluginManifestPath : undefined;
  const manifest = manifestPath ? await readJson(manifestPath) : undefined;
  const summarySource = skillText ?? readmeText;

  return {
    ...item,
    manifestPath,
    manifest,
    readmePath: skillText ? skillPath : readmeText ? readmePath : undefined,
    summary: summarySource?.split("\n").slice(0, 8).join("\n"),
    content: summarySource
  };
}
