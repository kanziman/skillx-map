# UI Polish — Warnings Panel, Font Hierarchy, Plugin Grouping, Markdown View, Close Button

**Date:** 2026-05-25  
**Scope:** Frontend only (`apps/web/`) — no backend or core changes.

---

## Goals

Five discrete UI improvements to the skillx-map web app:

1. **Warnings panel** — make scan warnings readable, not just counted.
2. **Font hierarchy** — section/group headers must be visually larger than individual items.
3. **Plugin sub-grouping** — superpowers (and any other plugin group) should collapse into a sub-tree within USER PLUGINS, same as gstack does in USER SKILLS.
4. **Markdown view toggle** — Full Content panel can switch between raw `<pre>` and rendered markdown.
5. **Close button** — explicit × button to dismiss a detail panel without clicking the list item again.

---

## Architecture

All changes are confined to:

| File                      | Changes                                    |
| ------------------------- | ------------------------------------------ |
| `apps/web/src/App.tsx`    | New state, grouping logic, render helpers  |
| `apps/web/src/styles.css` | Font sizes, warning panel, close button    |
| `apps/web/package.json`   | Add `react-markdown` (Phase 2 only)        |

No server, API, or `@skillx/core` changes.

**New App state:**

```ts
const [warningsExpanded, setWarningsExpanded] = useState(false);  // #1
const [mdViewIds, setMdViewIds] = useState<Set<string>>(new Set()); // #4
```

---

## Feature Designs

### #1 Scan Warnings Panel

**Current:** `<div className="warning">⚠ 5 scan warnings</div>` — count only.

**New:** The warning banner is a clickable toggle. When expanded, renders each `ScanWarning` as two lines — `path` (muted monospace) + `message`.

```text
⚠ 5 scan warnings ▾
  /Users/zorba/.claude/plugins/cache/installed_plugins.json
  Unable to read installed_plugins.json; plugins root will be skipped
  …
```

- Toggle state: `warningsExpanded: boolean`
- Only rendered when `warnings.length > 0`
- Collapsed by default

---

### #2 Font Hierarchy

Section headers must read as structural landmarks, not noise. Target sizes:

| Element                               | Before      | After           |
| ------------------------------------- | ----------- | --------------- |
| `.section-header` (USER SKILLS)       | 10px / 700  | **13px / 700**  |
| `.group-header` (gstack, superpowers) | 10px / 600  | **11px / 600**  |
| `.item-name`                          | 13px        | 13px (unchanged)|

Pure CSS change in `styles.css`.

---

### #3 Plugin Sub-grouping

**Problem:** `groupByFramework` only groups items where `origin === "symlink_group"`. Plugin-origin items (e.g., superpowers skills) carry a `group` field but are rendered flat.

**Fix:** Extend condition to include `origin === "plugin"`:

```ts
// Before
if (item.group && item.origin === "symlink_group") {

// After
if (item.group && (item.origin === "symlink_group" || item.origin === "plugin")) {
```

Result: within USER PLUGINS, items with the same `group` value (e.g., `superpowers@1.0`) collapse into a `▾ superpowers@1.0 (N)` sub-tree, using the existing `.framework-group` / `.group-header` styles — no new CSS needed.

---

### #4 Markdown View Toggle

**Dependency:** `react-markdown` (Phase 2).

In each detail panel's Full Content block, add an `MD` toggle button beside `Copy`:

```text
[Copy]  [MD]     ← inactive (raw <pre>)
[Copy]  [MD ✓]   ← active (react-markdown render)
```

**State:** `mdViewIds: Set<string>` — keyed by `item.id`. Toggle adds/removes the id.

**Render logic:**

```tsx
const mdOn = mdViewIds.has(id);

{mdOn
  ? <ReactMarkdown>{detail.content}</ReactMarkdown>
  : <pre>{detail.content}</pre>
}
```

The `ReactMarkdown` component requires no additional plugins for this use case (basic markdown only). No custom remark/rehype plugins needed.

---

### #6 Close Button (Right Panel)

Add `×` button to the top-right of each detail panel `<article>` header.

```tsx
<button className="detail-close" onClick={() =>
  setSelected((cur) => cur.filter((c) => c !== id))
}>×</button>
```

Style: small, muted, absolute-positioned to the header's right edge. On hover: accent color.

---

## Phase Plan

| Phase   | Items          | New deps          |
| ------- | -------------- | ----------------- |
| Phase 1 | #1, #2, #3, #6 | None              |
| Phase 2 | #4             | `react-markdown`  |

Each phase ends with a commit. Phase 1 can be tested immediately without any setup.

---

## Out of Scope

- Korean translation (explicitly deferred, will not be implemented).
- Server-side changes.
- `@skillx/core` changes.
