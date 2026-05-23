import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { inspectManagedItem } from "../src/inspect.js";
import { scanManagedItems } from "../src/scan.js";
import { createFixtureRoot, writePlugin } from "./fixtures.ts";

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
