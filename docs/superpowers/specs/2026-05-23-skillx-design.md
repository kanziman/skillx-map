# skillx-map Design

Date: 2026-05-23

## Summary

skillx-map is a CLI-first local web app for managing AI platform skills and plugins. The first version supports real scanning for Codex and Claude, with Gemini reserved for a later adapter. Users can inspect installed skills and plugins, see where each item came from, identify its storage scope, detect symlinks, open detailed content, compare up to two items side by side, and safely move items to a recoverable trash area.

The project is designed for open source distribution. Core file-system behavior lives in a reusable package and CLI, while the browser UI runs locally through the CLI.

## Goals

- List skills and plugins from Codex and Claude.
- Always show each item's source, type, scope, path, and symlink status.
- Show whether a symlink target exists, and never delete the symlink target when trashing the symlink.
- Let users open detailed information for an item.
- Let users compare up to two item details side by side.
- Provide safe deletion by moving items into a recoverable trash area.
- Keep core scanning and deletion behavior testable outside the UI.

## Non-Goals

- Gemini scanning in the first implementation.
- Cloud sync, accounts, or shared team management.
- Marketplace publishing.
- Permanent deletion as a default feature.
- Electron or Tauri packaging in the first implementation.

## Architecture

skillx-map has three layers.

### `@skillx/core`

`@skillx/core` owns platform scanning, item normalization, detail loading, safe trash, and restore behavior. It exposes platform-neutral APIs that can be called by the CLI and local web server.

Platform support uses adapters. The first version implements real `codex` and `claude` adapters. The shared model includes `gemini` as a future source so UI filters and type contracts do not need to be redesigned later.

### `skillx` CLI

The CLI is the primary open source entry point. It should support:

- `skillx scan`
- `skillx inspect <item-id>`
- `skillx trash <item-id>`
- `skillx restore <trash-id>`
- `skillx web`

The CLI gives users a usable tool without the browser UI and gives the project a stable surface for automated tests.

### Local Web UI

`skillx web` starts a local server and opens or serves a browser UI. The UI uses a split master-detail layout: a dense list on the left and one or two detail panels on the right.

The UI does not perform file-system operations directly. It calls local server endpoints backed by `@skillx/core`.

## Data Model

The core item model is `ManagedItem`.

```ts
type ManagedItem = {
  id: string;
  source: "codex" | "claude" | "gemini";
  type: "skill" | "plugin";
  scope: "global" | "user" | "project" | "unknown";
  name: string;
  path: string;
  isSymlink: boolean;
  targetPath?: string;
  status: "active" | "trashed" | "missing-target" | "invalid";
  summary?: string;
  manifestPath?: string;
  manifest?: unknown;
  readmePath?: string;
  updatedAt?: string;
};
```

The list view must always expose `name`, `source`, `type`, `scope`, `path`, and `isSymlink`.

Scope is determined from the discovery location:

- `global`: a system-level or shared configuration location.
- `user`: a user home configuration location.
- `project`: a location inside the current project.
- `unknown`: a discovered location that does not match a known scope rule.

## Core UX

The primary screen uses a split master-detail layout.

The left pane contains:

- Search input.
- Filters for `source`, `type`, `scope`, `symlink`, and `status`.
- A list where each row shows `name`, `source`, `type`, `scope`, `symlink`, and `path`.
- Selection state for up to two items.

The right pane contains:

- One full-width detail panel when one item is selected.
- Two equal-width detail panels when two items are selected.
- Metadata, manifest content, README or skill document summary, actual path, symlink target, and status diagnostics.
- Item actions: `Trash`, `Restore`, `Reveal Path`, and `Copy Path`.

Trashed items are hidden by default and visible through a `status=trashed` filter.

## Safe Trash And Restore

Trash is a move operation, not permanent deletion.

When a user trashes an item:

1. The UI shows a confirmation modal with item name, source, scope, path, and symlink status.
2. `@skillx/core` verifies the item still matches the scanned path before moving it.
3. The item is moved to `.skillx/trash/<timestamp>-<item-id>/`.
4. A trash manifest is written with original path, source, scope, type, symlink information, target path, and trash time.

For symlink items, only the symlink itself is moved into trash. The symlink target is never moved.

Restore moves the trashed item back to its original path only if that path is empty. If the original path already exists, restore must not overwrite it automatically. The user should be shown a conflict and can choose a different restore path or cancel.

## Error Handling

Scanning should be resilient.

- Permission errors become scan warnings, not fatal failures.
- Manifest parse errors mark the item as `invalid` and surface the parse error in the detail panel.
- Symlinks with missing targets are marked `missing-target`.
- Delete and restore failures are shown in both the relevant detail panel and a transient UI notification.
- Scan warnings are accessible from a top-level warning banner.

## Testing Strategy

Testing should focus on `@skillx/core` first.

- Fixture directories should model realistic Codex and Claude skill/plugin layouts.
- Scan tests should verify `source`, `scope`, `type`, `isSymlink`, `targetPath`, and `status`.
- Safe trash tests should use temporary directories and verify the item is moved into trash with a manifest.
- Symlink trash tests should verify only the link is moved and the target remains in place.
- Restore tests should cover successful restore, original-path conflict, and missing-target states.
- UI tests should cover list rendering, selecting two details, trash confirmation, and post-trash status refresh.

## Implementation Notes

The first implementation should avoid packaging complexity. A practical starting point is a TypeScript workspace with a core package, CLI package, and web app package. The exact framework can be chosen during implementation planning, but file-system behavior must remain in `@skillx/core` rather than the UI.

The project should treat deletion behavior as the highest-risk area. It should be implemented through tested core APIs before being exposed in the UI.
