#!/usr/bin/env node
import { realpathSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Command } from "commander";
import { inspectManagedItem, readTrashManifest, restoreManagedItem, scanManagedItems, trashManagedItem } from "@skillx-map/core";

function trashRoot() {
  return join(process.cwd(), ".skillx", "trash");
}

export function createProgram() {
  const program = new Command();
  program.name("skillx-map").description("Manage AI skills and plugins").version("0.1.0");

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
      if (!item) {
        program.error(`Item not found: ${itemId}. Run 'skillx-map scan' to list available item IDs.`);
        return;
      }
      console.log(JSON.stringify(await inspectManagedItem(item), null, 2));
    });

  program
    .command("trash")
    .argument("<item-id>")
    .description("Move an item to recoverable trash")
    .action(async (itemId: string) => {
      const result = await scanManagedItems({ cwd: process.cwd(), homeDir: homedir() });
      const item = result.items.find((candidate) => candidate.id === itemId);
      if (!item) {
        program.error(`Item not found: ${itemId}. Run 'skillx-map scan' to list available item IDs.`);
        return;
      }
      const manifest = await trashManagedItem(item, { trashRoot: trashRoot() });
      console.log(JSON.stringify(manifest, null, 2));
    });

  program
    .command("restore")
    .argument("<trash-id>")
    .description("Restore a trashed item")
    .action(async (trashId: string) => {
      const manifest = await readTrashManifest(trashRoot(), trashId);
      await restoreManagedItem(manifest);
      console.log(JSON.stringify({ restored: manifest.originalPath }, null, 2));
    });

  program
    .command("web")
    .description("Start the local web UI")
    .option("-p, --port <number>", "Port to listen on", "3000")
    .action(async (opts: { port: string }) => {
      const { startServer } = await import("@skillx-map/web/server");
      const server = await startServer({ cwd: process.cwd(), homeDir: homedir(), port: Number(opts.port) });
      console.log(`skillX web listening on http://127.0.0.1:${server.port}`);
    });

  return program;
}

if (process.argv[1]) {
  try {
    const nodePath = realpathSync(process.argv[1]);
    const modulePath = fileURLToPath(import.meta.url);
    if (nodePath === modulePath) {
      await createProgram().parseAsync(process.argv);
    }
  } catch {
    // ignore
  }
}
