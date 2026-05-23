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
