<div align="center">

# skillx-map

### A unified manager for your AI coding-assistant skills and plugins

Scan, inspect, and safely clean up the skills and plugins scattered across
**Claude Code**, **Codex**, and **Gemini** — from one CLI or a local web UI.

[![npm version](https://img.shields.io/npm/v/skillx-map?logo=npm&color=cb3837&label=skillx-map)](https://www.npmjs.com/package/skillx-map)
[![npm downloads](https://img.shields.io/npm/dm/skillx-map?logo=npm&color=cb3837)](https://www.npmjs.com/package/skillx-map)
[![License: MIT](https://img.shields.io/badge/License-MIT-6366f1.svg)](LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D20-3c873a.svg?logo=node.js&logoColor=white)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6.svg?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React 19](https://img.shields.io/badge/React-19-61dafb.svg?logo=react&logoColor=black)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-6-646cff.svg?logo=vite&logoColor=white)](https://vite.dev)
[![pnpm workspace](https://img.shields.io/badge/pnpm-workspace-f69220.svg?logo=pnpm&logoColor=white)](https://pnpm.io)

<br/>

**English** · [한국어](README.ko.md)

<br/>

<img src="docs/assets/web-ui.png" alt="skillx-map web UI — grouped skill tree with a full detail and markdown pane" width="900" />

<sub>The local web UI: browse every skill as a grouped tree, inspect metadata and rendered markdown, and trash items recoverably.</sub>

</div>

---

## Why skillx-map?

As you install skills and plugins across **Claude Code**, **Codex**, and **Gemini**,
they pile up in hidden folders (`~/.claude/skills`, `~/.codex/plugins`,
`.gemini/config/skills`, …). Some are symlinks into shared plugin bundles,
some are duplicates, some point at targets that no longer exist. It becomes
hard to answer a simple question: **what do I actually have installed, and
what is safe to remove?**

skillx-map answers that. It scans every known location, classifies each item,
flags problems, and lets you move anything to a recoverable trash — never a
hard delete.

> **Local-first and safe by design.** The web server binds to `127.0.0.1` only and
> every removal is reversible. skillx-map never phones home and never hard-deletes.

---

## Features

- **Cross-platform scan** — Claude Code, Codex, and Gemini in a single pass
- **Skill and plugin awareness** — understands both item types and their scopes
  (`user` vs `project`)
- **Symlink-group detection** — recognizes items linked from shared plugin
  bundles vs. independent installs
- **Health flags** — surfaces `missing-target`, `invalid`, and duplicate items
- **Rich inspection** — reads manifests, READMEs, and summaries per item
- **Recoverable trash** — `trash` moves items into `.skillx/trash`; `restore`
  brings them back, byte-for-byte
- **Two front ends** — a scriptable CLI and a local React web UI over the
  same core engine
- **Fully typed and tested** — zero-dependency core, strict TypeScript, Vitest +
  Playwright

---

## Architecture

A small, layered **pnpm monorepo**. All logic lives in a zero-dependency `core`;
the CLI and web app are thin front ends over it.

```mermaid
flowchart TD
    subgraph Frontends
      CLI["skillx-map CLI<br/><i>commander</i>"]
      WEB["Web UI<br/><i>React 19 + Vite</i>"]
    end
    subgraph Server
      API["Express API<br/><i>127.0.0.1 only</i>"]
    end
    CORE["@skillx-map/core<br/><i>scan · inspect · trash · restore</i><br/>zero dependencies"]
    subgraph Adapters
      C1["Claude"]
      C2["Codex"]
      C3["Gemini"]
    end
    FS[("Local filesystem<br/>~/.claude · ~/.codex · .gemini")]

    CLI --> CORE
    WEB -->|fetch /api| API --> CORE
    CORE --> C1 & C2 & C3 --> FS
```

### Monorepo layout

```
skillx-map/
├── packages/
│   ├── core/          # @skillx-map/core — scan/inspect/trash engine (no deps)
│   │   └── src/adapters/   # claude.ts · codex.ts · gemini.ts
│   └── cli/           # skillx-map — commander CLI (bin: skillx-map, skillx)
└── apps/
    └── web/           # @skillx-map/web — Express API + React 19 SPA
```

---

## Quick start

> Requires **Node ≥ 20**.

Install the published CLI globally and scan right away:

```bash
npm i -g skillx-map
skillx-map scan
```

Prefer to run from source? Clone the workspace (needs **pnpm 9**):

```bash
# 1. Clone & install
git clone https://github.com/kanziman/skillx-map.git
cd skillx-map
pnpm install

# 2. Build all packages
pnpm -r build

# 3. Run the CLI straight from the workspace
node packages/cli/dist/index.js scan
```

### Launch the web UI

```bash
skillx-map web            # or: node packages/cli/dist/index.js web
# ▸ skillX web listening on http://127.0.0.1:3000
```

Open the URL and browse your skills as a grouped tree, read each item's markdown,
and trash anything you no longer need — all backed by the same core engine.

---

## CLI reference

| Command | Argument | Description |
| --- | --- | --- |
| `scan` | — | Scan all platforms and print a JSON report of every managed item |
| `inspect` | `<item-id>` | Show full detail (manifest, README, summary) for one item |
| `trash` | `<item-id>` | Move an item to the recoverable trash (`.skillx/trash`) |
| `restore` | `<trash-id>` | Restore a previously trashed item to its original path |
| `web` | `--port <n>` | Start the local web UI (default port `3000`) |

Item IDs come from `scan` output. Example workflow:

```bash
skillx-map scan                     # find the id of what you want to remove
skillx-map inspect <item-id>        # double-check before removing
skillx-map trash   <item-id>        # → prints a trashId
skillx-map restore <trash-id>       # changed your mind? bring it back
```

---

## How scanning works

Each adapter knows the conventional locations for its platform and both the
**user** (home) and **project** (cwd) scopes:

| Platform | User scope | Project scope |
| --- | --- | --- |
| **Claude Code** | `~/.claude/skills`, `~/.claude/plugins` | `.claude/skills`, `.claude/plugins` |
| **Codex** | `~/.codex/skills`, `~/.codex/plugins` | `.codex/skills`, `.codex/plugins` |
| **Gemini** | `~/.gemini/config/skills`, `~/.gemini/config/plugins` | `.agents/skills`, `.agents/plugins` |

Every discovered entry is normalized into a typed `ManagedItem`:

```ts
type ManagedItem = {
  id: string;
  source: "claude" | "codex" | "gemini";
  type: "skill" | "plugin";
  scope: "global" | "user" | "project" | "unknown";
  status: "active" | "trashed" | "missing-target" | "invalid";
  origin?: "plugin" | "symlink_group" | "independent";
  isSymlink: boolean;
  isDuplicate?: boolean;
  // …name, path, targetPath, summary, manifest, readmePath, updatedAt
};
```

```mermaid
sequenceDiagram
    participant U as You
    participant CLI as skillx-map
    participant Core as core.scan
    participant FS as Filesystem
    U->>CLI: skillx-map scan
    CLI->>Core: scanManagedItems({ cwd, homeDir })
    Core->>FS: walk Claude · Codex · Gemini roots
    FS-->>Core: entries (+ symlink targets)
    Core-->>CLI: { items[], warnings[] }
    CLI-->>U: JSON report
```

---

## Web UI

The `web` command serves a single-page React app from the same Express process
that exposes the API (`GET /api/scan`, `GET /api/items/:id`,
`POST /api/items/:id/trash`, `GET /api/projects`):

- **Project switcher** — point the scanner at any project directory
- **Grouped tree** — items organized by platform → group → item, with single-lane
  guide lines for clear hierarchy
- **Markdown view** — render an item's README/summary inline
- **Warnings panel** — surfaces broken symlinks and invalid items
- **One-click trash** — with the same recoverable semantics as the CLI

---

## Tech stack

| Layer | Choice |
| --- | --- |
| Language | TypeScript (strict, ESM) |
| Core | Zero runtime dependencies |
| CLI | [commander](https://github.com/tj/commander.js) |
| Server | [Express 5](https://expressjs.com) (localhost-bound) |
| UI | [React 19](https://react.dev) + [Vite 6](https://vite.dev) + react-markdown |
| Tooling | pnpm workspaces · Vitest (unit) · Playwright (e2e) |

---

## Development

```bash
pnpm install          # install workspace deps
pnpm -r build         # build core → web → cli
pnpm test             # Vitest unit tests
pnpm web:e2e          # Playwright end-to-end (chromium)
pnpm lint             # tsc type-check across the workspace

# Live web dev (Vite dev server + API proxy)
pnpm --filter @skillx-map/web dev
```

---

## Safety notes

- The web server **only** binds to `127.0.0.1` — it is a local admin tool, never
  meant to be hosted publicly (its trash endpoint mutates the local filesystem).
- `trash` is **non-destructive**: items are moved into `.skillx/trash` with a
  manifest and can be `restore`d at any time.

---

## License

[MIT](LICENSE) © [kanziman](https://github.com/kanziman)
