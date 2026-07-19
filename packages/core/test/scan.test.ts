import { mkdir, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { scanManagedItems } from "../src/scan.js";
import {
  createFixtureRoot,
  writeBrokenSymlink,
  writePlugin,
  writePluginCache,
  writePluginManifest,
  writeSkill,
  writeSymlinkGroupSkill
} from "./fixtures.js";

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
    // Claude plugins root requires a manifest — add claude-plugin to the allowlist
    await writePluginManifest(claudePluginRoot, { "claude-plugin": join(claudePluginRoot, "cache", "dummy") });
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
    // Plugins root requires a manifest
    await writePluginManifest(existingRoot, { "existing-plugin": join(existingRoot, "cache", "dummy") });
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

describe("plugin origin and noise filtering", () => {
  test("classifies skill as plugin origin when folder name is in installed_plugins.json skills map", async () => {
    const fixture = await createFixtureRoot();
    fixtureRoots.push(fixture.root);

    const skillsRoot = join(fixture.homeDir, ".claude", "skills");
    const pluginsRoot = join(fixture.homeDir, ".claude", "plugins");
    await mkdir(skillsRoot, { recursive: true });
    await mkdir(pluginsRoot, { recursive: true });

    const cacheDir = await writePluginCache(pluginsRoot, "myplugin@0.1.0", ["my-plugin-skill"]);
    await writePluginManifest(pluginsRoot, { "myplugin@test": cacheDir });

    await writeSkill(skillsRoot, "my-plugin-skill");

    const result = await scanManagedItems({
      cwd: fixture.cwd,
      homeDir: fixture.homeDir,
      claudeRoots: [
        { scope: "user", path: skillsRoot },
        { scope: "user", path: pluginsRoot }
      ],
      codexRoots: []
    });

    expect(result.warnings).toEqual([]);
    const item = result.items.find((i) => i.name === "my-plugin-skill");
    expect(item).toBeDefined();
    expect(item).toMatchObject({
      origin: "plugin",
      group: "myplugin@test"
    });
  });

  test("excludes noise directories from plugins root (cache, data, marketplaces)", async () => {
    const fixture = await createFixtureRoot();
    fixtureRoots.push(fixture.root);

    const pluginsRoot = join(fixture.homeDir, ".claude", "plugins");
    await mkdir(join(pluginsRoot, "cache"), { recursive: true });
    await mkdir(join(pluginsRoot, "data"), { recursive: true });
    await mkdir(join(pluginsRoot, "marketplaces"), { recursive: true });
    await writePluginManifest(pluginsRoot, {});

    const result = await scanManagedItems({
      cwd: fixture.cwd,
      homeDir: fixture.homeDir,
      claudeRoots: [{ scope: "user", path: pluginsRoot }],
      codexRoots: []
    });

    expect(result.items).toHaveLength(0);
    expect(result.warnings).toEqual([]);
  });

  test("emits warning and skips plugins root when installed_plugins.json is missing", async () => {
    const fixture = await createFixtureRoot();
    fixtureRoots.push(fixture.root);

    const pluginsRoot = join(fixture.homeDir, ".claude", "plugins");
    await mkdir(join(pluginsRoot, "some-plugin"), { recursive: true });
    await writeFile(join(pluginsRoot, "some-plugin", "SKILL.md"), "# x\n", "utf8");

    const result = await scanManagedItems({
      cwd: fixture.cwd,
      homeDir: fixture.homeDir,
      claudeRoots: [{ scope: "user", path: pluginsRoot }],
      codexRoots: []
    });

    expect(result.items).toHaveLength(0);
    expect(result.warnings).toEqual([
      expect.objectContaining({ message: expect.stringContaining("installed_plugins.json") })
    ]);
  });
});

describe("symlink group detection and suppression", () => {
  test("classifies skill as symlink_group when SKILL.md links into a framework dir in same root", async () => {
    const fixture = await createFixtureRoot();
    fixtureRoots.push(fixture.root);

    const skillsRoot = join(fixture.homeDir, ".claude", "skills");
    await mkdir(skillsRoot, { recursive: true });
    await writeSymlinkGroupSkill(skillsRoot, "gstack", "browse");

    const result = await scanManagedItems({
      cwd: fixture.cwd,
      homeDir: fixture.homeDir,
      claudeRoots: [{ scope: "user", path: skillsRoot }],
      codexRoots: []
    });

    const browseItem = result.items.find((i) => i.name === "browse");
    expect(browseItem).toBeDefined();
    expect(browseItem).toMatchObject({ origin: "symlink_group", group: "gstack" });
  });

  test("suppresses the framework root directory from the item list", async () => {
    const fixture = await createFixtureRoot();
    fixtureRoots.push(fixture.root);

    const skillsRoot = join(fixture.homeDir, ".claude", "skills");
    await mkdir(skillsRoot, { recursive: true });
    await writeSymlinkGroupSkill(skillsRoot, "gstack", "browse");
    await writeSymlinkGroupSkill(skillsRoot, "gstack", "qa");

    const result = await scanManagedItems({
      cwd: fixture.cwd,
      homeDir: fixture.homeDir,
      claudeRoots: [{ scope: "user", path: skillsRoot }],
      codexRoots: []
    });

    const names = result.items.map((i) => i.name);
    expect(names).toContain("browse");
    expect(names).toContain("qa");
    expect(names).not.toContain("gstack");
  });

  test("classifies skill as independent when SKILL.md is a plain file", async () => {
    const fixture = await createFixtureRoot();
    fixtureRoots.push(fixture.root);

    const skillsRoot = join(fixture.homeDir, ".claude", "skills");
    await writeSkill(skillsRoot, "brainstorming");

    const result = await scanManagedItems({
      cwd: fixture.cwd,
      homeDir: fixture.homeDir,
      claudeRoots: [{ scope: "user", path: skillsRoot }],
      codexRoots: []
    });

    const item = result.items.find((i) => i.name === "brainstorming");
    expect(item).toMatchObject({ origin: "independent", group: undefined });
  });
});

describe("frontmatter name and duplicate detection", () => {
  test("uses name from SKILL.md frontmatter when present", async () => {
    const fixture = await createFixtureRoot();
    fixtureRoots.push(fixture.root);

    const skillsRoot = join(fixture.homeDir, ".claude", "skills");
    await writeSkill(skillsRoot, "my-folder", "---\nname: My Pretty Name\n---\n# Skill\n");

    const result = await scanManagedItems({
      cwd: fixture.cwd,
      homeDir: fixture.homeDir,
      claudeRoots: [{ scope: "user", path: skillsRoot }],
      codexRoots: []
    });

    const item = result.items.find((i) => i.path.endsWith("my-folder"));
    expect(item?.name).toBe("My Pretty Name");
  });

  test("falls back to folder name when SKILL.md has no frontmatter name", async () => {
    const fixture = await createFixtureRoot();
    fixtureRoots.push(fixture.root);

    const skillsRoot = join(fixture.homeDir, ".claude", "skills");
    await writeSkill(skillsRoot, "plain-skill", "# No frontmatter here\n");

    const result = await scanManagedItems({
      cwd: fixture.cwd,
      homeDir: fixture.homeDir,
      claudeRoots: [{ scope: "user", path: skillsRoot }],
      codexRoots: []
    });

    expect(result.items[0]?.name).toBe("plain-skill");
  });

  test("marks isDuplicate=true when same name appears in different scopes", async () => {
    const fixture = await createFixtureRoot();
    fixtureRoots.push(fixture.root);

    const userSkillsRoot = join(fixture.homeDir, ".claude", "skills");
    const projectSkillsRoot = join(fixture.cwd, ".claude", "skills");
    await writeSkill(userSkillsRoot, "qa");
    await writeSkill(projectSkillsRoot, "qa");

    const result = await scanManagedItems({
      cwd: fixture.cwd,
      homeDir: fixture.homeDir,
      claudeRoots: [
        { scope: "user", path: userSkillsRoot },
        { scope: "project", path: projectSkillsRoot }
      ],
      codexRoots: []
    });

    const qaItems = result.items.filter((i) => i.name === "qa");
    expect(qaItems).toHaveLength(2);
    expect(qaItems[0]?.isDuplicate).toBe(true);
    expect(qaItems[1]?.isDuplicate).toBe(true);
  });

  test("does not mark isDuplicate when name appears only in one scope", async () => {
    const fixture = await createFixtureRoot();
    fixtureRoots.push(fixture.root);

    const skillsRoot = join(fixture.homeDir, ".claude", "skills");
    await writeSkill(skillsRoot, "unique-skill");

    const result = await scanManagedItems({
      cwd: fixture.cwd,
      homeDir: fixture.homeDir,
      claudeRoots: [{ scope: "user", path: skillsRoot }],
      codexRoots: []
    });

    expect(result.items[0]?.isDuplicate).toBeFalsy();
  });

  test("lists Gemini items from .agents and .gemini config paths", async () => {
    const fixture = await createFixtureRoot();
    fixtureRoots.push(fixture.root);

    const geminiUserRoot = join(fixture.homeDir, ".gemini", "config", "skills");
    const geminiProjectRoot = join(fixture.cwd, ".agents", "skills");
    await mkdir(geminiUserRoot, { recursive: true });
    await mkdir(geminiProjectRoot, { recursive: true });

    const userSkillPath = await writeSkill(geminiUserRoot, "gemini-user-skill");
    const projectSkillPath = await writeSkill(geminiProjectRoot, "gemini-project-skill");

    const result = await scanManagedItems({
      cwd: fixture.cwd,
      homeDir: fixture.homeDir,
      geminiRoots: [
        { scope: "user", path: geminiUserRoot },
        { scope: "project", path: geminiProjectRoot }
      ],
      codexRoots: [],
      claudeRoots: []
    });

    expect(result.warnings).toEqual([]);
    expect(result.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          source: "gemini",
          scope: "user",
          type: "skill",
          name: "gemini-user-skill",
          path: userSkillPath,
          isSymlink: false,
          status: "active"
        }),
        expect.objectContaining({
          source: "gemini",
          scope: "project",
          type: "skill",
          name: "gemini-project-skill",
          path: projectSkillPath,
          isSymlink: false,
          status: "active"
        })
      ])
    );
  });
});
