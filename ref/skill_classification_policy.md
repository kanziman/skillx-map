# Skill Parsing & Classification Policy

This document outlines the rules and policies used to scan, parse, and classify Claude Code skills, as implemented in [parse_skills.js](file:///Users/zorba/.gemini/antigravity-ide/scratch/parse_skills.js).

---

## 1. Directory Structure & Scanning Policy

The script targets Claude Code user-level skills. It scans the following directories:
* **Target Skills Directory**: `/Users/zorba/.claude/skills`
* **Target Output Path**: `/Users/zorba/.claude/skills.json`
* **Plugins Manifest**: `/Users/zorba/.claude/plugins/installed_plugins.json`
* **Claude Settings**: `/Users/zorba/.claude/settings.json`

### Scan Exclusions
* Only directories under `~/.claude/skills/` are processed. Files (such as `.DS_Store`) are ignored.
* Within each skill folder, only the metadata from the file `SKILL.md` is processed. If `SKILL.md` is missing, the directory is skipped.

---

## 2. YAML Frontmatter Parsing Policy

The configuration parameters for each skill are defined using YAML frontmatter inside the `SKILL.md` file (between the first two `---` delimiters).

### Parsing Rules:
1. **Frontmatter Range**: Content is read line-by-line starting immediately after the first `---` and terminating at the second `---`.
2. **Key-Value Matching**: Lines are parsed using the regex `/^([^:]+):\s*(.*)$/`.
3. **Implicit Name Fallback**: If the frontmatter does not define a `name` attribute, the name of the containing folder is used as the skill name.
4. **Data Type Conversion**:
   * **Inline Arrays**: Values starting with `[` and ending with `]` (e.g. `[a, b, c]`) are parsed into array lists, removing outer quotes.
   * **Numbers**: Pure numeric string values are converted into numbers.
   * **Quoted Strings**: Wrapping double (`"`) or single (`'`) quotes are stripped.
5. **Multiline Values**:
   * **String Blocks (`|` or `>`)**: Lines following a key with `|` or `>` are collected as multiline strings as long as they are indented relative to the key. The minimum common indentation is stripped from each line.
   * **Array Blocks (`-`)**: Indented lines starting with `-` are collected as array items.

---

## 3. Origin & Repository Classification Policy

Each parsed skill is classified into one of three origin groups based on the directory layout and system configuration files.

```mermaid
graph TD
    A[Start: Scan Skill Folder] --> B{In Plugin Skills Map?}
    B -- Yes --> C[Set Origin: plugin]
    C --> D[Extract Repo URL from Settings]
    B -- No --> E{Is SKILL.md a Symlink?}
    E -- Yes --> F[Set Origin: symlink_group]
    F --> G[Extract Group Name & Git Remote URL]
    E -- No --> H{Is Folder Group Root?}
    H -- Yes --> I[Set Origin: symlink_group_root & Git Remote URL]
    H -- No --> J[Set Origin: independent]
```

### Origin Rules

| Origin Type | Criteria | Source Repository |
| :--- | :--- | :--- |
| **Plugin Sourced** (`plugin`) | The skill folder name exists within the `skills/` folder of an installed plugin's cache path. | Resolved from `extraKnownMarketplaces` in [settings.json](file:///Users/zorba/.claude/settings.json) |
| **Symlinked Group** (`symlink_group`) | The skill's `SKILL.md` is a symbolic link pointing to a target under `<skills_root>/<group>/<skill>/SKILL.md`. | Resolved dynamically from the git remote URL of the resolved `<group>` repository |
| **Symlinked Group Root** (`symlink_group_root`) | The folder is a framework repository root (like `gstack`) that contains the original skills, but does not represent an active skill itself. | Resolved dynamically from the git remote URL of the repository |
| **Independent / Custom** (`independent`) | The skill does not belong to any installed plugin or any symlinked group framework. | None |

---

## 4. Plugin Resolution Flow

To identify plugin-based skills dynamically:
1. **Locate Active Plugins**: Read `plugins` mapping in [installed_plugins.json](file:///Users/zorba/.claude/plugins/installed_plugins.json).
2. **Find Install Path**: For each active plugin, retrieve the `installPath` (pointing to `~/.claude/plugins/cache/...`).
3. **Map Skill Associations**:
   * Read all directory names inside `[installPath]/skills/`.
   * Register these directory names to map back to the respective plugin identifier (e.g., `superpowers@obra-superpowers`).
4. **Extract Repository URL**:
   * Extract the marketplace namespace from the plugin ID.
   * Retrieve the corresponding repo name from `extraKnownMarketplaces` inside [settings.json](file:///Users/zorba/.claude/settings.json).
   * Format the URL as `https://github.com/[repo].git`.
