# skillX Grouped Tree Design

Date: 2026-05-25

## Summary

This design improves the skillX web UI by replacing the flat item list with a grouped, collapsible section structure. Items are organized into three root sections (User Skills, User Plugins, Project Skills) with framework-level sub-groups auto-detected from SKILL.md symlink targets. A companion scan policy document (`docs/scan-policy.md`) captures all filtering and grouping rules as a standalone reference.

## Goals

- Eliminate noise items (cache, data, marketplaces directories) from the list.
- Group items by install location (user skills, user plugins, project skills).
- Auto-detect framework sub-groups (e.g. gstack) from SKILL.md symlink targets.
- Detect and badge duplicate skill names across scopes.
- Preserve all existing functionality: search, filters, detail panel, two-item comparison, Trash.
- Document scan/filter/grouping rules in a separate policy file independent of implementation.

## Non-Goals

- Recursive scanning into framework source directories (e.g. `gstack/browse/`).
- Showing framework repo directories as standalone items.
- Tab-based or dual-mode (tree + list toggle) UI.
- Changing the right-side detail panel or Trash behavior.

## Data Model Changes

Two fields added to `ManagedItem` in `@skillx/core`:

```ts
type ManagedItem = {
  // ... existing fields ...
  group?: string;        // framework group name, e.g. "gstack"
  isDuplicate?: boolean; // true when another item with the same name exists in a different scope
};
```

`group` is determined during scanning. `isDuplicate` is computed as a post-scan pass over the full items array.

## Scan Policy

The full rules are documented in `docs/scan-policy.md`. Summary:

### Validity Rules

| Location | Valid when |
|---|---|
| `~/.claude/skills/<name>/` | `SKILL.md` file exists inside the directory |
| `~/.claude/plugins/<name>/` | entry exists in `installed_plugins.json` **AND** `SKILL.md` exists |
| `./.claude/skills/<name>/` | `SKILL.md` file exists inside the directory |

### Group Detection

When a skill directory is not itself a symlink, inspect its `SKILL.md` file:

1. If `SKILL.md` is a symlink, read its target path.
2. If the target matches the pattern `<skills_root>/<framework>/<skill>/SKILL.md`, set `group = <framework>`.
3. If `SKILL.md` is a regular file, `group` is undefined (standalone skill).

### Framework Directory Suppression

A directory under the scan root is suppressed from the item list when it is an ancestor of any other item's SKILL.md symlink target. It is used only as the group label, not as a selectable item.

Example: `~/.claude/skills/gstack/` is suppressed because `browse/SKILL.md` resolves to `~/.claude/skills/gstack/browse/SKILL.md` — making `gstack/` an ancestor of that target.

### Duplicate Detection

After scanning, group all items by `name`. Any item whose name appears in more than one distinct scope gets `isDuplicate = true`.

### Noise Filtering

Directories under `~/.claude/plugins/` that are not listed in `installed_plugins.json` are skipped before any further inspection. This eliminates `cache/`, `data/`, `marketplaces/`, and any other infrastructure directories without requiring a hardcoded exclusion list.

## UI Layout

The left pane is reorganized into three collapsible sections. All existing filter controls and the detail panel remain unchanged.

```
SKILLX                                           ↻

🔍 Search name or path
[source ▾] [scope ▾] [type ▾] [status ▾]

▾ USER SKILLS (75)
  ├── autoresearch
  ├── brainstorming
  ├─▾ gstack (22)              ← auto-detected framework group
  │   ├── autoplan
  │   ├── browse
  │   ├── qa
  │   └── ship …
  └── writing-plans

▾ USER PLUGINS (3)
  ├── plugin-alpha
  └── plugin-beta

▾ PROJECT SKILLS (2)
  ├── my-local-skill
  └── qa ⚠                     ← isDuplicate=true
```

### Interaction Rules

- Section header click → toggle expand/collapse. No change to detail panel.
- Framework group click (e.g. `▾ gstack`) → toggle expand/collapse. No change to detail panel.
- Individual skill click → show detail in right panel. Up to two items selected simultaneously (existing behavior).
- Search → hide non-matching items. Parent sections and groups remain visible if any child matches.
- Scope filter → show only the matching section; others collapse automatically.

### Duplicate Badge

Items with `isDuplicate: true` display a `⚠` badge in the list row. The detail panel for a duplicate item shows a warning:

> ⚠ A skill with this name exists in another scope. Claude may load either version unpredictably.

## `@skillx/core` Changes

### `types.ts`

Add `group` and `isDuplicate` to `ManagedItem`.

### `scan.ts` — SKILL.md symlink inspection

In `scanRootChild`, after confirming a directory is valid, check whether its `SKILL.md` is a symlink:

1. `lstat(<itemPath>/SKILL.md)` → if `isSymbolicLink()`, call `readlink`.
2. Parse the target to extract `<framework>` (the directory two levels above `SKILL.md` in the target path, relative to the skills root).
3. Set `group = <framework>` on the item.

### `scan.ts` — framework directory suppression

Collect all `group` values from scanned items. After scanning, remove any item whose path is `<skills_root>/<group>` — i.e. the framework source directory itself.

### `scan.ts` — duplicate detection post-pass

After building the full item list, group by `name`. Mark `isDuplicate = true` on all items whose name appears in more than one scope.

### `paths.ts` / `adapters/claude.ts` — plugins allowlist

Before scanning `~/.claude/plugins/`, read `installed_plugins.json`. Only scan subdirectories whose names appear in the allowlist. If `installed_plugins.json` is missing or unreadable, emit a scan warning and skip the plugins root entirely.

## Testing Strategy

### `@skillx/core` unit tests

| Case | Expected |
|---|---|
| `browse/SKILL.md` is symlink to `gstack/browse/SKILL.md` | `group: "gstack"` |
| `brainstorming/SKILL.md` is a regular file | `group: undefined` |
| `gstack/` is ancestor of symlink targets | suppressed from item list |
| Plugin in `installed_plugins.json` with `SKILL.md` | included |
| Plugin in `installed_plugins.json` without `SKILL.md` | excluded |
| Directory in plugins not in `installed_plugins.json` | excluded (cache, data, marketplaces) |
| `qa` in user-skills + `qa` in project-skills | both `isDuplicate: true` |
| `qa` only in user-skills | `isDuplicate: false` or undefined |
| `installed_plugins.json` missing | scan warning emitted, plugins root skipped |

### UI tests

| Case | Expected |
|---|---|
| Section header click | toggles expand/collapse, detail panel unchanged |
| Framework group click | toggles expand/collapse, detail panel unchanged |
| Individual skill click | detail panel shown |
| Two skills selected | side-by-side detail panels |
| Duplicate item rendered | `⚠` badge visible |
| Duplicate detail panel | warning message shown |
| Search term entered | non-matching items hidden, parent groups remain |

## Companion Document

`docs/scan-policy.md` contains the scan, filter, and grouping rules in prose form, independent of any implementation. It serves as the reference when adding new platform adapters or changing directory layout conventions.
