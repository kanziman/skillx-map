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
