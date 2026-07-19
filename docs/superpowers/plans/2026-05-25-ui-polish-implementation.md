# UI Polish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add five UI improvements to the skillx-map web app: expandable warnings panel, font size hierarchy fix, plugin sub-group tree, markdown view toggle, and detail panel close button.

**Architecture:** All changes are confined to `apps/web/src/App.tsx` and `apps/web/src/styles.css`. Phase 2 adds `react-markdown` to `apps/web/package.json`. No backend, server, or `@skillx/core` changes.

**Tech Stack:** React (useState), TypeScript, CSS variables, react-markdown (Phase 2 only).

---

## File Map

| File | Changes |
| ---- | ------- |
| `apps/web/src/App.tsx` | #1 warnings state+JSX, #3 grouping condition, #4 md state+JSX, #6 close button JSX |
| `apps/web/src/styles.css` | #1 warning styles, #2 font sizes, #4 md styles, #6 close button styles |
| `apps/web/package.json` | Phase 2 only: add `react-markdown` |

---

## Phase 1 — No new dependencies

### Task 1: Expandable Warnings Panel

**Files:**
- Modify: `apps/web/src/App.tsx`
- Modify: `apps/web/src/styles.css`

- [ ] **Step 1: Add `warningsExpanded` state**

In `apps/web/src/App.tsx`, find the block of `useState` declarations (lines ~52–59) and add one new line after `collapsedGroups`:

```ts
const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
const [warningsExpanded, setWarningsExpanded] = useState(false);
```

- [ ] **Step 2: Replace static warning div with interactive toggle**

Find this block in `App.tsx` (inside the `return`, in `<aside className="listPane">`):

```tsx
        {warnings.length > 0 && (
          <div className="warning">⚠ {warnings.length} scan warning{warnings.length > 1 ? "s" : ""}</div>
        )}
```

Replace it with:

```tsx
        {warnings.length > 0 && (
          <button className="warning-header" onClick={() => setWarningsExpanded((v) => !v)}>
            <span>⚠ {warnings.length} scan warning{warnings.length > 1 ? "s" : ""}</span>
            <span>{warningsExpanded ? "▾" : "▸"}</span>
          </button>
        )}
        {warningsExpanded && warnings.length > 0 && (
          <div className="warning-list">
            {warnings.map((w, i) => (
              <div key={i} className="warning-item">
                <span className="warning-path">{w.path}</span>
                <span className="warning-msg">{w.message}</span>
              </div>
            ))}
          </div>
        )}
```

- [ ] **Step 3: Add warning styles to styles.css**

In `apps/web/src/styles.css`, find the existing `.warning` block (lines ~90–101) and **replace** it entirely with:

```css
.warning-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 7px 16px;
  border: none;
  border-bottom: 1px solid rgba(245, 158, 11, 0.3);
  background: rgba(245, 158, 11, 0.08);
  font-family: 'Barlow Condensed', sans-serif;
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--accent);
  cursor: pointer;
  flex-shrink: 0;
  text-align: left;
}

.warning-header:hover { background: rgba(245, 158, 11, 0.14); }

.warning-list {
  border-bottom: 1px solid rgba(245, 158, 11, 0.2);
  background: rgba(245, 158, 11, 0.04);
  flex-shrink: 0;
  max-height: 220px;
  overflow-y: auto;
}

.warning-list::-webkit-scrollbar { width: 3px; }
.warning-list::-webkit-scrollbar-thumb { background: rgba(245, 158, 11, 0.3); }

.warning-item {
  padding: 6px 16px;
  border-bottom: 1px solid rgba(245, 158, 11, 0.1);
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.warning-item:last-child { border-bottom: none; }

.warning-path {
  font-family: 'JetBrains Mono', monospace;
  font-size: 9px;
  color: rgba(245, 158, 11, 0.6);
  word-break: break-all;
  white-space: normal;
  text-transform: none;
  letter-spacing: 0;
}

.warning-msg {
  font-family: 'Barlow', sans-serif;
  font-size: 10px;
  color: var(--accent);
  text-transform: none;
  letter-spacing: 0;
  line-height: 1.4;
}
```

- [ ] **Step 4: TypeScript build check**

```bash
cd /Users/zorba/AI/skillX && pnpm --filter @skillx/web build 2>&1 | tail -20
```

Expected: exits 0 with no type errors.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/App.tsx apps/web/src/styles.css
git commit -m "feat(web): expandable scan warnings panel"
```

---

### Task 2: Font Hierarchy Fix

**Files:**
- Modify: `apps/web/src/styles.css`

- [ ] **Step 1: Increase section header font size**

In `apps/web/src/styles.css`, find the `.section-header` block. It currently contains `font-size: 10px;`. Change it to `font-size: 13px;`:

```css
.section-header {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  text-align: left;
  background: var(--bg2);
  border: none;
  border-bottom: 1px solid var(--border-bright);
  padding: 6px 16px;
  cursor: pointer;
  color: var(--text-muted);
  font-family: 'Barlow Condensed', sans-serif;
  font-size: 13px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.1em;
}
```

- [ ] **Step 2: Increase group header font size**

In the same file, find the `.group-header` block. It currently contains `font-size: 10px;`. Change it to `font-size: 11px;`:

```css
.group-header {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  text-align: left;
  background: none;
  border: none;
  border-bottom: 1px solid var(--border);
  padding: 5px 16px 5px 24px;
  cursor: pointer;
  color: var(--text-muted);
  font-family: 'Barlow Condensed', sans-serif;
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}
```

- [ ] **Step 3: Build check**

```bash
cd /Users/zorba/AI/skillX && pnpm --filter @skillx/web build 2>&1 | tail -5
```

Expected: exits 0.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/styles.css
git commit -m "fix(web): increase section and group header font sizes for visual hierarchy"
```

---

### Task 3: Plugin Sub-grouping

**Files:**
- Modify: `apps/web/src/App.tsx`

- [ ] **Step 1: Extend groupByFramework condition**

In `apps/web/src/App.tsx`, find the `groupByFramework` function. The condition currently reads:

```ts
    if (item.group && item.origin === "symlink_group") {
```

Change it to:

```ts
    if (item.group && (item.origin === "symlink_group" || item.origin === "plugin")) {
```

The full function after the change:

```ts
function groupByFramework(items: ManagedItem[]): { ungrouped: ManagedItem[]; groups: Map<string, ManagedItem[]> } {
  const ungrouped: ManagedItem[] = [];
  const groups = new Map<string, ManagedItem[]>();
  for (const item of items) {
    if (item.group && (item.origin === "symlink_group" || item.origin === "plugin")) {
      const existing = groups.get(item.group) ?? [];
      existing.push(item);
      groups.set(item.group, existing);
    } else {
      ungrouped.push(item);
    }
  }
  return { ungrouped, groups };
}
```

- [ ] **Step 2: Build check**

```bash
cd /Users/zorba/AI/skillX && pnpm --filter @skillx/web build 2>&1 | tail -5
```

Expected: exits 0.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/App.tsx
git commit -m "fix(web): group plugin-origin items by group field in USER PLUGINS tree"
```

---

### Task 4: Detail Panel Close Button

**Files:**
- Modify: `apps/web/src/App.tsx`
- Modify: `apps/web/src/styles.css`

- [ ] **Step 1: Add close button to detail panel header**

In `apps/web/src/App.tsx`, inside `selected.map((id) => {...})`, find the `<div className="action-row">` block:

```tsx
                <div className="action-row">
                  <button onClick={() => void copyToClipboard(detail.path)}>Copy Path</button>
                  <button className="btn-danger" onClick={() => void trash(id)}>Trash</button>
                </div>
```

Replace with:

```tsx
                <div className="action-row">
                  <button className="btn-close" onClick={() => setSelected((cur) => cur.filter((c) => c !== id))}>×</button>
                  <button onClick={() => void copyToClipboard(detail.path)}>Copy Path</button>
                  <button className="btn-danger" onClick={() => void trash(id)}>Trash</button>
                </div>
```

- [ ] **Step 2: Add close button styles**

In `apps/web/src/styles.css`, find the `.action-row button.btn-danger:hover` rule and add the following immediately after it:

```css
.action-row button.btn-close {
  width: 26px;
  padding: 0;
  font-size: 16px;
  line-height: 1;
  color: var(--text-dim);
  border-color: var(--border-bright);
}

.action-row button.btn-close:hover {
  border-color: var(--accent);
  color: var(--accent);
  background: var(--accent-dim);
}
```

- [ ] **Step 3: Build check**

```bash
cd /Users/zorba/AI/skillX && pnpm --filter @skillx/web build 2>&1 | tail -5
```

Expected: exits 0.

- [ ] **Step 4: Run all tests**

```bash
cd /Users/zorba/AI/skillX && pnpm vitest run 2>&1 | tail -10
```

Expected: 19 tests pass (core/cli tests unaffected by web changes).

- [ ] **Step 5: Start dev server and visually verify Phase 1**

```bash
cd /Users/zorba/AI/skillX && pnpm --filter @skillx/cli dev &
```

Open `http://127.0.0.1:5173/` and verify:

- **#1**: Warning banner is a clickable button. Clicking it expands a list of warnings with path + message per item. Clicking again collapses.
- **#2**: "USER SKILLS", "USER PLUGINS", "PROJECT SKILLS" section headers are visually larger than individual skill names. "gstack" / "superpowers" group headers are mid-size.
- **#3**: In USER PLUGINS, skills belonging to the same plugin group (e.g., `superpowers@…`) appear under a collapsible `▾ superpowers@… (N)` sub-header.
- **#6**: Each detail panel has a small `×` button left of "Copy Path". Clicking it closes just that panel. Selecting two items and closing one leaves the other open.

- [ ] **Step 6: Commit Phase 1 close button**

```bash
git add apps/web/src/App.tsx apps/web/src/styles.css
git commit -m "feat(web): add close button to detail panels"
```

---

## Phase 2 — react-markdown

### Task 5: Markdown View Toggle

**Files:**
- Modify: `apps/web/package.json`
- Modify: `apps/web/src/App.tsx`
- Modify: `apps/web/src/styles.css`

- [ ] **Step 1: Install react-markdown**

```bash
cd /Users/zorba/AI/skillX && pnpm --filter @skillx/web add react-markdown
```

Expected: `react-markdown` added to `apps/web/package.json` dependencies. No peer-dependency errors.

- [ ] **Step 2: Add import and mdViewIds state**

In `apps/web/src/App.tsx`, add the import at the top of the file after the existing imports:

```ts
import Markdown from "react-markdown";
```

Then in the `App` function, after the `warningsExpanded` state line, add:

```ts
const [mdViewIds, setMdViewIds] = useState<Set<string>>(new Set());
```

So the state block reads:

```ts
  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(new Set());
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
  const [warningsExpanded, setWarningsExpanded] = useState(false);
  const [mdViewIds, setMdViewIds] = useState<Set<string>>(new Set());
```

- [ ] **Step 3: Add MD toggle button and conditional render**

In `apps/web/src/App.tsx`, inside `selected.map((id) => {...})`, find the Full Content block:

```tsx
              {detail.content && (
                <>
                  <div className="section-label-detail">Full Content</div>
                  <div className="fulltext-block">
                    <div className="fulltext-toolbar">
                      <span className="fulltext-filename">{contentFilename}</span>
                      <button onClick={() => void copyToClipboard(detail.content!)}>Copy</button>
                    </div>
                    <pre>{detail.content}</pre>
                  </div>
                </>
              )}
```

Replace it with:

```tsx
              {detail.content && (
                <>
                  <div className="section-label-detail">Full Content</div>
                  <div className="fulltext-block">
                    <div className="fulltext-toolbar">
                      <span className="fulltext-filename">{contentFilename}</span>
                      <div className="toolbar-buttons">
                        <button onClick={() => void copyToClipboard(detail.content!)}>Copy</button>
                        <button
                          className={mdViewIds.has(id) ? "btn-active" : ""}
                          onClick={() => setMdViewIds((prev) => {
                            const next = new Set(prev);
                            if (next.has(id)) next.delete(id); else next.add(id);
                            return next;
                          })}
                        >MD</button>
                      </div>
                    </div>
                    {mdViewIds.has(id)
                      ? <div className="fulltext-md"><Markdown>{detail.content}</Markdown></div>
                      : <pre>{detail.content}</pre>
                    }
                  </div>
                </>
              )}
```

- [ ] **Step 4: Add markdown view styles**

In `apps/web/src/styles.css`, at the very end of the file, append:

```css
/* ── MARKDOWN VIEW ────────────────────────────── */

.toolbar-buttons {
  display: flex;
  gap: 4px;
}

.fulltext-toolbar button.btn-active {
  border-color: var(--accent);
  color: var(--accent);
  background: var(--accent-dim);
}

.fulltext-md {
  padding: 14px;
  font-family: 'Barlow', sans-serif;
  font-size: 12px;
  color: #ccc;
  line-height: 1.7;
  max-height: 480px;
  overflow-y: auto;
}

.fulltext-md::-webkit-scrollbar { width: 3px; }
.fulltext-md::-webkit-scrollbar-thumb { background: var(--border-bright); }

.fulltext-md h1,
.fulltext-md h2,
.fulltext-md h3,
.fulltext-md h4 {
  font-family: 'Barlow Condensed', sans-serif;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text);
  margin: 14px 0 6px;
  line-height: 1.2;
}

.fulltext-md h1 { font-size: 16px; }
.fulltext-md h2 { font-size: 14px; color: var(--accent); }
.fulltext-md h3 { font-size: 12px; }
.fulltext-md h4 { font-size: 11px; color: var(--text-muted); }

.fulltext-md p { margin-bottom: 8px; }

.fulltext-md a { color: var(--accent); text-decoration: none; }
.fulltext-md a:hover { text-decoration: underline; }

.fulltext-md code {
  font-family: 'JetBrains Mono', monospace;
  font-size: 10px;
  background: var(--bg3);
  padding: 1px 5px;
  border-radius: 2px;
  color: var(--accent);
}

.fulltext-md pre {
  background: var(--bg3);
  border: 1px solid var(--border-bright);
  padding: 10px 14px;
  margin-bottom: 10px;
  overflow-x: auto;
  max-height: none;
  border-radius: 0;
}

.fulltext-md pre code {
  background: none;
  padding: 0;
  color: #ccc;
  font-size: 10px;
  border-radius: 0;
}

.fulltext-md ul,
.fulltext-md ol {
  padding-left: 18px;
  margin-bottom: 8px;
}

.fulltext-md li { margin-bottom: 3px; }

.fulltext-md blockquote {
  border-left: 2px solid var(--accent);
  padding-left: 10px;
  color: var(--text-muted);
  margin: 8px 0;
}

.fulltext-md hr {
  border: none;
  border-top: 1px solid var(--border-bright);
  margin: 14px 0;
}

.fulltext-md table {
  width: 100%;
  border-collapse: collapse;
  margin-bottom: 10px;
  font-size: 11px;
}

.fulltext-md th,
.fulltext-md td {
  padding: 5px 10px;
  border: 1px solid var(--border-bright);
  text-align: left;
}

.fulltext-md th {
  background: var(--bg3);
  font-family: 'Barlow Condensed', sans-serif;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--text-muted);
}
```

- [ ] **Step 5: TypeScript build check**

```bash
cd /Users/zorba/AI/skillX && pnpm --filter @skillx/web build 2>&1 | tail -20
```

Expected: exits 0. If you see `Cannot find module 'react-markdown'`, run `pnpm install` at the root first:

```bash
cd /Users/zorba/AI/skillX && pnpm install && pnpm --filter @skillx/web build 2>&1 | tail -20
```

- [ ] **Step 6: Run all tests**

```bash
cd /Users/zorba/AI/skillX && pnpm vitest run 2>&1 | tail -10
```

Expected: 19 tests pass.

- [ ] **Step 7: Visual verification in browser**

Open `http://127.0.0.1:5173/`, select any item that has a SKILL.md with content, open the Full Content section.

Verify:
- Two buttons appear in the toolbar: `Copy` and `MD`
- Clicking `MD` changes the render from raw monospace text to formatted markdown with headings, code blocks, lists
- The `MD` button shows an active (amber) highlight when enabled
- Clicking `MD` again reverts to raw `<pre>` view
- Opening two panels: each has independent MD state (toggling one doesn't affect the other)
- Scrolling in the MD view works (max-height: 480px with overflow)

- [ ] **Step 8: Commit Phase 2**

```bash
git add apps/web/src/App.tsx apps/web/src/styles.css apps/web/package.json pnpm-lock.yaml
git commit -m "feat(web): add markdown view toggle to Full Content panel"
```

---

## Self-Review

**Spec coverage:**

| Spec requirement | Task |
| ---------------- | ---- |
| #1 Expandable warnings panel | Task 1 |
| #2 Font hierarchy (section > group > item) | Task 2 |
| #3 Plugin sub-grouping (superpowers tree) | Task 3 |
| #4 MD toggle button + react-markdown render | Task 5 |
| #6 Close button on detail panels | Task 4 |
| Korean translation | Out of scope (explicitly excluded) |

**Placeholder scan:** No TBDs or incomplete steps found.

**Type consistency:**
- `warningsExpanded: boolean` — used in Task 1 step 1 (declaration) and step 2 (JSX). ✓
- `mdViewIds: Set<string>` — declared in Task 5 step 2, used in step 3. ✓
- `groupByFramework` condition — one-line change in Task 3, no type changes. ✓
- `Markdown` component — imported in Task 5 step 2, used in step 3. ✓
- `btn-close` CSS class — added in Task 4 step 2, referenced in step 1 JSX. ✓
