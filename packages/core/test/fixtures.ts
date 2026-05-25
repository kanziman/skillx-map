import { mkdir, symlink, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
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

export async function writePluginManifest(
  pluginsRoot: string,
  entries: Record<string, string>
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
