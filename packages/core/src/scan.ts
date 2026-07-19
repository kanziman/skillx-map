import { createHash } from "node:crypto";
import { lstat, readdir, readFile, readlink, realpath } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import type { PlatformAdapter } from "./adapters.js";
import { createClaudeAdapter } from "./adapters/claude.js";
import { createCodexAdapter } from "./adapters/codex.js";
import { createGeminiAdapter } from "./adapters/gemini.js";
import type { ManagedItem, ManagedItemOrigin, ScanOptions, ScanResult, ScanWarning } from "./types.js";

export function stableItemId(source: string, scope: string, itemPath: string): string {
  return createHash("sha256").update(JSON.stringify([source, scope, itemPath])).digest("hex");
}

type PluginData = {
  skillsMap: Map<string, string>;       // skillFolderName → pluginId
  allowlists: Map<string, Set<string>>; // pluginsRootPath → allowed dir names
};

type PluginInstall = { installPath: string };
type PluginManifest = {
  plugins: Record<string, PluginInstall | PluginInstall[]>;
};

function isPluginManifest(value: unknown): value is PluginManifest {
  return (
    typeof value === "object" &&
    value !== null &&
    "plugins" in value &&
    typeof (value as PluginManifest).plugins === "object" &&
    (value as PluginManifest).plugins !== null
  );
}

function normalizeInstalls(entry: PluginInstall | PluginInstall[]): PluginInstall[] {
  return Array.isArray(entry) ? entry : [entry];
}

async function buildPluginData(adapter: PlatformAdapter, warnings: ScanWarning[]): Promise<PluginData> {
  const skillsMap = new Map<string, string>();
  const allowlists = new Map<string, Set<string>>();

  for (const root of adapter.roots) {
    // Only Claude uses installed_plugins.json; Codex plugins are scanned freely
    if (adapter.source !== "claude" || basename(root.path) !== "plugins") continue;

    const manifestPath = join(root.path, "installed_plugins.json");
    let raw: string;
    try {
      raw = await readFile(manifestPath, "utf8");
    } catch {
      warnings.push({ path: manifestPath, message: "Unable to read installed_plugins.json; plugins root will be skipped" });
      allowlists.set(root.path, new Set());
      continue;
    }

    let manifest: unknown;
    try {
      manifest = JSON.parse(raw);
    } catch {
      warnings.push({ path: manifestPath, message: "Unable to parse installed_plugins.json; plugins root will be skipped" });
      allowlists.set(root.path, new Set());
      continue;
    }

    if (!isPluginManifest(manifest)) {
      allowlists.set(root.path, new Set());
      continue;
    }

    const allowedNames = new Set<string>(Object.keys(manifest.plugins));
    allowlists.set(root.path, allowedNames);

    for (const [pluginId, entry] of Object.entries(manifest.plugins)) {
      for (const install of normalizeInstalls(entry)) {
        if (!install || typeof install.installPath !== "string") continue;
        const skillsDir = join(install.installPath, "skills");
        let skillNames: string[];
        try {
          skillNames = await readdir(skillsDir);
        } catch {
          continue;
        }
        for (const name of skillNames) {
          skillsMap.set(name, pluginId);
        }
      }
    }
  }

  return { skillsMap, allowlists };
}

export async function scanManagedItems(options: ScanOptions): Promise<ScanResult> {
  const adapters = [
    createCodexAdapter({ cwd: options.cwd, homeDir: options.homeDir, roots: options.codexRoots }),
    createClaudeAdapter({ cwd: options.cwd, homeDir: options.homeDir, roots: options.claudeRoots }),
    createGeminiAdapter({
      cwd: options.cwd,
      homeDir: options.homeDir,
      roots: options.geminiRoots ?? (options.codexRoots || options.claudeRoots ? [] : undefined)
    })
  ];
  const rawItems: ManagedItem[] = [];
  const warnings: ScanWarning[] = [];

  for (const adapter of adapters) {
    const pluginData = await buildPluginData(adapter, warnings);

    for (const root of adapter.roots) {
      let childNames: string[];
      try {
        childNames = await readdir(root.path);
      } catch (error) {
        warnings.push({ path: root.path, message: `Unable to read root: ${errorMessage(error)}` });
        continue;
      }

      const allowlist = pluginData.allowlists.get(root.path);

      for (const childName of childNames) {
        if (allowlist !== undefined && !allowlist.has(childName)) continue;

        const itemPath = join(root.path, childName);
        const item = await scanRootChild(
          adapter, root.scope, root.path, itemPath, pluginData.skillsMap, warnings
        );
        if (item) rawItems.push(item);
      }
    }
  }

  // Post-pass 1: suppress symlink_group_root items
  const groupNames = new Set<string>();
  for (const item of rawItems) {
    if (item.origin === "symlink_group" && item.group) groupNames.add(item.group);
  }
  const items = rawItems.filter((item) => !groupNames.has(basename(item.path)));

  // Post-pass 2: mark duplicates
  markDuplicates(items);

  items.sort((left, right) => (
    left.source.localeCompare(right.source) ||
    left.scope.localeCompare(right.scope) ||
    left.type.localeCompare(right.type) ||
    left.name.localeCompare(right.name) ||
    left.path.localeCompare(right.path)
  ));

  return { items, warnings };
}

function markDuplicates(items: ManagedItem[]): void {
  const byName = new Map<string, ManagedItem[]>();
  for (const item of items) {
    const group = byName.get(item.name) ?? [];
    group.push(item);
    byName.set(item.name, group);
  }
  for (const group of byName.values()) {
    const scopes = new Set(group.map((i) => i.scope));
    if (scopes.size > 1) {
      for (const item of group) item.isDuplicate = true;
    }
  }
}

async function classifyOrigin(
  itemPath: string,
  rootPath: string,
  pluginSkillsMap: Map<string, string>
): Promise<{ origin: ManagedItemOrigin; group?: string }> {
  const folderName = basename(itemPath);

  if (pluginSkillsMap.has(folderName)) {
    return { origin: "plugin", group: pluginSkillsMap.get(folderName) };
  }

  const skillMdPath = join(itemPath, "SKILL.md");
  let isSymlink: boolean;
  try {
    const stat = await lstat(skillMdPath);
    isSymlink = stat.isSymbolicLink();
  } catch {
    return { origin: "independent" };
  }

  if (isSymlink) {
    const rawTarget = await readlink(skillMdPath);
    const resolvedTarget = resolve(dirname(skillMdPath), rawTarget);
    const prefix = rootPath.endsWith("/") ? rootPath : rootPath + "/";
    if (resolvedTarget.startsWith(prefix)) {
      const relative = resolvedTarget.slice(prefix.length);
      const parts = relative.split("/");
      if (parts.length === 3 && parts[2] === "SKILL.md") {
        return { origin: "symlink_group", group: parts[0] };
      }
    }
  }

  return { origin: "independent" };
}

async function readFrontmatterName(skillMdPath: string): Promise<string | undefined> {
  let content: string;
  try {
    content = await readFile(skillMdPath, "utf8");
  } catch {
    return undefined;
  }
  const lines = content.split("\n");
  if (lines[0]?.trim() !== "---") return undefined;
  for (let i = 1; i < lines.length; i++) {
    if (lines[i]?.trim() === "---") break;
    const match = lines[i]?.match(/^name:\s*(.+)$/);
    if (match) return match[1].replace(/^['"]|['"]$/g, "").trim();
  }
  return undefined;
}

async function scanRootChild(
  adapter: PlatformAdapter,
  scope: ManagedItem["scope"],
  rootPath: string,
  itemPath: string,
  pluginSkillsMap: Map<string, string>,
  warnings: ScanWarning[]
): Promise<ManagedItem | undefined> {
  let stat;
  try {
    stat = await lstat(itemPath);
  } catch (error) {
    warnings.push({ path: itemPath, message: `Unable to inspect item: ${errorMessage(error)}` });
    return undefined;
  }

  if (stat.isSymbolicLink()) {
    return scanSymlink(adapter, scope, itemPath, warnings);
  }

  if (!stat.isDirectory()) return undefined;

  const childNames = await readChildNames(itemPath, warnings);
  if (!childNames) return undefined;

  const type = adapter.detectType(itemPath, childNames);
  if (!type) return undefined;

  const { origin, group } = await classifyOrigin(itemPath, rootPath, pluginSkillsMap);
  const skillMdPath = join(itemPath, "SKILL.md");
  const frontmatterName = await readFrontmatterName(skillMdPath);

  return {
    id: stableItemId(adapter.source, scope, itemPath),
    source: adapter.source,
    scope,
    type,
    name: frontmatterName ?? basename(itemPath),
    path: itemPath,
    isSymlink: false,
    status: "active",
    origin,
    group
  };
}

async function scanSymlink(
  adapter: PlatformAdapter,
  scope: ManagedItem["scope"],
  itemPath: string,
  warnings: ScanWarning[]
): Promise<ManagedItem | undefined> {
  let resolvedTargetPath: string;
  try {
    resolvedTargetPath = await realpath(itemPath);
  } catch {
    const rawTargetPath = await readlink(itemPath);
    const resolvedForDetection = resolve(dirname(itemPath), rawTargetPath);
    const type = adapter.detectType(itemPath, []);
    return {
      id: stableItemId(adapter.source, scope, itemPath),
      source: adapter.source,
      scope,
      type: type ?? adapter.detectType(resolvedForDetection, []) ?? "skill",
      name: basename(itemPath),
      path: itemPath,
      isSymlink: true,
      targetPath: rawTargetPath,
      status: "missing-target",
      origin: "independent"
    };
  }

  const targetStat = await lstat(resolvedTargetPath);
  if (!targetStat.isDirectory()) return undefined;

  const childNames = await readChildNames(resolvedTargetPath, warnings);
  if (!childNames) return undefined;

  const type = adapter.detectType(itemPath, childNames);
  if (!type) return undefined;

  return {
    id: stableItemId(adapter.source, scope, itemPath),
    source: adapter.source,
    scope,
    type,
    name: basename(itemPath),
    path: itemPath,
    isSymlink: true,
    targetPath: resolvedTargetPath,
    status: "active",
    origin: "independent"
  };
}

async function readChildNames(path: string, warnings: ScanWarning[]): Promise<string[] | undefined> {
  try {
    return await readdir(path);
  } catch (error) {
    warnings.push({ path, message: `Unable to read item: ${errorMessage(error)}` });
    return undefined;
  }
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
