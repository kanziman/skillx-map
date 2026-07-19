# skillx-map Scan Policy

This document describes the rules skillx-map uses to determine which items to display, how to filter noise, how to assign framework groups, and how to detect duplicates. It is independent of implementation — refer to this document when adding new platform adapters or changing directory layout conventions.

## What Is a Valid Item

An item is valid and eligible for display when it meets all of the following conditions:

1. It is a directory directly under a scan root.
2. Its `SKILL.md` file exists (either as a regular file or as a symlink to an existing target).
3. Its origin is not `symlink_group_root` (framework repo roots are suppressed from the item list).

## Item Name Resolution

The display name for an item is resolved in this order:

1. If `SKILL.md` contains a YAML frontmatter block (content between the first two `---` delimiters), and that block defines a `name` key, use its value.
2. Otherwise, use the directory folder name.

This allows skills to declare a human-readable name that differs from their folder name.

## Scan Roots

| Root | Scope | Platform |
|---|---|---|
| `~/.claude/skills/` | user | Claude |
| `~/.claude/plugins/` | user | Claude |
| `./.claude/skills/` | project | Claude |
| `./.claude/plugins/` | project | Claude |
| `~/.codex/skills/` | user | Codex |
| `~/.codex/plugins/` | user | Codex |
| `./.codex/skills/` | project | Codex |
| `./.codex/plugins/` | project | Codex |

Scanning is one level deep. Subdirectories of subdirectories are not scanned unless they are symlink targets referenced by a top-level item's SKILL.md.

## Origin Classification

Every item is assigned one of four origin types. The classification runs in the order below — the first match wins.

| Origin | Criteria | `group` field |
| --- | --- | --- |
| `plugin` | Skill folder name appears in the `skills/` directory of any installed plugin's cache path | plugin identifier |
| `symlink_group` | `SKILL.md` is a symlink whose target matches `<skills_root>/<framework>/<skill>/SKILL.md` | framework name |
| `symlink_group_root` | Directory is a framework repo root — ancestor of at least one `symlink_group` target | — (suppressed) |
| `independent` | None of the above | undefined |

`origin` is added as a field on `ManagedItem`. Items with origin `symlink_group_root` are excluded from the item list entirely — they serve only as the group label in the UI.

### Plugin Resolution Flow

To build the plugin skills map before scanning:

1. Read `installed_plugins.json` from the plugins root. If missing or unparseable, emit a scan warning and skip the plugins root.
2. For each entry in the `plugins` mapping, retrieve its `installPath` (e.g. `~/.claude/plugins/cache/<plugin@version>/`).
3. Read all directory names inside `[installPath]/skills/`.
4. Register each directory name → plugin identifier in a lookup map.

A skill whose folder name appears in this map gets `origin: "plugin"` and `group` set to the plugin identifier. This check runs before the symlink check.

### Symlink Group Detection

Applies only when a skill's `SKILL.md` is a symbolic link and the plugin map did not match.

1. `lstat(<itemPath>/SKILL.md)` — if `isSymbolicLink()`, resolve the target with `readlink`.
2. If target matches `<skills_root>/<framework>/<skill>/SKILL.md`, assign `origin: "symlink_group"` and `group = <framework>`.

Example:

```text
~/.claude/skills/browse/SKILL.md  →  ~/.claude/skills/gstack/browse/SKILL.md
                                                          ^^^^^^
                                                          origin: "symlink_group", group: "gstack"
```

### Framework Directory Suppression (`symlink_group_root`)

After classification, collect all distinct `group` values from `symlink_group` items. Any scanned item whose path equals `<skills_root>/<group>` is reclassified as `symlink_group_root` and removed from the item list.

Example: `~/.claude/skills/gstack/` is suppressed because `group = "gstack"` was detected from its child symlinks. It acts as the UI group header only.

## Duplicate Detection

Duplicate detection runs as a post-scan pass over the complete item list.

Rule: group all items by `name`. If any name appears in items with different `scope` values, set `isDuplicate = true` on every item in that group.

A duplicate does not make an item invalid — both versions remain visible. The duplicate flag is used by the UI to display a warning badge and an explanatory message in the detail panel.

## Item Status Rules

| Condition | Status |
|---|---|
| Directory and SKILL.md exist and are healthy | `active` |
| Item is a symlink and target does not exist | `missing-target` |
| SKILL.md exists but cannot be parsed | `invalid` |
| Item has been moved to `.skillx/trash/` | `trashed` |

## Adding a New Platform Adapter

When adding a new platform (e.g. Gemini), follow these rules:

1. Define scan roots for both skills and plugins in `paths.ts`.
2. Implement `detectType` to identify skills and plugins by their marker files.
3. If the platform uses a package manager with a manifest file (equivalent to `installed_plugins.json`), apply the same allowlist filter before scanning the plugins root.
4. Group detection and duplicate detection are platform-neutral — no adapter changes are needed.
