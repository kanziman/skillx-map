import { access, lstat, mkdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { scanManagedItems } from "../src/scan.js";
import { readTrashManifest, restoreManagedItem, trashManagedItem } from "../src/trash.js";
import { createFixtureRoot, writeSkill } from "./fixtures.ts";

async function exists(path: string) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

describe("trashManagedItem", () => {
  it("moves an item into .skillx/trash with a manifest and restores it", async () => {
    const fx = await createFixtureRoot();
    const codexUser = join(fx.homeDir, ".codex", "skills");
    const itemPath = await writeSkill(codexUser, "reviewer");
    const scan = await scanManagedItems({
      cwd: fx.cwd,
      homeDir: fx.homeDir,
      codexRoots: [{ scope: "user", path: codexUser }],
      claudeRoots: []
    });

    const trashed = await trashManagedItem(scan.items[0], { trashRoot: join(fx.root, ".skillx", "trash") });

    expect(await exists(itemPath)).toBe(false);
    expect(await exists(trashed.trashedPath)).toBe(true);
    expect(JSON.parse(await readFile(join(trashed.trashedPath, "trash-manifest.json"), "utf8"))).toEqual(
      expect.objectContaining({ originalPath: itemPath })
    );

    await restoreManagedItem(trashed);
    expect(await exists(itemPath)).toBe(true);
    expect(await exists(trashed.trashedPath)).toBe(false);
  });

  it("loads a trash manifest by trash id", async () => {
    const fx = await createFixtureRoot();
    const codexUser = join(fx.homeDir, ".codex", "skills");
    await writeSkill(codexUser, "reviewer");
    const scan = await scanManagedItems({
      cwd: fx.cwd,
      homeDir: fx.homeDir,
      codexRoots: [{ scope: "user", path: codexUser }],
      claudeRoots: []
    });
    const trashRoot = join(fx.root, ".skillx", "trash");
    const trashed = await trashManagedItem(scan.items[0], { trashRoot });

    await expect(readTrashManifest(trashRoot, trashed.trashId)).resolves.toEqual(trashed);
  });

  it("does not restore over an existing path", async () => {
    const fx = await createFixtureRoot();
    const codexUser = join(fx.homeDir, ".codex", "skills");
    const itemPath = await writeSkill(codexUser, "reviewer");
    const scan = await scanManagedItems({
      cwd: fx.cwd,
      homeDir: fx.homeDir,
      codexRoots: [{ scope: "user", path: codexUser }],
      claudeRoots: []
    });
    const trashed = await trashManagedItem(scan.items[0], { trashRoot: join(fx.root, ".skillx", "trash") });
    await mkdir(itemPath, { recursive: true });

    await expect(restoreManagedItem(trashed)).rejects.toThrow("Restore target already exists");
  });

  it("trashes only a symlink and leaves the target directory in place", async () => {
    const fx = await createFixtureRoot();
    const target = await writeSkill(join(fx.root, "shared"), "target-skill");
    const codexUser = join(fx.homeDir, ".codex", "skills");
    await writeSkill(codexUser, "placeholder");
    const linkPath = join(codexUser, "linked-skill");
    await import("node:fs/promises").then((fs) => fs.symlink(target, linkPath));
    const scan = await scanManagedItems({
      cwd: fx.cwd,
      homeDir: fx.homeDir,
      codexRoots: [{ scope: "user", path: codexUser }],
      claudeRoots: []
    });
    const linked = scan.items.find((item) => item.name === "linked-skill");
    if (!linked) throw new Error("missing linked fixture");

    const trashed = await trashManagedItem(linked, { trashRoot: join(fx.root, ".skillx", "trash") });

    expect(await exists(target)).toBe(true);
    expect((await lstat(trashed.trashedPath)).isSymbolicLink()).toBe(true);
  });
});
