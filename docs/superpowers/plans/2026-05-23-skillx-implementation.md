# skillx-map Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the first working version of skillx-map: a CLI-first local web app that scans Codex and Claude skills/plugins, shows source/scope/symlink data, opens up to two details side by side, and safely trashes/restores items.

**Architecture:** Use a TypeScript pnpm workspace with `@skillx/core` for all file-system behavior, `skillx` CLI for open source usage and automation, and a local web server plus Vite React UI for browser management. Platform support is adapter-based, with real Codex and Claude adapters and Gemini represented only as a future source type.

**Tech Stack:** TypeScript, pnpm workspaces, Vitest, Commander, Express, Vite, React, Playwright.

---

## File Structure

Create these files:

- `package.json`: root workspace scripts.
- `pnpm-workspace.yaml`: workspace package list.
- `tsconfig.base.json`: shared TypeScript config.
- `vitest.config.ts`: root Vitest workspace config.
- `playwright.config.ts`: web E2E config.
- `packages/core/package.json`: core package metadata.
- `packages/core/tsconfig.json`: core TypeScript config.
- `packages/core/src/index.ts`: public core exports.
- `packages/core/src/types.ts`: `ManagedItem`, scan result, warnings, trash manifest types.
- `packages/core/src/paths.ts`: default Codex/Claude path discovery helpers.
- `packages/core/src/adapters.ts`: adapter interface and scanner composition.
- `packages/core/src/adapters/codex.ts`: Codex adapter.
- `packages/core/src/adapters/claude.ts`: Claude adapter.
- `packages/core/src/scan.ts`: scan orchestration and item normalization.
- `packages/core/src/inspect.ts`: detail loading for README/SKILL/manifest content.
- `packages/core/src/trash.ts`: safe trash, trash manifest lookup, and restore.
- `packages/core/test/fixtures.ts`: test fixture builders.
- `packages/core/test/scan.test.ts`: scan tests.
- `packages/core/test/inspect.test.ts`: detail loading tests.
- `packages/core/test/trash.test.ts`: trash and restore tests.
- `packages/cli/package.json`: CLI package metadata and bin entry.
- `packages/cli/tsconfig.json`: CLI TypeScript config.
- `packages/cli/src/index.ts`: Commander CLI.
- `packages/cli/test/cli.test.ts`: CLI smoke tests.
- `apps/web/package.json`: web app metadata.
- `apps/web/tsconfig.json`: web TypeScript config.
- `apps/web/vite.config.ts`: Vite config.
- `apps/web/index.html`: Vite HTML entry.
- `apps/web/src/main.tsx`: React entry.
- `apps/web/src/App.tsx`: split master-detail UI.
- `apps/web/src/api.ts`: local API client.
- `apps/web/src/styles.css`: app styling.
- `apps/web/src/server.ts`: local Express server used by `skillx web`.
- `apps/web/test/app.spec.ts`: Playwright E2E flow.

---

### Task 1: Workspace Scaffold

**Files:**
- Create: `package.json`
- Create: `pnpm-workspace.yaml`
- Create: `tsconfig.base.json`
- Create: `vitest.config.ts`
- Create: `packages/core/package.json`
- Create: `packages/core/tsconfig.json`
- Create: `packages/core/src/index.ts`
- Create: `packages/cli/package.json`
- Create: `packages/cli/tsconfig.json`
- Create: `apps/web/package.json`
- Create: `apps/web/tsconfig.json`

- [ ] **Step 1: Add workspace files**

Create `package.json`:

```json
{
  "name": "skillx",
  "private": true,
  "type": "module",
  "packageManager": "pnpm@9.15.0",
  "scripts": {
    "build": "pnpm -r build",
    "test": "vitest run",
    "test:watch": "vitest",
    "lint": "tsc -b --pretty false",
    "web:e2e": "playwright test"
  },
  "devDependencies": {
    "@playwright/test": "^1.52.0",
    "@types/node": "^22.15.21",
    "@vitejs/plugin-react": "^4.5.0",
    "typescript": "^5.8.3",
    "vitest": "^3.1.4"
  }
}
```

Create `pnpm-workspace.yaml`:

```yaml
packages:
  - "packages/*"
  - "apps/*"
```

Create `tsconfig.base.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "esModuleInterop": true,
    "forceConsistentCasingInFileNames": true,
    "skipLibCheck": true,
    "resolveJsonModule": true,
    "declaration": true,
    "sourceMap": true
  }
}
```

Create `vitest.config.ts`:

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["packages/**/*.test.ts", "apps/**/*.test.ts"],
    environment: "node"
  }
});
```

- [ ] **Step 2: Add package configs**

Create `packages/core/package.json`:

```json
{
  "name": "@skillx/core",
  "version": "0.1.0",
  "type": "module",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "scripts": {
    "build": "tsc -p tsconfig.json",
    "test": "vitest run"
  },
  "dependencies": {}
}
```

Create `packages/core/tsconfig.json`:

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "rootDir": "src",
    "outDir": "dist",
    "composite": true
  },
  "include": ["src/**/*.ts"]
}
```

Create `packages/core/src/index.ts`:

```ts
export * from "./types.js";
```

Create `packages/cli/package.json`:

```json
{
  "name": "skillx",
  "version": "0.1.0",
  "type": "module",
  "bin": {
    "skillx": "dist/index.js"
  },
  "scripts": {
    "build": "tsc -p tsconfig.json",
    "test": "vitest run"
  },
  "dependencies": {
    "@skillx/core": "workspace:*",
    "@skillx/web": "workspace:*",
    "commander": "^14.0.0"
  }
}
```

Create `packages/cli/tsconfig.json`:

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "rootDir": "src",
    "outDir": "dist",
    "composite": true
  },
  "include": ["src/**/*.ts"]
}
```

Create `apps/web/package.json`:

```json
{
  "name": "@skillx/web",
  "version": "0.1.0",
  "type": "module",
  "exports": {
    "./server": "./dist/src/server.js"
  },
  "scripts": {
    "build": "tsc -p tsconfig.json && vite build",
    "dev": "vite --host 127.0.0.1",
    "test": "vitest run"
  },
  "dependencies": {
    "@skillx/core": "workspace:*",
    "@vitejs/plugin-react": "^4.5.0",
    "express": "^5.1.0",
    "react": "^19.1.0",
    "react-dom": "^19.1.0",
    "vite": "^6.3.5"
  },
  "devDependencies": {
    "@types/express": "^5.0.2",
    "@types/react": "^19.1.5",
    "@types/react-dom": "^19.1.5"
  }
}
```

Create `apps/web/tsconfig.json`:

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "jsx": "react-jsx",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "rootDir": ".",
    "outDir": "dist"
  },
  "include": ["src/**/*.ts", "src/**/*.tsx", "vite.config.ts"]
}
```

- [ ] **Step 3: Install dependencies**

Run:

```bash
pnpm install
```

Expected: `pnpm-lock.yaml` is created and installation exits with code 0.

- [ ] **Step 4: Verify scaffold**

Run:

```bash
pnpm lint
```

Expected: TypeScript reports no errors for the scaffold.

- [ ] **Step 5: Commit**

```bash
git add package.json pnpm-workspace.yaml pnpm-lock.yaml tsconfig.base.json vitest.config.ts packages apps
git commit -m "chore: scaffold skillx workspace"
```

---

### Task 2: Core Types And Fixture Builders

**Files:**
- Create: `packages/core/src/types.ts`
- Modify: `packages/core/src/index.ts`
- Create: `packages/core/test/fixtures.ts`

- [ ] **Step 1: Add core types**

Create `packages/core/src/types.ts`:

```ts
export type SkillSource = "codex" | "claude" | "gemini";
export type ManagedItemType = "skill" | "plugin";
export type ManagedItemScope = "global" | "user" | "project" | "unknown";
export type ManagedItemStatus = "active" | "trashed" | "missing-target" | "invalid";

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
  summary?: string;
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

Modify `packages/core/src/index.ts`:

```ts
export * from "./types.js";
```

- [ ] **Step 2: Add fixture helpers**

Create `packages/core/test/fixtures.ts`:

```ts
import { mkdir, symlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtemp } from "node:fs/promises";

export async function createFixtureRoot(prefix = "skillx-") {
  const root = await mkdtemp(join(tmpdir(), prefix));
  const homeDir = join(root, "home");
  const cwd = join(root, "project");
  await mkdir(homeDir, { recursive: true });
  await mkdir(cwd, { recursive: true });
  return { root, homeDir, cwd };
}

export async function writeSkill(dir: string, name: string, body = "# Skill\n\nUseful skill.") {
  const skillDir = join(dir, name);
  await mkdir(skillDir, { recursive: true });
  await writeFile(join(skillDir, "SKILL.md"), body, "utf8");
  return skillDir;
}

export async function writePlugin(dir: string, name: string) {
  const pluginDir = join(dir, name);
  await mkdir(join(pluginDir, ".codex-plugin"), { recursive: true });
  await writeFile(
    join(pluginDir, ".codex-plugin", "plugin.json"),
    JSON.stringify({ name, version: "0.1.0" }, null, 2),
    "utf8"
  );
  return pluginDir;
}

export async function writeBrokenSymlink(linkPath: string, targetPath: string) {
  await symlink(targetPath, linkPath);
}
```

- [ ] **Step 3: Verify types compile**

Run:

```bash
pnpm --filter @skillx/core build
```

Expected: TypeScript exits with code 0.

- [ ] **Step 4: Commit**

```bash
git add packages/core/src packages/core/test
git commit -m "feat(core): add managed item types"
```

---

### Task 3: Codex And Claude Scanning

**Files:**
- Create: `packages/core/src/adapters.ts`
- Create: `packages/core/src/adapters/codex.ts`
- Create: `packages/core/src/adapters/claude.ts`
- Create: `packages/core/src/paths.ts`
- Create: `packages/core/src/scan.ts`
- Modify: `packages/core/src/index.ts`
- Create: `packages/core/test/scan.test.ts`

- [ ] **Step 1: Write failing scan tests**

Create `packages/core/test/scan.test.ts`:

```ts
import { mkdir, symlink } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { scanManagedItems } from "../src/scan.js";
import { createFixtureRoot, writeBrokenSymlink, writePlugin, writeSkill } from "./fixtures.js";

describe("scanManagedItems", () => {
  it("lists Codex and Claude items with source, scope, type, path, and symlink state", async () => {
    const fx = await createFixtureRoot();
    const codexUser = join(fx.homeDir, ".codex", "skills");
    const codexProject = join(fx.cwd, ".codex", "plugins");
    const claudeUser = join(fx.homeDir, ".claude", "skills");
    await writeSkill(codexUser, "reviewer");
    await writePlugin(codexProject, "publisher");
    await writeSkill(claudeUser, "planner");

    const result = await scanManagedItems({
      cwd: fx.cwd,
      homeDir: fx.homeDir,
      codexRoots: [
        { scope: "user", path: codexUser },
        { scope: "project", path: codexProject }
      ],
      claudeRoots: [{ scope: "user", path: claudeUser }]
    });

    expect(result.warnings).toEqual([]);
    expect(result.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: "reviewer", source: "codex", type: "skill", scope: "user", isSymlink: false }),
        expect.objectContaining({ name: "publisher", source: "codex", type: "plugin", scope: "project", isSymlink: false }),
        expect.objectContaining({ name: "planner", source: "claude", type: "skill", scope: "user", isSymlink: false })
      ])
    );
  });

  it("marks a symlink with a missing target as missing-target", async () => {
    const fx = await createFixtureRoot();
    const codexUser = join(fx.homeDir, ".codex", "skills");
    await mkdir(codexUser, { recursive: true });
    const target = join(fx.root, "missing-target");
    const link = join(codexUser, "linked-skill");
    await writeBrokenSymlink(link, target);

    const result = await scanManagedItems({
      cwd: fx.cwd,
      homeDir: fx.homeDir,
      codexRoots: [{ scope: "user", path: codexUser }],
      claudeRoots: []
    });

    expect(result.items).toEqual([
      expect.objectContaining({
        name: "linked-skill",
        source: "codex",
        scope: "user",
        isSymlink: true,
        targetPath: target,
        status: "missing-target"
      })
    ]);
  });

  it("turns unreadable or missing roots into warnings", async () => {
    const fx = await createFixtureRoot();
    const result = await scanManagedItems({
      cwd: fx.cwd,
      homeDir: fx.homeDir,
      codexRoots: [{ scope: "user", path: join(fx.homeDir, "does-not-exist") }],
      claudeRoots: []
    });

    expect(result.items).toEqual([]);
    expect(result.warnings[0]).toEqual(
      expect.objectContaining({
        path: join(fx.homeDir, "does-not-exist")
      })
    );
  });
});
```

- [ ] **Step 2: Run tests to verify failure**

Run:

```bash
pnpm --filter @skillx/core test -- packages/core/test/scan.test.ts
```

Expected: FAIL because `../src/scan.js` does not exist.

- [ ] **Step 3: Implement scanners**

Create `packages/core/src/adapters.ts`:

```ts
import type { AdapterSearchRoot, ManagedItem, ScanWarning } from "./types.js";

export type PlatformAdapter = {
  source: ManagedItem["source"];
  roots: AdapterSearchRoot[];
  detectType(path: string, childNames: string[]): ManagedItem["type"];
};

export type AdapterScanResult = {
  items: ManagedItem[];
  warnings: ScanWarning[];
};
```

Create `packages/core/src/adapters/codex.ts`:

```ts
import { join } from "node:path";
import type { PlatformAdapter, AdapterSearchRoot } from "../adapters.js";

export function createCodexAdapter(cwd: string, homeDir: string, roots?: AdapterSearchRoot[]): PlatformAdapter {
  return {
    source: "codex",
    roots:
      roots ??
      [
        { scope: "user", path: join(homeDir, ".codex", "skills") },
        { scope: "user", path: join(homeDir, ".codex", "plugins") },
        { scope: "project", path: join(cwd, ".codex", "skills") },
        { scope: "project", path: join(cwd, ".codex", "plugins") }
      ],
    detectType(path, childNames) {
      if (path.includes("plugin") || childNames.includes(".codex-plugin")) return "plugin";
      return "skill";
    }
  };
}
```

Create `packages/core/src/adapters/claude.ts`:

```ts
import { join } from "node:path";
import type { PlatformAdapter, AdapterSearchRoot } from "../adapters.js";

export function createClaudeAdapter(cwd: string, homeDir: string, roots?: AdapterSearchRoot[]): PlatformAdapter {
  return {
    source: "claude",
    roots:
      roots ??
      [
        { scope: "user", path: join(homeDir, ".claude", "skills") },
        { scope: "user", path: join(homeDir, ".claude", "plugins") },
        { scope: "project", path: join(cwd, ".claude", "skills") },
        { scope: "project", path: join(cwd, ".claude", "plugins") }
      ],
    detectType(path, childNames) {
      if (path.includes("plugin") || childNames.includes("plugin.json")) return "plugin";
      return "skill";
    }
  };
}
```

Create `packages/core/src/paths.ts`:

```ts
import { createHash } from "node:crypto";

export function stableItemId(parts: string[]) {
  return createHash("sha256").update(parts.join("\0")).digest("hex").slice(0, 16);
}
```

Create `packages/core/src/scan.ts`:

```ts
import { readdir, readlink, realpath, stat, lstat } from "node:fs/promises";
import { basename, isAbsolute, join, resolve } from "node:path";
import { createClaudeAdapter } from "./adapters/claude.js";
import { createCodexAdapter } from "./adapters/codex.js";
import { stableItemId } from "./paths.js";
import type { ManagedItem, ScanOptions, ScanResult } from "./types.js";
import type { PlatformAdapter } from "./adapters.js";

async function scanAdapter(adapter: PlatformAdapter): Promise<ScanResult> {
  const items: ManagedItem[] = [];
  const warnings: ScanResult["warnings"] = [];

  for (const root of adapter.roots) {
    let entries;
    try {
      entries = await readdir(root.path, { withFileTypes: true });
    } catch (error) {
      warnings.push({ path: root.path, message: error instanceof Error ? error.message : String(error) });
      continue;
    }

    for (const entry of entries) {
      const itemPath = join(root.path, entry.name);
      const linkInfo = await lstat(itemPath);
      const isSymlink = linkInfo.isSymbolicLink();
      let targetPath: string | undefined;
      let status: ManagedItem["status"] = "active";
      let childNames: string[] = [];

      if (isSymlink) {
        try {
          targetPath = await realpath(itemPath);
          childNames = (await readdir(targetPath)).sort();
        } catch {
          const rawTarget = await readlink(itemPath).catch(() => undefined);
          targetPath = rawTarget ? (isAbsolute(rawTarget) ? rawTarget : resolve(root.path, rawTarget)) : undefined;
          status = "missing-target";
        }
      } else {
        const itemStat = await stat(itemPath);
        if (!itemStat.isDirectory()) continue;
        childNames = (await readdir(itemPath)).sort();
      }

      items.push({
        id: stableItemId([adapter.source, root.scope, itemPath]),
        source: adapter.source,
        type: adapter.detectType(itemPath, childNames),
        scope: root.scope,
        name: basename(itemPath),
        path: itemPath,
        isSymlink,
        targetPath,
        status
      });
    }
  }

  return { items, warnings };
}

export async function scanManagedItems(options: ScanOptions): Promise<ScanResult> {
  const adapters = [
    createCodexAdapter(options.cwd, options.homeDir, options.codexRoots),
    createClaudeAdapter(options.cwd, options.homeDir, options.claudeRoots)
  ];
  const results = await Promise.all(adapters.map(scanAdapter));
  return {
    items: results.flatMap((result) => result.items).sort((a, b) => a.name.localeCompare(b.name)),
    warnings: results.flatMap((result) => result.warnings)
  };
}
```

Modify `packages/core/src/index.ts`:

```ts
export * from "./scan.js";
export * from "./types.js";
```

- [ ] **Step 4: Run scan tests**

Run:

```bash
pnpm --filter @skillx/core test -- packages/core/test/scan.test.ts
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/core/src packages/core/test/scan.test.ts
git commit -m "feat(core): scan codex and claude items"
```

---

### Task 4: Inspect Details

**Files:**
- Create: `packages/core/src/inspect.ts`
- Modify: `packages/core/src/index.ts`
- Create: `packages/core/test/inspect.test.ts`

- [ ] **Step 1: Add failing inspect test**

Create `packages/core/test/inspect.test.ts`:

```ts
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { inspectManagedItem } from "../src/inspect.js";
import { scanManagedItems } from "../src/scan.js";
import { createFixtureRoot, writePlugin } from "./fixtures.js";

describe("inspectManagedItem", () => {
  it("loads skill document and manifest details", async () => {
    const fx = await createFixtureRoot();
    const codexUser = join(fx.homeDir, ".codex", "plugins");
    await writePlugin(codexUser, "publisher");
    const result = await scanManagedItems({
      cwd: fx.cwd,
      homeDir: fx.homeDir,
      codexRoots: [{ scope: "user", path: codexUser }],
      claudeRoots: []
    });

    const detail = await inspectManagedItem(result.items[0]);

    expect(detail.manifestPath).toContain("plugin.json");
    expect(detail.manifest).toEqual({ name: "publisher", version: "0.1.0" });
  });
});
```

- [ ] **Step 2: Run test to verify failure**

Run:

```bash
pnpm --filter @skillx/core test -- packages/core/test/inspect.test.ts
```

Expected: FAIL because `inspectManagedItem` is missing.

- [ ] **Step 3: Implement inspect**

Create `packages/core/src/inspect.ts`:

```ts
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
    summary: summarySource?.split("\n").slice(0, 8).join("\n")
  };
}
```

Modify `packages/core/src/index.ts`:

```ts
export * from "./inspect.js";
export * from "./scan.js";
export * from "./types.js";
```

- [ ] **Step 4: Run core tests**

Run:

```bash
pnpm --filter @skillx/core test
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/core/src packages/core/test/inspect.test.ts
git commit -m "feat(core): inspect managed item details"
```

---

### Task 5: Safe Trash And Restore

**Files:**
- Create: `packages/core/src/trash.ts`
- Modify: `packages/core/src/index.ts`
- Create: `packages/core/test/trash.test.ts`

- [ ] **Step 1: Write failing trash tests**

Create `packages/core/test/trash.test.ts`:

```ts
import { access, lstat, mkdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { scanManagedItems } from "../src/scan.js";
import { readTrashManifest, restoreManagedItem, trashManagedItem } from "../src/trash.js";
import { createFixtureRoot, writeSkill } from "./fixtures.js";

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
```

- [ ] **Step 2: Run tests to verify failure**

Run:

```bash
pnpm --filter @skillx/core test -- packages/core/test/trash.test.ts
```

Expected: FAIL because `../src/trash.js` does not exist.

- [ ] **Step 3: Implement safe trash**

Create `packages/core/src/trash.ts`:

```ts
import { access, mkdir, readFile, rename, writeFile } from "node:fs/promises";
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
  const trashedAt = (options.now ?? new Date()).toISOString();
  const trashId = `${stamp(options.now ?? new Date())}-${item.id}`;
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
  await writeFile(join(dirname(trashedPath), "trash-manifest.json"), JSON.stringify(manifest, null, 2), "utf8");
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
```

Modify `packages/core/src/index.ts`:

```ts
export * from "./inspect.js";
export * from "./scan.js";
export * from "./trash.js";
export * from "./types.js";
```

- [ ] **Step 4: Run trash tests**

Run:

```bash
pnpm --filter @skillx/core test -- packages/core/test/trash.test.ts
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/core/src packages/core/test/trash.test.ts
git commit -m "feat(core): safely trash and restore items"
```

---

### Task 6: CLI Commands

**Files:**
- Create: `packages/cli/src/index.ts`
- Create: `packages/cli/test/cli.test.ts`

- [ ] **Step 1: Write failing CLI smoke test**

Create `packages/cli/test/cli.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { createProgram } from "../src/index.js";

describe("skillx CLI", () => {
  it("registers expected commands", () => {
    const program = createProgram();
    expect(program.commands.map((command) => command.name()).sort()).toEqual(["inspect", "restore", "scan", "trash", "web"]);
  });
});
```

- [ ] **Step 2: Run test to verify failure**

Run:

```bash
pnpm --filter skillx test -- packages/cli/test/cli.test.ts
```

Expected: FAIL because `packages/cli/src/index.ts` does not exist.

- [ ] **Step 3: Implement CLI**

Create `packages/cli/src/index.ts`:

```ts
#!/usr/bin/env node
import { homedir } from "node:os";
import { join } from "node:path";
import { Command } from "commander";
import { inspectManagedItem, readTrashManifest, restoreManagedItem, scanManagedItems, trashManagedItem } from "@skillx/core";

export function createProgram() {
  const program = new Command();
  program.name("skillx").description("Manage AI skills and plugins").version("0.1.0");

  program
    .command("scan")
    .description("Scan Codex and Claude skills/plugins")
    .action(async () => {
      const result = await scanManagedItems({ cwd: process.cwd(), homeDir: homedir() });
      console.log(JSON.stringify(result, null, 2));
    });

  program
    .command("inspect")
    .argument("<item-id>")
    .description("Inspect an item from the current scan")
    .action(async (itemId: string) => {
      const result = await scanManagedItems({ cwd: process.cwd(), homeDir: homedir() });
      const item = result.items.find((candidate) => candidate.id === itemId);
      if (!item) throw new Error(`Item not found: ${itemId}`);
      console.log(JSON.stringify(await inspectManagedItem(item), null, 2));
    });

  program
    .command("trash")
    .argument("<item-id>")
    .description("Move an item to recoverable trash")
    .action(async (itemId: string) => {
      const result = await scanManagedItems({ cwd: process.cwd(), homeDir: homedir() });
      const item = result.items.find((candidate) => candidate.id === itemId);
      if (!item) throw new Error(`Item not found: ${itemId}`);
      const manifest = await trashManagedItem(item, { trashRoot: join(process.cwd(), ".skillx", "trash") });
      console.log(JSON.stringify(manifest, null, 2));
    });

  program.command("restore").argument("<trash-id>").description("Restore a trashed item").action(async (trashId: string) => {
    const trashRoot = join(process.cwd(), ".skillx", "trash");
    const manifest = await readTrashManifest(trashRoot, trashId);
    await restoreManagedItem(manifest);
    console.log(JSON.stringify({ restored: manifest.originalPath }, null, 2));
  });

  program.command("web").description("Start the local web UI").action(async () => {
    const { startServer } = await import("@skillx/web/server");
    const server = await startServer({ cwd: process.cwd(), homeDir: homedir(), port: 0 });
    console.log(`skillX web listening on http://127.0.0.1:${server.port}`);
  });

  return program;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await createProgram().parseAsync(process.argv);
}
```

- [ ] **Step 4: Run CLI test**

Run:

```bash
pnpm --filter skillx test -- packages/cli/test/cli.test.ts
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/cli
git commit -m "feat(cli): add skillx commands"
```

---

### Task 7: Local Web Server API

**Files:**
- Create: `apps/web/src/server.ts`
- Create: `apps/web/src/api.ts`
- Create: `apps/web/vite.config.ts`
- Create: `apps/web/index.html`

- [ ] **Step 1: Add web app shell files**

Create `apps/web/vite.config.ts`:

```ts
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  server: {
    host: "127.0.0.1"
  }
});
```

Create `apps/web/index.html`:

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>skillX</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

Create `apps/web/src/api.ts`:

```ts
import type { ManagedItem, ScanResult, TrashManifest } from "@skillx/core";

export async function fetchScan(): Promise<ScanResult> {
  const response = await fetch("/api/scan");
  if (!response.ok) throw new Error(await response.text());
  return response.json() as Promise<ScanResult>;
}

export async function fetchInspect(id: string): Promise<ManagedItem> {
  const response = await fetch(`/api/items/${id}`);
  if (!response.ok) throw new Error(await response.text());
  return response.json() as Promise<ManagedItem>;
}

export async function trashItem(id: string): Promise<TrashManifest> {
  const response = await fetch(`/api/items/${id}/trash`, { method: "POST" });
  if (!response.ok) throw new Error(await response.text());
  return response.json() as Promise<TrashManifest>;
}
```

- [ ] **Step 2: Implement Express server**

Create `apps/web/src/server.ts`:

```ts
import express from "express";
import { createServer } from "node:http";
import { join } from "node:path";
import { inspectManagedItem, scanManagedItems, trashManagedItem, type ScanOptions } from "@skillx/core";

export type ServerOptions = ScanOptions & {
  port: number;
};

export async function startServer(options: ServerOptions): Promise<{ port: number; close: () => Promise<void> }> {
  const app = express();
  app.use(express.json());

  app.get("/api/scan", async (_request, response, next) => {
    try {
      response.json(await scanManagedItems(options));
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/items/:id", async (request, response, next) => {
    try {
      const scan = await scanManagedItems(options);
      const item = scan.items.find((candidate) => candidate.id === request.params.id);
      if (!item) {
        response.status(404).send("Item not found");
        return;
      }
      response.json(await inspectManagedItem(item));
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/items/:id/trash", async (request, response, next) => {
    try {
      const scan = await scanManagedItems(options);
      const item = scan.items.find((candidate) => candidate.id === request.params.id);
      if (!item) {
        response.status(404).send("Item not found");
        return;
      }
      response.json(await trashManagedItem(item, { trashRoot: join(options.cwd, ".skillx", "trash") }));
    } catch (error) {
      next(error);
    }
  });

  const httpServer = createServer(app);
  await new Promise<void>((resolve) => httpServer.listen(options.port, "127.0.0.1", resolve));
  const address = httpServer.address();
  const port = typeof address === "object" && address ? address.port : options.port;
  return {
    port,
    close: () => new Promise((resolve, reject) => httpServer.close((error) => (error ? reject(error) : resolve())))
  };
}
```

- [ ] **Step 3: Verify web package builds**

Run:

```bash
pnpm --filter @skillx/web build
```

Expected: FAIL because React entry files do not exist. Task 8 creates those files and makes this command pass.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/server.ts apps/web/src/api.ts apps/web/vite.config.ts apps/web/index.html
git commit -m "feat(web): add local management api"
```

---

### Task 8: Split Master Detail UI

**Files:**
- Create: `apps/web/src/main.tsx`
- Create: `apps/web/src/App.tsx`
- Create: `apps/web/src/styles.css`

- [ ] **Step 1: Implement React entry**

Create `apps/web/src/main.tsx`:

```tsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.js";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
```

- [ ] **Step 2: Implement split master-detail UI**

Create `apps/web/src/App.tsx`:

```tsx
import { useEffect, useMemo, useState } from "react";
import type { ManagedItem, ScanWarning } from "@skillx/core";
import { fetchInspect, fetchScan, trashItem } from "./api.js";

type Filters = {
  query: string;
  source: string;
  scope: string;
  type: string;
  symlink: string;
  status: string;
};

const emptyFilters: Filters = { query: "", source: "", scope: "", type: "", symlink: "", status: "active" };

export function App() {
  const [items, setItems] = useState<ManagedItem[]>([]);
  const [warnings, setWarnings] = useState<ScanWarning[]>([]);
  const [filters, setFilters] = useState(emptyFilters);
  const [selected, setSelected] = useState<string[]>([]);
  const [details, setDetails] = useState<Record<string, ManagedItem>>({});
  const [error, setError] = useState<string>();

  async function refresh() {
    try {
      const result = await fetchScan();
      setItems(result.items);
      setWarnings(result.warnings);
      setError(undefined);
    } catch (scanError) {
      setError(scanError instanceof Error ? scanError.message : String(scanError));
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  const visible = useMemo(() => {
    return items.filter((item) => {
      if (filters.status && item.status !== filters.status) return false;
      if (filters.source && item.source !== filters.source) return false;
      if (filters.scope && item.scope !== filters.scope) return false;
      if (filters.type && item.type !== filters.type) return false;
      if (filters.symlink === "yes" && !item.isSymlink) return false;
      if (filters.symlink === "no" && item.isSymlink) return false;
      if (filters.query && !`${item.name} ${item.path}`.toLowerCase().includes(filters.query.toLowerCase())) return false;
      return true;
    });
  }, [filters, items]);

  async function toggleItem(item: ManagedItem) {
    const next = selected.includes(item.id) ? selected.filter((id) => id !== item.id) : [...selected.slice(-1), item.id];
    setSelected(next);
    if (!details[item.id]) {
      setDetails((current) => ({ ...current, [item.id]: item }));
      const detail = await fetchInspect(item.id);
      setDetails((current) => ({ ...current, [item.id]: detail }));
    }
  }

  async function trash(id: string) {
    const detail = details[id] ?? items.find((item) => item.id === id);
    if (!detail) return;
    const confirmed = window.confirm(`Move ${detail.name} to skillX trash?\n\n${detail.source} ${detail.scope}\n${detail.path}`);
    if (!confirmed) return;
    await trashItem(id);
    setSelected((current) => current.filter((candidate) => candidate !== id));
    await refresh();
  }

  return (
    <main className="app">
      <aside className="listPane">
        <header className="toolbar">
          <h1>skillX</h1>
          <button onClick={refresh}>Refresh</button>
        </header>
        {warnings.length > 0 ? <div className="warning">{warnings.length} scan warning(s)</div> : null}
        {error ? <div className="error">{error}</div> : null}
        <div className="filters">
          <input placeholder="Search name or path" value={filters.query} onChange={(event) => setFilters({ ...filters, query: event.target.value })} />
          <select value={filters.source} onChange={(event) => setFilters({ ...filters, source: event.target.value })}>
            <option value="">All sources</option>
            <option value="codex">Codex</option>
            <option value="claude">Claude</option>
            <option value="gemini">Gemini</option>
          </select>
          <select value={filters.scope} onChange={(event) => setFilters({ ...filters, scope: event.target.value })}>
            <option value="">All scopes</option>
            <option value="global">Global</option>
            <option value="user">User</option>
            <option value="project">Project</option>
            <option value="unknown">Unknown</option>
          </select>
          <select value={filters.type} onChange={(event) => setFilters({ ...filters, type: event.target.value })}>
            <option value="">All types</option>
            <option value="skill">Skill</option>
            <option value="plugin">Plugin</option>
          </select>
          <select value={filters.symlink} onChange={(event) => setFilters({ ...filters, symlink: event.target.value })}>
            <option value="">Symlink: any</option>
            <option value="yes">Symlink: yes</option>
            <option value="no">Symlink: no</option>
          </select>
          <select value={filters.status} onChange={(event) => setFilters({ ...filters, status: event.target.value })}>
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="trashed">Trashed</option>
            <option value="missing-target">Missing target</option>
            <option value="invalid">Invalid</option>
          </select>
        </div>
        <div className="items">
          {visible.map((item) => (
            <button className={selected.includes(item.id) ? "item selected" : "item"} key={item.id} onClick={() => void toggleItem(item)}>
              <strong>{item.name}</strong>
              <span>{item.source} / {item.type} / {item.scope}</span>
              <small>{item.isSymlink ? "symlink" : "direct"} · {item.path}</small>
            </button>
          ))}
        </div>
      </aside>
      <section className={selected.length === 2 ? "detailPane two" : "detailPane"}>
        {selected.length === 0 ? <div className="empty">Select one or two items.</div> : null}
        {selected.map((id) => {
          const detail = details[id];
          if (!detail) return null;
          return (
            <article className="detail" key={id}>
              <header>
                <h2>{detail.name}</h2>
                <button onClick={() => void trash(id)}>Trash</button>
              </header>
              <dl>
                <dt>Source</dt><dd>{detail.source}</dd>
                <dt>Type</dt><dd>{detail.type}</dd>
                <dt>Scope</dt><dd>{detail.scope}</dd>
                <dt>Status</dt><dd>{detail.status}</dd>
                <dt>Path</dt><dd>{detail.path}</dd>
                <dt>Symlink</dt><dd>{detail.isSymlink ? `Yes -> ${detail.targetPath ?? "missing target"}` : "No"}</dd>
              </dl>
              {detail.summary ? <pre>{detail.summary}</pre> : null}
              {detail.manifest ? <pre>{JSON.stringify(detail.manifest, null, 2)}</pre> : null}
            </article>
          );
        })}
      </section>
    </main>
  );
}
```

- [ ] **Step 3: Add styling**

Create `apps/web/src/styles.css`:

```css
* {
  box-sizing: border-box;
}

body {
  margin: 0;
  font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  color: #172026;
  background: #f6f7f8;
}

button,
input,
select {
  font: inherit;
}

.app {
  display: grid;
  grid-template-columns: minmax(360px, 42%) 1fr;
  min-height: 100vh;
}

.listPane {
  border-right: 1px solid #d9dee3;
  background: #ffffff;
  padding: 16px;
  overflow: auto;
}

.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

h1,
h2 {
  margin: 0;
}

.filters {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin: 16px 0;
}

.filters input {
  grid-column: 1 / -1;
}

.filters input,
.filters select,
.toolbar button,
.detail button {
  border: 1px solid #bac4ce;
  border-radius: 6px;
  padding: 8px 10px;
  background: #ffffff;
}

.items {
  display: grid;
  gap: 8px;
}

.item {
  display: grid;
  gap: 4px;
  width: 100%;
  text-align: left;
  border: 1px solid #d9dee3;
  border-radius: 6px;
  padding: 10px;
  background: #ffffff;
}

.item.selected {
  border-color: #276ef1;
  background: #eef4ff;
}

.item span,
.item small {
  color: #52616f;
}

.detailPane {
  display: grid;
  grid-template-columns: 1fr;
  gap: 16px;
  padding: 16px;
  overflow: auto;
}

.detailPane.two {
  grid-template-columns: 1fr 1fr;
}

.detail,
.empty,
.warning,
.error {
  border: 1px solid #d9dee3;
  border-radius: 8px;
  background: #ffffff;
  padding: 16px;
}

.detail header {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}

dl {
  display: grid;
  grid-template-columns: 90px 1fr;
  gap: 8px;
}

dt {
  color: #52616f;
}

dd {
  margin: 0;
  overflow-wrap: anywhere;
}

pre {
  max-height: 280px;
  overflow: auto;
  padding: 12px;
  background: #f0f3f5;
  border-radius: 6px;
}

.warning {
  border-color: #d7a500;
  background: #fff8db;
}

.error {
  border-color: #cc3340;
  background: #fff0f0;
}
```

- [ ] **Step 4: Verify web build**

Run:

```bash
pnpm --filter @skillx/web build
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/main.tsx apps/web/src/App.tsx apps/web/src/styles.css
git commit -m "feat(web): add split detail manager ui"
```

---

### Task 9: Web E2E Smoke Test

**Files:**
- Create: `playwright.config.ts`
- Create: `apps/web/test/app.spec.ts`

- [ ] **Step 1: Add Playwright config**

Create `playwright.config.ts`:

```ts
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "apps/web/test",
  use: {
    baseURL: "http://127.0.0.1:5173",
    trace: "on-first-retry"
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] }
    }
  ],
  webServer: {
    command: "pnpm --filter @skillx/web dev",
    url: "http://127.0.0.1:5173",
    reuseExistingServer: true
  }
});
```

- [ ] **Step 2: Add E2E test**

Create `apps/web/test/app.spec.ts`:

```ts
import { test, expect } from "@playwright/test";

test("renders skillX split manager shell", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "skillX" })).toBeVisible();
  await expect(page.getByPlaceholder("Search name or path")).toBeVisible();
  await expect(page.getByText("Select one or two items.")).toBeVisible();
});
```

- [ ] **Step 3: Run E2E test**

Run:

```bash
pnpm web:e2e
```

Expected: PASS.

- [ ] **Step 4: Run full verification**

Run:

```bash
pnpm lint && pnpm test && pnpm build
```

Expected: all commands exit with code 0.

- [ ] **Step 5: Commit**

```bash
git add playwright.config.ts apps/web/test/app.spec.ts
git commit -m "test(web): cover manager shell"
```

---

## Self-Review

Spec coverage:

- Codex and Claude listing: Task 3.
- Source, type, scope, path, symlink state in the model and list: Tasks 2, 3, and 8.
- Symlink target detection and missing target status: Task 3.
- Detail inspection: Task 4 and Task 8.
- Up to two side-by-side details: Task 8.
- Safe trash and restore: Task 5.
- CLI-first open source surface: Task 6.
- Local web UI: Tasks 7 and 8.
- Tests for core risk areas and UI smoke: Tasks 3, 5, 6, and 9.

Placeholder scan:

- No deferred implementation placeholders remain in the plan. Gemini is intentionally a source type only in this first version, matching the approved non-goal.
