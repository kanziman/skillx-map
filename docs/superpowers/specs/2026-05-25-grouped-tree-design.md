# skillx-map Grouped Tree Design

Date: 2026-05-25

## Summary

This design improves the skillx-map web UI by replacing the flat item list with a grouped, collapsible section structure. Items are organized into three root sections (User Skills, User Plugins, Project Skills) with framework-level sub-groups auto-detected from SKILL.md symlink targets. A companion scan policy document (`docs/scan-policy.md`) captures all filtering and grouping rules as a standalone reference.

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

Three fields added to `ManagedItem` in `@skillx/core`:

```ts
type ManagedItem = {
  // ... existing fields ...
  origin?: "plugin" | "symlink_group" | "independent"; // how the skill was installed
  group?: string;        // framework or plugin identifier, e.g. "gstack"
  isDuplicate?: boolean; // true when another item with the same name exists in a different scope
};
```

`origin` and `group` are determined during scanning. `isDuplicate` is computed as a post-scan pass over the full items array. Items with origin `symlink_group_root` are suppressed before reaching `ManagedItem` — they never appear in the list.

The display name for an item is resolved from the `name` key in `SKILL.md` YAML frontmatter, falling back to the folder name if no frontmatter name is present.

## Scan Policy

The full rules are documented in `docs/scan-policy.md`. Summary:

### Validity Rules

| Location | Valid when |
|---|---|
| `~/.claude/skills/<name>/` | `SKILL.md` file exists inside the directory |
| `./.claude/skills/<name>/` | `SKILL.md` file exists inside the directory |

Plugin skills are not scanned from `~/.claude/plugins/` directly. Instead, `installed_plugins.json` is read to build a plugin skills map: each plugin's `installPath` → `skills/` directory → skill names. Skills in `~/.claude/skills/` whose folder name appears in this map get `origin: "plugin"`.

### Origin Classification (in order)

1. **`plugin`** — folder name matched in plugin skills map (checked first)
2. **`symlink_group`** — `SKILL.md` is a symlink to `<skills_root>/<framework>/<skill>/SKILL.md`
3. **`symlink_group_root`** — directory is ancestor of `symlink_group` targets → suppressed
4. **`independent`** — none of the above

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

Add `origin`, `group`, and `isDuplicate` to `ManagedItem`.

### `scan.ts` — plugin skills map (runs before scanning)

Before scanning any skills root, build a plugin skills map from `installed_plugins.json`:

1. Read `plugins` mapping from `installed_plugins.json`.
2. For each plugin entry, follow its `installPath` to `[installPath]/skills/`.
3. Read directory names inside that `skills/` directory.
4. Register: `skillFolderName → pluginIdentifier`.

If `installed_plugins.json` is missing or unreadable, emit a scan warning and proceed with an empty map (no plugin-origin items will be detected).

### `scan.ts` — origin classification per item

For each candidate skill directory:

1. If folder name is in the plugin skills map → `origin: "plugin"`, `group = pluginIdentifier`.
2. Else if `SKILL.md` is a symlink whose target matches `<skills_root>/<framework>/<skill>/SKILL.md` → `origin: "symlink_group"`, `group = <framework>`.
3. Else → `origin: "independent"`.

### `scan.ts` — framework directory suppression

After classification, collect all `group` values from `symlink_group` items. Reclassify any item whose path equals `<skills_root>/<group>` as `symlink_group_root` and remove it from the result.

### `scan.ts` — name resolution from SKILL.md frontmatter

After determining origin, attempt to read `SKILL.md` and parse its YAML frontmatter. If a `name` key is present, use its value as the item's display name. Otherwise keep the folder name.

### `scan.ts` — duplicate detection post-pass

After building the full item list, group by `name`. Mark `isDuplicate = true` on all items whose name appears in more than one scope.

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
