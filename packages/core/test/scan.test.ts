import { mkdir, realpath, rm, symlink } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { scanManagedItems } from "../src/scan.js";
import { createFixtureRoot, writeBrokenSymlink, writePlugin, writeSkill } from "./fixtures.js";

const fixtureRoots: string[] = [];

afterEach(async () => {
  await Promise.all(fixtureRoots.map((root) => rm(root, { recursive: true, force: true })));
  fixtureRoots.length = 0;
});

describe("scanManagedItems", () => {
  test("lists Codex and Claude items with source, scope, type, path, and symlink state", async () => {
    const fixture = await createFixtureRoot();
    fixtureRoots.push(fixture.root);

    const codexSkillRoot = join(fixture.homeDir, ".codex", "skills");
    const codexPluginRoot = join(fixture.homeDir, ".codex", "plugins");
    const claudeSkillRoot = join(fixture.cwd, ".claude", "skills");
    const claudePluginRoot = join(fixture.cwd, ".claude", "plugins");
    await mkdir(codexSkillRoot, { recursive: true });
    await mkdir(codexPluginRoot, { recursive: true });
    await mkdir(claudeSkillRoot, { recursive: true });
    await mkdir(claudePluginRoot, { recursive: true });

    const codexSkillPath = await writeSkill(codexSkillRoot, "codex-skill");
    const codexPluginPath = await writePlugin(codexPluginRoot, "codex-plugin");
    const claudeSkillTargetPath = await writeSkill(join(fixture.root, "targets"), "claude-skill");
    const claudeSkillRealPath = await realpath(claudeSkillTargetPath);
    const claudeSkillPath = join(claudeSkillRoot, "claude-skill-link");
    await symlink(claudeSkillTargetPath, claudeSkillPath);
    const claudePluginPath = await writePlugin(claudePluginRoot, "claude-plugin");

    const result = await scanManagedItems({
      cwd: fixture.cwd,
      homeDir: fixture.homeDir,
      codexRoots: [
        { scope: "user", path: codexSkillRoot },
        { scope: "user", path: codexPluginRoot }
      ],
      claudeRoots: [
        { scope: "project", path: claudeSkillRoot },
        { scope: "project", path: claudePluginRoot }
      ]
    });

    expect(result.warnings).toEqual([]);
    expect(result.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          source: "codex",
          scope: "user",
          type: "skill",
          name: "codex-skill",
          path: codexSkillPath,
          isSymlink: false,
          status: "active"
        }),
        expect.objectContaining({
          source: "codex",
          scope: "user",
          type: "plugin",
          name: "codex-plugin",
          path: codexPluginPath,
          isSymlink: false,
          status: "active"
        }),
        expect.objectContaining({
          source: "claude",
          scope: "project",
          type: "skill",
          name: "claude-skill-link",
          path: claudeSkillPath,
          isSymlink: true,
          targetPath: claudeSkillRealPath,
          status: "active"
        }),
        expect.objectContaining({
          source: "claude",
          scope: "project",
          type: "plugin",
          name: "claude-plugin",
          path: claudePluginPath,
          isSymlink: false,
          status: "active"
        })
      ])
    );
  });

  test("marks a symlink with a missing target and preserves the raw target path", async () => {
    const fixture = await createFixtureRoot();
    fixtureRoots.push(fixture.root);

    const codexSkillRoot = join(fixture.homeDir, ".codex", "skills");
    await mkdir(codexSkillRoot, { recursive: true });
    const linkPath = join(codexSkillRoot, "missing-skill");
    await writeBrokenSymlink(linkPath, "../targets/missing-skill");

    const result = await scanManagedItems({
      cwd: fixture.cwd,
      homeDir: fixture.homeDir,
      codexRoots: [{ scope: "user", path: codexSkillRoot }],
      claudeRoots: []
    });

    expect(result.warnings).toEqual([]);
    expect(result.items).toEqual([
      expect.objectContaining({
        source: "codex",
        scope: "user",
        type: "skill",
        name: "missing-skill",
        path: linkPath,
        isSymlink: true,
        targetPath: "../targets/missing-skill",
        status: "missing-target"
      })
    ]);
  });

  test("returns warnings for missing roots instead of failing the scan", async () => {
    const fixture = await createFixtureRoot();
    fixtureRoots.push(fixture.root);

    const missingRoot = join(fixture.root, "missing", "skills");
    const existingRoot = join(fixture.cwd, ".claude", "plugins");
    await mkdir(existingRoot, { recursive: true });
    const pluginPath = await writePlugin(existingRoot, "existing-plugin");

    const result = await scanManagedItems({
      cwd: fixture.cwd,
      homeDir: fixture.homeDir,
      codexRoots: [{ scope: "user", path: missingRoot }],
      claudeRoots: [{ scope: "project", path: existingRoot }]
    });

    expect(result.items).toEqual([
      expect.objectContaining({
        source: "claude",
        scope: "project",
        type: "plugin",
        name: "existing-plugin",
        path: pluginPath,
        isSymlink: false,
        status: "active"
      })
    ]);
    expect(result.warnings).toEqual([
      expect.objectContaining({
        path: missingRoot,
        message: expect.stringContaining("Unable to read root")
      })
    ]);
  });
});
