import express from "express";
import { createServer } from "node:http";
import { existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { inspectManagedItem, scanManagedItems, trashManagedItem, type ScanOptions } from "@skillx-map/core";

export type ServerOptions = ScanOptions & {
  port: number;
};

export async function startServer(options: ServerOptions): Promise<{ port: number; close: () => Promise<void> }> {
  const app = express();
  app.use(express.json());

  app.get("/api/projects", async (request, response, next) => {
    try {
      const parentPath = typeof request.query.parent === "string" ? request.query.parent : dirname(options.cwd);
      let entries;
      try {
        entries = await readdir(parentPath, { withFileTypes: true });
      } catch (err) {
        response.status(400).send(`Unable to read parent directory: ${err instanceof Error ? err.message : String(err)}`);
        return;
      }

      const projects = [];
      for (const entry of entries) {
        if (!entry.isDirectory()) continue;
        if (entry.name.startsWith(".") || entry.name === "node_modules") continue;

        const projectPath = join(parentPath, entry.name);
        let hasSkills = false;
        try {
          const subentries = await readdir(projectPath);
          hasSkills = subentries.includes(".claude") || subentries.includes(".codex");
        } catch {
          // ignore
        }

        projects.push({
          name: entry.name,
          path: projectPath,
          hasSkills
        });
      }

      projects.sort((a, b) => {
        if (a.hasSkills && !b.hasSkills) return -1;
        if (!a.hasSkills && b.hasSkills) return 1;
        return a.name.localeCompare(b.name);
      });

      response.json({
        parentPath,
        projects
      });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/scan", async (request, response, next) => {
    try {
      const targetCwd = typeof request.query.cwd === "string" ? request.query.cwd : options.cwd;
      response.json(await scanManagedItems({ ...options, cwd: targetCwd }));
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/items/:id", async (request, response, next) => {
    try {
      const targetCwd = typeof request.query.cwd === "string" ? request.query.cwd : options.cwd;
      const scan = await scanManagedItems({ ...options, cwd: targetCwd });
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
      const targetCwd = typeof request.query.cwd === "string" ? request.query.cwd : options.cwd;
      const scan = await scanManagedItems({ ...options, cwd: targetCwd });
      const item = scan.items.find((candidate) => candidate.id === request.params.id);
      if (!item) {
        response.status(404).send("Item not found");
        return;
      }
      response.json(await trashManagedItem(item, { trashRoot: join(targetCwd, ".skillx", "trash") }));
    } catch (error) {
      next(error);
    }
  });

  // Serve the built React SPA in production. The compiled server lives at
  // dist/src/server.js, and `vite build` emits index.html + assets/ into dist/,
  // so the client root is one directory up from this module.
  const clientDir = join(dirname(fileURLToPath(import.meta.url)), "..");
  if (existsSync(join(clientDir, "index.html"))) {
    app.use(express.static(clientDir));
    // SPA fallback: any non-API GET returns index.html so client routing works.
    app.use((request, response, next) => {
      if (request.method !== "GET" || request.path.startsWith("/api/")) {
        next();
        return;
      }
      response.sendFile(join(clientDir, "index.html"));
    });
  }

  app.use((err: unknown, _request: express.Request, response: express.Response, _next: express.NextFunction) => {
    const message = err instanceof Error ? err.message : String(err);
    response.status(500).json({ error: message });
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
