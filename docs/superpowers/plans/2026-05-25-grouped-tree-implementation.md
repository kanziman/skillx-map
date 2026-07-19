# Grouped Tree Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the flat item list with three collapsible sections (USER SKILLS / USER PLUGINS / PROJECT SKILLS) with auto-detected framework sub-groups, duplicate badges, and noise filtering via `installed_plugins.json`.

**Architecture:** `@skillx/core` gains a plugin data pre-pass (builds a skills map from `installed_plugins.json`) and a post-scan pass (suppress framework roots, mark duplicates). Each item gets `origin`, `group`, and `isDuplicate` fields. The web UI reads these fields to render collapsible sections and framework sub-groups without touching server, api, or detail panel code.

**Tech Stack:** TypeScript, Node.js `fs/promises`, React (useState/useMemo), Vitest for unit tests.

---

## File Map

| File | Change |
| --- | --- |
| `packages/core/src/types.ts` | Add `ManagedItemOrigin`, `origin`, `group`, `isDuplicate` to `ManagedItem` |
| `packages/core/src/scan.ts` | Plugin data pre-pass, origin classification, suppression, frontmatter name, duplicate post-pass |
| `packages/core/test/fixtures.ts` | Add `writePluginManifest`, `writeSymlinkGroupSkill` helpers |
| `packages/core/test/scan.test.ts` | New tests for all new behavior; update existing plugin test |
| `apps/web/src/App.tsx` | Grouped section rendering, collapse state, duplicate badge, updated `getOrigin` |
| `apps/web/src/styles.css` | Section header, framework group, duplicate badge styles |

---

### Task 1: Extend ManagedItem types

**Files:**
- Modify: `packages/core/src/types.ts`

- [ ] **Step 1: Add origin type and three new fields**

Replace the entire `types.ts` with:

```ts
export type SkillSource = "codex" | "claude" | "gemini";
export type ManagedItemType = "skill" | "plugin";
export type ManagedItemScope = "global" | "user" | "project" | "unknown";
export type ManagedItemStatus = "active" | "trashed" | "missing-target" | "invalid";
export type ManagedItemOrigin = "plugin" | "symlink_group" | "independent";

export type ManagedItem = {
  id: string;
  source: SkillSource;
  type: ManagedItemType;
  scope: ManagedItemScope;
  name: string;
  path: string;
  isSymlink: boolean;
  targetPath?: string;
  status: ManagedItemStatus;
  origin?: ManagedItemOrigin;
  group?: string;
  isDuplicate?: boolean;
  summary?: string;
  content?: string;
  manifestPath?: string;
  manifest?: unknown;
  readmePath?: string;
  updatedAt?: string;
};

export type ScanWarning = {
  path: string;
  message: string;
};

export type ScanResult = {
  items: ManagedItem[];
  warnings: ScanWarning[];
};

export type AdapterSearchRoot = {
  scope: ManagedItemScope;
  path: string;
};

export type ScanOptions = {
  cwd: string;
  homeDir: string;
  codexRoots?: AdapterSearchRoot[];
  claudeRoots?: AdapterSearchRoot[];
};

export type TrashManifest = {
  trashId: string;
  item: ManagedItem;
  originalPath: string;
  trashedPath: string;
  trashedAt: string;
};
```

- [ ] **Step 2: Build and verify types compile**

```bash
cd /Users/zorba/AI/skillX && pnpm --filter @skillx/core build
```

Expected: exits 0, no type errors.

- [ ] **Step 3: Commit**

```bash
git add packages/core/src/types.ts
git commit -m "feat(core): add origin, group, isDuplicate to ManagedItem"
```

---

### Task 2: Plugin data pre-pass — fixture helpers, tests, implementation

**Files:**
- Modify: `packages/core/test/fixtures.ts`
- Modify: `packages/core/test/scan.test.ts`
- Modify: `packages/core/src/scan.ts`

- [ ] **Step 1: Add fixture helpers**

Add to the bottom of `packages/core/test/fixtures.ts`:

```ts
export async function writePluginManifest(
  pluginsRoot: string,
  entries: Record<string, string> // pluginId → installPath
) {
  const plugins: Record<string, { installPath: string }> = {};
  for (const [id, installPath] of Object.entries(entries)) {
    plugins[id] = { installPath };
  }
  await writeFile(
    join(pluginsRoot, "installed_plugins.json"),
    JSON.stringify({ plugins }, null, 2),
    "utf8"
  );
}

export async function writePluginCache(
  pluginsRoot: string,
  pluginId: string,
  skillNames: string[]
): Promise<string> {
  const cacheDir = join(pluginsRoot, "cache", pluginId);
  const skillsDir = join(cacheDir, "skills");
  await mkdir(skillsDir, { recursive: true });
  for (const name of skillNames) {
    await mkdir(join(skillsDir, name), { recursive: true });
    await writeFile(join(skillsDir, name, "SKILL.md"), `# ${name}\n`, "utf8");
  }
  return cacheDir;
}

export async function writeSymlinkGroupSkill(
  skillsRoot: string,
  frameworkDir: string,
  skillName: string
): Promise<string> {
  const original = join(skillsRoot, frameworkDir, skillName, "SKILL.md");
  await mkdir(dirname(original), { recursive: true });
  await writeFile(original, `# ${skillName}\n`, "utf8");
  const wrapperDir = join(skillsRoot, skillName);
  await mkdir(wrapperDir, { recursive: true });
  await symlink(original, join(wrapperDir, "SKILL.md"));
  return wrapperDir;
}
```

Also add `dirname` and `symlink` to the imports at the top of `fixtures.ts`:

```ts
import { dirname, join } from "node:path";
import { mkdir, symlink, writeFile } from "node:fs/promises";
```

(Check current imports and merge — don't duplicate.)

- [ ] **Step 2: Write failing tests for plugin origin and noise filtering**

Add a new `describe` block to `packages/core/test/scan.test.ts` after the existing ones:

```ts
describe("plugin origin and noise filtering", () => {
  test("classifies skill as plugin origin when folder name is in installed_plugins.json skills map", async () => {
    const fixture = await createFixtureRoot();
    fixtureRoots.push(fixture.root);

    const skillsRoot = join(fixture.homeDir, ".claude", "skills");
    const pluginsRoot = join(fixture.homeDir, ".claude", "plugins");
    await mkdir(skillsRoot, { recursive: true });
    await mkdir(pluginsRoot, { recursive: true });

    // Plugin cache with a skill called "my-plugin-skill"
    const cacheDir = await writePluginCache(pluginsRoot, "myplugin@0.1.0", ["my-plugin-skill"]);
    await writePluginManifest(pluginsRoot, { "myplugin@test": cacheDir });

    // Skill wrapper in skills root with the same folder name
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
    // installed_plugins.json with no entries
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
```

- [ ] **Step 3: Run tests to verify they fail**

```bash
cd /Users/zorba/AI/skillX && pnpm vitest run packages/core/test/scan.test.ts 2>&1 | tail -30
```

Expected: the three new tests FAIL (functions not implemented yet).

- [ ] **Step 4: Implement plugin data pre-pass in scan.ts**

Replace the full content of `packages/core/src/scan.ts` with:

```ts
import { createHash } from "node:crypto";
import { lstat, readdir, readFile, readlink, realpath } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import type { PlatformAdapter } from "./adapters.js";
import { createClaudeAdapter } from "./adapters/claude.js";
import { createCodexAdapter } from "./adapters/codex.js";
import type { ManagedItem, ManagedItemOrigin, ScanOptions, ScanResult, ScanWarning } from "./types.js";

export function stableItemId(source: string, scope: string, itemPath: string): string {
  return createHash("sha256").update(JSON.stringify([source, scope, itemPath])).digest("hex");
}

type PluginData = {
  skillsMap: Map<string, string>;        // skillFolderName → pluginId
  allowlists: Map<string, Set<string>>;  // pluginsRootPath → allowed dir names
};

type PluginManifest = {
  plugins: Record<string, { installPath: string }>;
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

async function buildPluginData(adapter: PlatformAdapter, warnings: ScanWarning[]): Promise<PluginData> {
  const skillsMap = new Map<string, string>();
  const allowlists = new Map<string, Set<string>>();

  for (const root of adapter.roots) {
    if (basename(root.path) !== "plugins") continue;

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
      const skillsDir = join(entry.installPath, "skills");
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

  return { skillsMap, allowlists };
}

export async function scanManagedItems(options: ScanOptions): Promise<ScanResult> {
  const adapters = [
    createCodexAdapter({ cwd: options.cwd, homeDir: options.homeDir, roots: options.codexRoots }),
    createClaudeAdapter({ cwd: options.cwd, homeDir: options.homeDir, roots: options.claudeRoots })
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
```

- [ ] **Step 5: Run tests**

```bash
cd /Users/zorba/AI/skillX && pnpm vitest run packages/core/test/scan.test.ts 2>&1 | tail -40
```

Expected: all tests pass. If the existing "lists Codex and Claude items" test fails because of the plugins allowlist, update it: the test uses `writePlugin(claudePluginRoot, "claude-plugin")` which creates a plugin in the plugins root without a manifest → now filtered. Update the test to use a skills root instead for the claude plugin:

```ts
// In the existing test, change:
const claudePluginRoot = join(fixture.cwd, ".claude", "plugins");
await mkdir(claudePluginRoot, { recursive: true });
const claudePluginPath = await writePlugin(claudePluginRoot, "claude-plugin");
// To:
const claudePluginRoot = join(fixture.cwd, ".claude", "plugins");
await mkdir(claudePluginRoot, { recursive: true });
const claudePluginCacheDir = await writePluginCache(claudePluginRoot, "myplugin@0.1.0", ["claude-plugin"]);
await writePluginManifest(claudePluginRoot, { "claude-plugin": claudePluginCacheDir });
// writePlugin creates the plugin dir in the ROOT; we want it in a skills root for display
// Instead: add "claude-plugin" to a skills root and verify origin=plugin
const claudeSkillRoot2 = join(fixture.cwd, ".claude", "skills2");
await mkdir(claudeSkillRoot2, { recursive: true });
const claudePluginPath = await writeSkill(claudeSkillRoot2, "claude-plugin");
```

Then add the skills root to the scan options and update expectations to `origin: "plugin"`.

(If all tests already pass without this change, skip this update.)

- [ ] **Step 6: Build**

```bash
cd /Users/zorba/AI/skillX && pnpm --filter @skillx/core build
```

Expected: exits 0.

- [ ] **Step 7: Commit**

```bash
git add packages/core/src/scan.ts packages/core/test/fixtures.ts packages/core/test/scan.test.ts
git commit -m "feat(core): plugin data pre-pass, origin classification, suppression, duplicate detection"
```

---

### Task 3: Tests for symlink group, suppression, frontmatter, duplicates

**Files:**
- Modify: `packages/core/test/scan.test.ts`

- [ ] **Step 1: Add tests for symlink group detection and framework suppression**

Add to the existing `describe("plugin origin and noise filtering")` block, or create a new `describe("origin classification")` block:

```ts
describe("symlink group detection and suppression", () => {
  test("classifies skill as symlink_group when SKILL.md links into a framework dir in same root", async () => {
    const fixture = await createFixtureRoot();
    fixtureRoots.push(fixture.root);

    const skillsRoot = join(fixture.homeDir, ".claude", "skills");
    await mkdir(skillsRoot, { recursive: true });
    // Framework root: gstack/browse/SKILL.md (original)
    // Wrapper: browse/SKILL.md → gstack/browse/SKILL.md (symlink)
    const wrapperPath = await writeSymlinkGroupSkill(skillsRoot, "gstack", "browse");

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
});
```

- [ ] **Step 2: Run tests**

```bash
cd /Users/zorba/AI/skillX && pnpm vitest run packages/core/test/scan.test.ts 2>&1 | tail -40
```

Expected: all tests pass (implementation was done in Task 2).

- [ ] **Step 3: Commit**

```bash
git add packages/core/test/scan.test.ts
git commit -m "test(core): add symlink group, suppression, frontmatter, duplicate tests"
```

---

### Task 4: UI — grouped sections and styles

**Files:**
- Modify: `apps/web/src/App.tsx`
- Modify: `apps/web/src/styles.css`

- [ ] **Step 1: Add section grouping state and helpers to App.tsx**

Replace the full content of `apps/web/src/App.tsx` with:

```tsx
import { useCallback, useEffect, useMemo, useState } from "react";
import type { ManagedItem, ScanWarning } from "@skillx/core";
import { fetchInspect, fetchScan, trashItem } from "./api.js";

type Filters = {
  query: string;
  source: string;
  scope: string;
  type: string;
  symlink: string;
  status: string;
  origin: string;
};

const emptyFilters: Filters = {
  query: "", source: "", scope: "", type: "", symlink: "", status: "active", origin: "",
};

type Section = {
  key: string;
  label: string;
  items: ManagedItem[];
};

function getSectionKey(item: ManagedItem): string {
  if (item.scope === "user" && (item.type === "plugin" || item.origin === "plugin")) return "user-plugins";
  if (item.scope === "user") return "user-skills";
  if (item.scope === "project") return "project-skills";
  return "other";
}

function groupByFramework(items: ManagedItem[]): { ungrouped: ManagedItem[]; groups: Map<string, ManagedItem[]> } {
  const ungrouped: ManagedItem[] = [];
  const groups = new Map<string, ManagedItem[]>();
  for (const item of items) {
    if (item.group && item.origin === "symlink_group") {
      const existing = groups.get(item.group) ?? [];
      existing.push(item);
      groups.set(item.group, existing);
    } else {
      ungrouped.push(item);
    }
  }
  return { ungrouped, groups };
}

async function copyToClipboard(text: string) {
  try { await navigator.clipboard.writeText(text); } catch { /* no-op */ }
}

export function App() {
  const [items, setItems] = useState<ManagedItem[]>([]);
  const [warnings, setWarnings] = useState<ScanWarning[]>([]);
  const [filters, setFilters] = useState(emptyFilters);
  const [selected, setSelected] = useState<string[]>([]);
  const [details, setDetails] = useState<Record<string, ManagedItem>>({});
  const [error, setError] = useState<string>();
  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(new Set());
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());

  const refresh = useCallback(async () => {
    try {
      const result = await fetchScan();
      setItems(result.items);
      setWarnings(result.warnings);
      setError(undefined);
    } catch (scanError) {
      setError(scanError instanceof Error ? scanError.message : String(scanError));
    }
  }, []);

  useEffect(() => { void refresh(); }, []);

  const set = (key: keyof Filters) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setFilters((f) => ({ ...f, [key]: e.target.value }));

  const visible = useMemo(() => {
    return items.filter((item) => {
      if (filters.status && item.status !== filters.status) return false;
      if (filters.source && item.source !== filters.source) return false;
      if (filters.scope && item.scope !== filters.scope) return false;
      if (filters.type && item.type !== filters.type) return false;
      if (filters.symlink === "yes" && !item.isSymlink) return false;
      if (filters.symlink === "no" && item.isSymlink) return false;
      if (filters.origin && (item.group ?? "") !== filters.origin) return false;
      if (filters.query && !`${item.name} ${item.path}`.toLowerCase().includes(filters.query.toLowerCase())) return false;
      return true;
    });
  }, [filters, items]);

  const sections = useMemo((): Section[] => {
    const map = new Map<string, ManagedItem[]>();
    for (const item of visible) {
      const key = getSectionKey(item);
      const existing = map.get(key) ?? [];
      existing.push(item);
      map.set(key, existing);
    }
    const order: Array<{ key: string; label: string }> = [
      { key: "user-skills", label: "USER SKILLS" },
      { key: "user-plugins", label: "USER PLUGINS" },
      { key: "project-skills", label: "PROJECT SKILLS" },
      { key: "other", label: "OTHER" }
    ];
    return order
      .filter((s) => map.has(s.key))
      .map((s) => ({ key: s.key, label: s.label, items: map.get(s.key)! }));
  }, [visible]);

  function toggleSection(key: string) {
    setCollapsedSections((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  }

  function toggleGroup(key: string) {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  }

  async function toggleItem(item: ManagedItem) {
    const next = selected.includes(item.id)
      ? selected.filter((id) => id !== item.id)
      : selected.length < 2 ? [...selected, item.id] : selected;
    setSelected(next);
    if (!details[item.id]) {
      setDetails((cur) => ({ ...cur, [item.id]: item }));
      const detail = await fetchInspect(item.id);
      setDetails((cur) => ({ ...cur, [item.id]: detail }));
    }
  }

  async function trash(id: string) {
    const detail = details[id] ?? items.find((item) => item.id === id);
    if (!detail) return;
    const confirmed = window.confirm(
      `Move ${detail.name} to skillX trash?\n\n${detail.source} ${detail.scope}\n${detail.path}`
    );
    if (!confirmed) return;
    try {
      await trashItem(id);
      setSelected((cur) => cur.filter((c) => c !== id));
      await refresh();
    } catch (trashError) {
      setError(trashError instanceof Error ? trashError.message : String(trashError));
    }
  }

  function renderItem(item: ManagedItem, indent = false) {
    return (
      <button
        className={`item${selected.includes(item.id) ? " selected" : ""}${indent ? " item--indented" : ""}`}
        key={item.id}
        onClick={() => void toggleItem(item)}
      >
        <div className="item-name">
          {item.name}
          {item.isDuplicate && <span className="duplicate-badge">⚠</span>}
        </div>
        <div className="item-meta">
          <span className={`src-${item.source}`}>{item.source.toUpperCase()}</span>
          <span className="sep">/</span>
          <span>{item.type.toUpperCase()}</span>
          <span className="sep">/</span>
          <span>{item.scope.toUpperCase()}</span>
          {item.group && <span className={`suborigin`}>{item.group}</span>}
        </div>
        <div className="item-path">
          {item.isSymlink && <span className="sym">⇢</span>}
          {item.path}
        </div>
      </button>
    );
  }

  function renderSectionItems(sectionItems: ManagedItem[]) {
    const { ungrouped, groups } = groupByFramework(sectionItems);
    const sortedGroups = Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b));
    return (
      <>
        {sortedGroups.map(([groupName, groupItems]) => (
          <div key={groupName} className="framework-group">
            <button className="group-header" onClick={() => toggleGroup(groupName)}>
              <span className="group-toggle">{collapsedGroups.has(groupName) ? "▸" : "▾"}</span>
              <span className="group-name">{groupName}</span>
              <span className="group-count">{groupItems.length}</span>
            </button>
            {!collapsedGroups.has(groupName) && groupItems.map((item) => renderItem(item, true))}
          </div>
        ))}
        {ungrouped.map((item) => renderItem(item))}
      </>
    );
  }

  const totalVisible = visible.length;

  return (
    <main className="app">
      <aside className="listPane">
        <header className="toolbar">
          <h1>SKILL<span className="accent">X</span></h1>
          <button onClick={refresh}>↻ Refresh</button>
        </header>

        {warnings.length > 0 && (
          <div className="warning">⚠ {warnings.length} scan warning{warnings.length > 1 ? "s" : ""}</div>
        )}
        {error && <div className="error">✕ {error}</div>}

        <div className="filters">
          <input
            placeholder="Search name or path"
            value={filters.query}
            onChange={set("query")}
          />
          <div className="filter-row">
            <select value={filters.source} onChange={set("source")}>
              <option value="">All src</option>
              <option value="codex">Codex</option>
              <option value="claude">Claude</option>
              <option value="gemini">Gemini</option>
            </select>
            <select value={filters.scope} onChange={set("scope")}>
              <option value="">All scope</option>
              <option value="global">Global</option>
              <option value="user">User</option>
              <option value="project">Project</option>
              <option value="unknown">Unknown</option>
            </select>
            <select value={filters.type} onChange={set("type")}>
              <option value="">All type</option>
              <option value="skill">Skill</option>
              <option value="plugin">Plugin</option>
            </select>
          </div>
          <div className="filter-row">
            <select value={filters.origin} onChange={set("origin")}>
              <option value="">All origin</option>
              <option value="gstack">Gstack</option>
              <option value="superpowers">Superpowers</option>
            </select>
            <select value={filters.status} onChange={set("status")}>
              <option value="">All status</option>
              <option value="active">Active</option>
              <option value="trashed">Trashed</option>
              <option value="missing-target">Missing</option>
              <option value="invalid">Invalid</option>
            </select>
            <select value={filters.symlink} onChange={set("symlink")}>
              <option value="">Symlink: any</option>
              <option value="yes">Symlink: yes</option>
              <option value="no">Symlink: no</option>
            </select>
          </div>
        </div>

        <div className="list-header">
          <span>{totalVisible} item{totalVisible !== 1 ? "s" : ""}{filters.status ? ` · ${filters.status}` : ""}</span>
        </div>

        <div className="items">
          {sections.map((section) => (
            <div key={section.key} className="section-group">
              <button
                className="section-header"
                onClick={() => toggleSection(section.key)}
              >
                <span className="section-toggle">{collapsedSections.has(section.key) ? "▸" : "▾"}</span>
                <span className="section-label">{section.label}</span>
                <span className="section-count">{section.items.length}</span>
              </button>
              {!collapsedSections.has(section.key) && renderSectionItems(section.items)}
            </div>
          ))}
        </div>
      </aside>

      <section className="detailPane">
        {selected.length === 0 && <div className="empty">Select one or two items</div>}
        {selected.map((id) => {
          const detail = details[id];
          if (!detail) return null;
          const manifestText = detail.manifest ? JSON.stringify(detail.manifest, null, 2) : null;
          const contentFilename = detail.readmePath?.endsWith("SKILL.md") ? "SKILL.md" : "README.md";
          return (
            <article className="detail" key={id}>
              <header>
                <div>
                  <h2>{detail.name.toUpperCase()}</h2>
                  <div className="detail-sub">
                    {detail.source} · {detail.type} · {detail.scope} · {detail.isSymlink ? "symlink" : "direct"}
                    {detail.group && <> · <span className="origin-accent">{detail.group}</span></>}
                  </div>
                </div>
                <div className="action-row">
                  <button onClick={() => void copyToClipboard(detail.path)}>Copy Path</button>
                  <button className="btn-danger" onClick={() => void trash(id)}>Trash</button>
                </div>
              </header>

              {detail.isDuplicate && (
                <div className="duplicate-warning">
                  ⚠ A skill with this name exists in another scope. Claude may load either version unpredictably.
                </div>
              )}

              <dl>
                <dt>Source</dt><dd>{detail.source.toUpperCase()}</dd>
                <dt>Type</dt><dd>{detail.type.toUpperCase()}</dd>
                <dt>Scope</dt><dd>{detail.scope.toUpperCase()}</dd>
                {detail.origin && <><dt>Origin</dt><dd>{detail.origin}</dd></>}
                {detail.group && <><dt>Group</dt><dd>{detail.group}</dd></>}
                <dt>Status</dt>
                <dd className={detail.status === "active" ? "status-active" : ""}>
                  {detail.status === "active" ? "● " : ""}{detail.status.toUpperCase()}
                </dd>
                <dt>Path</dt><dd className="mono">{detail.path}</dd>
                {detail.isSymlink && (
                  <><dt>Symlink</dt><dd className="mono"><span className="sym-path">⇢</span>{detail.targetPath ?? "missing target"}</dd></>
                )}
              </dl>

              {detail.summary && (
                <>
                  <div className="section-label-detail">Summary</div>
                  <div className="summary-block"><pre>{detail.summary}</pre></div>
                </>
              )}

              {detail.content && (
                <>
                  <div className="section-label-detail">Full Content</div>
                  <div className="fulltext-block">
                    <div className="fulltext-toolbar">
                      <span className="fulltext-filename">{contentFilename}</span>
                      <button onClick={() => void copyToClipboard(detail.content!)}>Copy</button>
                    </div>
                    <pre>{detail.content}</pre>
                  </div>
                </>
              )}

              {manifestText && (
                <>
                  <div className="section-label-detail">Manifest</div>
                  <div className="fulltext-block">
                    <div className="fulltext-toolbar">
                      <span className="fulltext-filename">manifest.json</span>
                      <button onClick={() => void copyToClipboard(manifestText)}>Copy</button>
                    </div>
                    <pre>{manifestText}</pre>
                  </div>
                </>
              )}
            </article>
          );
        })}
      </section>
    </main>
  );
}
```

- [ ] **Step 2: Add section and group styles to styles.css**

Find the `.list-header` block in `apps/web/src/styles.css` and add the following CSS immediately after the `.items::-webkit-scrollbar-thumb` line (after line ~192):

```css
/* ── SECTION GROUPS ───────────────────────────── */

.section-group {
  border-bottom: 1px solid var(--border-bright);
}

.section-header {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  text-align: left;
  background: var(--bg2);
  border: none;
  border-bottom: 1px solid var(--border-bright);
  padding: 6px 16px;
  cursor: pointer;
  color: var(--text-muted);
  font-family: 'Barlow Condensed', sans-serif;
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.1em;
}

.section-header:hover { background: var(--bg3); color: var(--text); }

.section-toggle { font-size: 9px; color: var(--text-dim); }

.section-label { flex: 1; }

.section-count {
  font-size: 9px;
  color: var(--text-dim);
  font-weight: 600;
}

/* ── FRAMEWORK GROUPS ─────────────────────────── */

.framework-group {}

.group-header {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  text-align: left;
  background: none;
  border: none;
  border-bottom: 1px solid var(--border);
  padding: 5px 16px 5px 24px;
  cursor: pointer;
  color: var(--text-muted);
  font-family: 'Barlow Condensed', sans-serif;
  font-size: 10px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.group-header:hover { background: var(--bg2); color: var(--text); }

.group-toggle { font-size: 9px; color: var(--text-dim); }

.group-name { flex: 1; }

.group-count { font-size: 9px; color: var(--text-dim); }

.item--indented { padding-left: 32px; }

/* ── DUPLICATE BADGE ──────────────────────────── */

.duplicate-badge {
  display: inline-block;
  margin-left: 6px;
  font-size: 10px;
  color: var(--accent);
  vertical-align: middle;
}

.duplicate-warning {
  margin: 8px 0;
  padding: 8px 12px;
  background: rgba(245, 158, 11, 0.08);
  border: 1px solid rgba(245, 158, 11, 0.3);
  border-radius: 2px;
  font-size: 11px;
  color: var(--accent);
  line-height: 1.5;
}

/* rename .section-label → .section-label-detail to avoid clash */
.section-label-detail {
  font-family: 'Barlow Condensed', sans-serif;
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--text-dim);
  margin: 16px 0 6px;
}
```

Also rename existing `.section-label` references in `styles.css` to `.section-label-detail` (search for `.section-label` in the file and rename those that refer to detail pane section labels).

- [ ] **Step 3: Check TypeScript**

```bash
cd /Users/zorba/AI/skillX && pnpm --filter @skillx/web build 2>&1 | tail -20
```

Expected: exits 0. Fix any type errors.

- [ ] **Step 4: Start dev server and verify in browser**

```bash
cd /Users/zorba/AI/skillX && pnpm --filter @skillx/cli dev 2>&1 &
# or: pnpm dev
```

Open `http://127.0.0.1:5173/` and verify:
- Three collapsible sections: USER SKILLS / USER PLUGINS / PROJECT SKILLS
- gstack skills appear grouped under `▾ gstack (N)` within USER SKILLS
- `cache`, `data`, `marketplaces` no longer appear in any section
- Clicking a section header collapses/expands it without affecting the detail panel
- Clicking a framework group header collapses/expands it without affecting the detail panel
- Clicking an individual skill shows the detail panel on the right
- Selecting two skills from any section shows side-by-side detail panels
- If any project-scope skill has the same name as a user-scope skill, it shows `⚠` badge
- Trash button in detail panel still works

- [ ] **Step 5: Run all tests**

```bash
cd /Users/zorba/AI/skillX && pnpm vitest run 2>&1 | tail -30
```

Expected: all tests pass.

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/App.tsx apps/web/src/styles.css
git commit -m "feat(web): grouped section tree with framework sub-groups and duplicate badges"
```

---

## Self-Review

**Spec coverage check:**

| Spec requirement | Task |
| --- | --- |
| Eliminate noise (cache, data, marketplaces) | Task 2 — allowlist filter via `installed_plugins.json` |
| Group by install location (USER SKILLS / USER PLUGINS / PROJECT SKILLS) | Task 4 — `getSectionKey` + `sections` memo |
| Auto-detect framework sub-groups from SKILL.md symlinks | Task 2 — `classifyOrigin` → symlink_group |
| Suppress framework repo root dirs | Task 2 — post-pass filters `groupNames` |
| Detect and badge duplicates | Task 2 — `markDuplicates`; Task 4 — `⚠` badge + detail warning |
| Preserve search, filters, detail panel, two-item comparison, Trash | Task 4 — all preserved unchanged |
| SKILL.md frontmatter name | Task 2 — `readFrontmatterName` |
| `origin` field on ManagedItem | Task 1 + Task 2 |
| `group` field on ManagedItem | Task 1 + Task 2 |
| Plugin detection via `installed_plugins.json` installPath | Task 2 — `buildPluginData` |
| Collapsible section headers | Task 4 — `collapsedSections` state |
| Framework group collapse (toggle only, no detail change) | Task 4 — `toggleGroup`, `collapsedGroups` |
| `docs/scan-policy.md` — companion doc | Already committed |
