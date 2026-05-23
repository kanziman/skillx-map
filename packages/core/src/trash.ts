import { access, lstat, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import type { ManagedItem, TrashManifest } from "./types.js";

export type TrashOptions = {
  trashRoot: string;
  now?: Date;
};

function stamp(date: Date) {
  return date.toISOString().replaceAll(":", "-").replaceAll(".", "-");
}

export async function trashManagedItem(item: ManagedItem, options: TrashOptions): Promise<TrashManifest> {
  const now = options.now ?? new Date();
  const trashedAt = now.toISOString();
  const trashId = `${stamp(now)}-${item.id}`;
  const trashedPath = join(options.trashRoot, trashId, basename(item.path));
  await mkdir(dirname(trashedPath), { recursive: true });
  await rename(item.path, trashedPath);
  const manifest: TrashManifest = {
    trashId,
    item: { ...item, status: "trashed" },
    originalPath: item.path,
    trashedPath,
    trashedAt
  };
  const manifestJson = JSON.stringify(manifest, null, 2);
  // Always write manifest alongside the item in the trashId directory (used by readTrashManifest)
  await writeFile(join(dirname(trashedPath), "trash-manifest.json"), manifestJson, "utf8");
  // For directories (non-symlinks), also write manifest inside the item dir (accessible via trashedPath)
  if (!item.isSymlink) {
    const trashedStat = await lstat(trashedPath).catch(() => null);
    if (trashedStat?.isDirectory()) {
      await writeFile(join(trashedPath, "trash-manifest.json"), manifestJson, "utf8");
    }
  }
  return manifest;
}

async function pathExists(path: string) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

export async function readTrashManifest(trashRoot: string, trashId: string): Promise<TrashManifest> {
  const manifestPath = join(trashRoot, trashId, "trash-manifest.json");
  return JSON.parse(await readFile(manifestPath, "utf8")) as TrashManifest;
}

export async function restoreManagedItem(manifest: TrashManifest, restorePath = manifest.originalPath) {
  if (await pathExists(restorePath)) {
    throw new Error(`Restore target already exists: ${restorePath}`);
  }
  await mkdir(dirname(restorePath), { recursive: true });
  await rename(manifest.trashedPath, restorePath);
}
