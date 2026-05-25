# Indent & Font Size Adjustment — Design Spec

**Date:** 2026-05-25

## Problem

The list pane tree has three hierarchy levels (section → group → item), but visually the items appear at nearly the same left margin as section headers, making it hard to tell which group an item belongs to. Font sizes also lack a clear top-down scale — item names (14px) are larger than their parent section headers (13px).

## Solution

Two changes work together:

1. **Indent steps** — widen the gap between each hierarchy level so depth is immediately legible at a glance.
2. **Group body guide line** — wrap items belonging to a group in a `div.group-body` that carries a `border-left: 2px solid rgba(245,158,11,0.2)` (dim gold). This provides a continuous vertical cue that ties items to their parent group.

## CSS Changes (`apps/web/src/styles.css`)

| Selector | Property | Before | After |
|---|---|---|---|
| `.section-header` | `font-size` | 13px | 11px |
| `.group-header` | `font-size` | 11px | 10px |
| `.group-header` | `padding-left` | 24px | 28px |
| `.item-name` | `font-size` | 14px | 13px |
| `.item-meta` | `font-size` | 10px | 9px |
| `.group-body` *(new)* | `border-left` | — | `2px solid rgba(245,158,11,0.2)` |
| `.group-body` *(new)* | `margin-left` | — | `12px` |

The `.item--indented` padding-left stays at `32px`; the guide line's `margin-left: 12px` shifts the whole block inward so effective visual indent is deeper without requiring a larger padding value.

## Markup Change (`apps/web/src/App.tsx`)

Items rendered inside a group are already wrapped in a fragment per group. Wrap that fragment in `<div className="group-body">` so the guide line applies to all items within the group collectively.

```tsx
// before
<>
  {items.map(item => renderItem(item, true))}
</>

// after
<div className="group-body">
  {items.map(item => renderItem(item, true))}
</div>
```

## Visual Hierarchy After Change

```
USER SKILLS          ← 11px, #111 bg, 16px left
  ▾ GSTACK           ← 10px, 0a0a0a bg, 28px left
  │ AUTOPLAN         ← 13px name, guide line border-left gold dim
  │ BENCHMARK
  │ BENCHMARK-MODELS
  ▾ SUPERPOWERS
  │ BRAINSTORMING
```

## Scope

- `apps/web/src/styles.css` — value changes only, no new rules except `.group-body`
- `apps/web/src/App.tsx` — one-line wrapper addition per group render site

No other files affected.
