# skillX Scan Policy

This document describes the rules skillX uses to determine which items to display, how to filter noise, how to assign framework groups, and how to detect duplicates. It is independent of implementation — refer to this document when adding new platform adapters or changing directory layout conventions.

## What Is a Valid Item

An item is valid and eligible for display when it meets all of the following conditions:

1. It is a directory (or a directory containing a SKILL.md symlink) directly under a scan root.
2. Its `SKILL.md` file exists (either as a regular file or as a symlink to an existing target).
3. For items under a plugins root: its name appears in `installed_plugins.json` in the same root directory.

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

## Noise Filtering (Plugins Roots)

Plugins roots often contain infrastructure directories that are not valid plugins: `cache/`, `data/`, `marketplaces/`, and others. These are excluded without a hardcoded name list by cross-referencing `installed_plugins.json`:

- Read `installed_plugins.json` from the plugins root before scanning.
- Only inspect subdirectories whose names appear in the allowlist.
- If `installed_plugins.json` is missing or cannot be parsed, emit a scan warning and skip the entire plugins root.

This means any directory not managed by the package manager is automatically excluded, regardless of its name.

## Group Detection

A framework group is detected when a skill directory's `SKILL.md` is a symbolic link whose target resides inside another directory under the same scan root.

Detection algorithm:

1. For each candidate item directory, `lstat` its `SKILL.md`.
2. If `SKILL.md` is a symbolic link, resolve the target path.
3. If the target path matches the pattern `<scan_root>/<framework>/<skill>/SKILL.md`, assign `group = <framework>`.
4. If `SKILL.md` is a regular file, the item has no group (it is a standalone skill).

Example:

```
~/.claude/skills/browse/SKILL.md  →  ~/.claude/skills/gstack/browse/SKILL.md
                                                          ^^^^^^
                                                          group = "gstack"
```

## Framework Directory Suppression

When a directory under the scan root is the source repository for a group of symlinked skills, it must not appear as a standalone item in the list. It serves only as the group label.

Suppression rule: after scanning, collect all detected `group` values. Remove any scanned item whose path equals `<scan_root>/<group>`.

Example: `~/.claude/skills/gstack/` is suppressed because `group = "gstack"` was detected. The `gstack/` directory acts as the group header for `browse`, `qa`, `ship`, etc., but is not itself a selectable item.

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
