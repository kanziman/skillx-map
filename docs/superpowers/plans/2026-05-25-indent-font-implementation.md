# Indent & Font Size Adjustment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Improve tree hierarchy legibility by widening indent steps, adjusting font sizes to reflect depth order, and adding a gold guide line that visually ties items to their parent group.

**Architecture:** Two files change. `styles.css` gets numeric value updates to existing rules plus one new `.group-body` rule. `App.tsx` wraps the group item list in a `<div className="group-body">` so the guide line applies collectively to all items in a group.

**Tech Stack:** React, CSS (no build-time changes needed — Vite hot-reloads both files)

---

### Task 1: CSS — font sizes and indent values

**Files:**
- Modify: `apps/web/src/styles.css`

- [ ] **Step 1: Update `.section-header` font-size**

In `apps/web/src/styles.css`, find the `.section-header` rule (around line 249) and change `font-size` from `13px` to `11px`:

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
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.1em;
}
```

- [ ] **Step 2: Update `.group-header` font-size and padding-left**

Find the `.group-header` rule (around line 284) and change `font-size` from `11px` to `10px` and the left value of `padding` from `24px` to `28px`:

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
  padding: 5px 16px 5px 28px;
  cursor: pointer;
  color: var(--text-muted);
  font-family: 'Barlow Condensed', sans-serif;
  font-size: 10px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}
```

- [ ] **Step 3: Update `.item-name` font-size**

Find the `.item-name` rule (around line 354) and change `font-size` from `14px` to `13px`:

```css
.item-name {
  font-family: 'Barlow Condensed', sans-serif;
  font-size: 13px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--text);
  margin-bottom: 3px;
}
```

- [ ] **Step 4: Update `.item-meta` font-size**

Find the `.item-meta` rule (around line 366) and change `font-size` from `10px` to `9px`:

```css
.item-meta {
  display: flex;
  align-items: center;
  gap: 5px;
  margin-bottom: 3px;
  font-family: 'Barlow Condensed', sans-serif;
  font-size: 9px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: #bbb;
}
```

- [ ] **Step 5: Add `.group-body` rule**

Append the new rule immediately after the `/* ── FRAMEWORK GROUPS ──` section (after the `.group-count` rule, around line 309):

```css
.group-body {
  border-left: 2px solid rgba(245, 158, 11, 0.2);
  margin-left: 12px;
}
```

- [ ] **Step 6: Verify visually**

Start the dev server if not already running:
```bash
cd apps/web && npm run dev
```
Open `http://localhost:5173` (or whatever port Vite reports). Confirm:
- Section headers ("USER SKILLS", "USER PLUGINS") appear smaller/calmer than item names
- Group headers ("GSTACK", "SUPERPOWERS") are visibly indented further than before
- Item names are 13px (slightly smaller than current 14px — still the dominant text in each row)
- Item meta line is compact (9px)

No guide line yet — that comes in Task 2.

- [ ] **Step 7: Commit**

```bash
git add apps/web/src/styles.css
git commit -m "style(web): adjust font sizes and indent steps for clearer tree hierarchy"
```

---

### Task 2: Markup — wrap group items in `.group-body`

**Files:**
- Modify: `apps/web/src/App.tsx:196`

- [ ] **Step 1: Wrap grouped items in `renderSectionItems`**

In `apps/web/src/App.tsx`, find the `renderSectionItems` function. Line 196 currently reads:

```tsx
{!collapsedGroups.has(groupName) && groupItems.map((item) => renderItem(item, true))}
```

Replace it with:

```tsx
{!collapsedGroups.has(groupName) && (
  <div className="group-body">
    {groupItems.map((item) => renderItem(item, true))}
  </div>
)}
```

Full function context for reference:

```tsx
function renderSectionItems(sectionItems: ManagedItem[]) {
  const { ungrouped, groups } = groupByFramework(sectionItems);
  const sortedGroups = Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b));
  return (
    <>
      {sortedGroups.map(([groupName, groupItems]) => (
        <div key={groupName} className="framework-group">
          <button className="group-header" onClick={() => toggleGroup(groupName)}>
            <span className="group-toggle">{collapsedGroups.has(groupName) ? "▸" : "▾"}</span>
            <span className="group-name">{groupName}</span>
            <span className="group-count">{groupItems.length}</span>
          </button>
          {!collapsedGroups.has(groupName) && (
            <div className="group-body">
              {groupItems.map((item) => renderItem(item, true))}
            </div>
          )}
        </div>
      ))}
      {ungrouped.map((item) => renderItem(item))}
    </>
  );
}
```

- [ ] **Step 2: Verify visually**

With the dev server still running, open `http://localhost:5173`. Confirm:
- Items under a group (e.g., GSTACK) are bracketed by a faint gold vertical line on the left
- Ungrouped items (items not inside any group) have no guide line
- Collapsing a group hides both the guide line and its items
- Selected item highlight still works correctly (border-left: 2px solid accent on `.item.selected` is unaffected — it's on the item button itself, not the wrapper)

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/App.tsx
git commit -m "feat(web): add group-body guide line wrapper for visual hierarchy"
```
