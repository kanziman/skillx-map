# 🌐 @skillx-map/web

> Local Express API server and React web UI dashboard for **skillx-map** — managing AI coding-assistant skills and plugins.

This package provides a modern, responsive web dashboard built with React 19 and Vite 6, backed by a local Express API server. It communicates with `@skillx-map/core` to perform operations on the local file system.

---

## 📦 Installation

Add to your dependencies:

```bash
pnpm add @skillx-map/web
# or
npm install @skillx-map/web
```

---

## ⚙️ How It Works

### Start the local Express server programmatically

You can start the Express dashboard server directly from Node:

```typescript
import { startServer } from '@skillx-map/web/server';
import os from 'node:os';

const server = await startServer({
  cwd: process.cwd(),
  homeDir: os.homedir(),
  port: 3000
});

console.log(`Server listening on http://127.0.0.1:${server.port}`);
```

### Local API Endpoints

The Express server exposes the following endpoints (bound to `127.0.0.1` for local safety):

- `GET /api/projects`: Scans subdirectories under a parent path, listing potential projects and highlighting those containing `.claude` or `.codex` profiles.
- `GET /api/scan`: Invokes core scanning, taking an optional `cwd` query parameter to query skills in a specific project scope.
- `GET /api/items/:id`: Inspects details (YAML frontmatter config, README, manifest) of a specific skill.
- `POST /api/items/:id/trash`: Moves a skill to the recoverable `.skillx/trash` folder.

---

## 🖥️ Web UI Dashboard Features

- **Project Swapping**: Interactively switch the active directory scope from the web UI to inspect skills in other directories.
- **Tree Filtering & Grouping**: Group skills by source, scope, type, or parent plugin pack. Fast inline text-search is fully supported.
- **Inline Markdown View**: Reads and renders the `SKILL.md`/`README.md` contents of your skills inside the dashboard.
- **One-click Trash**: Trash redundant or broken files safely, with recovery pointers stored in local metadata.

---

## 🔗 Links

- **Repository**: [GitHub - kanziman/skillx-map](https://github.com/kanziman/skillx-map)
- **Main CLI**: [`skillx-map`](https://www.npmjs.com/package/skillx-map)
- **Core Library**: [`@skillx-map/core`](https://www.npmjs.com/package/@skillx-map/core)
