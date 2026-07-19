# 🖥️ skillx-map

> The official CLI interface for **skillx-map** — a unified manager for your AI coding-assistant **skills** & **plugins**.

Scan, inspect, and safely clean up the skills and plugins scattered across **Claude Code**, **Codex**, and **Gemini (Agents)** from the terminal. It also serves a local web UI dashboard to manage everything in the browser.

---

## 🚀 Installation

Install globally via `npm` or `pnpm`:

```bash
npm install -g skillx-map
# or
pnpm add -g skillx-map
```

---

## 🧭 CLI Reference

```bash
skillx-map <command> [options]
# (also aliases to `skillx <command>`)
```

### Commands

| Command | Argument | Description |
| --- | --- | --- |
| `scan` | — | Scan all platforms and print a JSON report of every managed item |
| `inspect` | `<item-id>` | Show full details (manifest, README, summary) for one item |
| `trash` | `<item-id>` | Move an item to the recoverable trash (`.skillx/trash`) |
| `restore` | `<trash-id>` | Restore a previously trashed item to its original path |
| `web` | `--port <n>` | Start the local web UI (default port `3000`) |

### Example Workflow

```bash
# 1. Scan your environment
skillx-map scan

# 2. Inspect a specific skill by ID (found in scan output)
skillx-map inspect <item-id>

# 3. Safely move the skill to the recoverable trash
skillx-map trash <item-id>

# 4. If you change your mind, restore it using the trash ID printed in the previous step
skillx-map restore <trash-id>
```

### Launch the Web UI

To open a local web dashboard to manage your skills visually:

```bash
skillx-map web
# ▸ skillX web listening on http://127.0.0.1:3000
```

---

## 🛡️ Safety & Local-First

- **Non-destructive**: The `trash` command never performs a hard-delete. It moves your skills and plugins into `.skillx/trash` alongside a `trash-manifest.json` metadata backup, letting you restore them byte-for-byte at any time.
- **Local-first**: The web API server binds solely to `127.0.0.1` to ensure no outside network can read your local filesystem or trigger deletion.

---

## 🔗 Links

- **Repository**: [GitHub - kanziman/skillx-map](https://github.com/kanziman/skillx-map)
- **Core Library**: [`@skillx-map/core`](https://www.npmjs.com/package/@skillx-map/core)
- **Web App**: [`@skillx-map/web`](https://www.npmjs.com/package/@skillx-map/web)
