import { createHash } from "node:crypto";
import { lstat, readdir, readlink, realpath } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import type { PlatformAdapter } from "./adapters.js";
import { createClaudeAdapter } from "./adapters/claude.js";
import { createCodexAdapter } from "./adapters/codex.js";
import type { ManagedItem, ScanOptions, ScanResult, ScanWarning } from "./types.js";

export function stableItemId(source: string, scope: string, itemPath: string): string {
  return createHash("sha256").update(JSON.stringify([source, scope, itemPath])).digest("hex");
}

export async function scanManagedItems(options: ScanOptions): Promise<ScanResult> {
  const adapters = [
    createCodexAdapter({ cwd: options.cwd, homeDir: options.homeDir, roots: options.codexRoots }),
    createClaudeAdapter({ cwd: options.cwd, homeDir: options.homeDir, roots: options.claudeRoots })
  ];
  const items: ManagedItem[] = [];
  const warnings: ScanWarning[] = [];

  for (const adapter of adapters) {
    for (const root of adapter.roots) {
      let childNames: string[];
      try {
        childNames = await readdir(root.path);
      } catch (error) {
        warnings.push({ path: root.path, message: `Unable to read root: ${errorMessage(error)}` });
        continue;
      }

      for (const childName of childNames) {
        const itemPath = join(root.path, childName);
        const item = await scanRootChild(adapter, root.scope, itemPath, warnings);
        if (item) {
          items.push(item);
        }
      }
    }
  }

  items.sort((left, right) => {
    return (
      left.source.localeCompare(right.source) ||
      left.scope.localeCompare(right.scope) ||
      left.type.localeCompare(right.type) ||
      left.name.localeCompare(right.name) ||
      left.path.localeCompare(right.path)
    );
  });

  return { items, warnings };
}

async function scanRootChild(
  adapter: PlatformAdapter,
  scope: ManagedItem["scope"],
  itemPath: string,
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

  if (!stat.isDirectory()) {
    return undefined;
  }

  const childNames = await readChildNames(itemPath, warnings);
  if (!childNames) {
    return undefined;
  }

  const type = adapter.detectType(itemPath, childNames);
  if (!type) {
    return undefined;
  }

  return {
    id: stableItemId(adapter.source, scope, itemPath),
    source: adapter.source,
    scope,
    type,
    name: basename(itemPath),
    path: itemPath,
    isSymlink: false,
    status: "active"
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
      status: "missing-target"
    };
  }

  const targetStat = await lstat(resolvedTargetPath);
  if (!targetStat.isDirectory()) {
    return undefined;
  }

  const childNames = await readChildNames(resolvedTargetPath, warnings);
  if (!childNames) {
    return undefined;
  }

  const type = adapter.detectType(itemPath, childNames);
  if (!type) {
    return undefined;
  }

  return {
    id: stableItemId(adapter.source, scope, itemPath),
    source: adapter.source,
    scope,
    type,
    name: basename(itemPath),
    path: itemPath,
    isSymlink: true,
    targetPath: resolvedTargetPath,
    status: "active"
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
