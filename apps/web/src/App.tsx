import { useCallback, useEffect, useMemo, useState } from "react";
import type { ManagedItem, ScanWarning } from "@skillx-map/core";
import { fetchInspect, fetchScan, trashItem, fetchProjects, type ProjectCandidate } from "./api.js";
import Markdown from "react-markdown";

type Filters = {
  query: string;
  source: string;
  scope: string;
  type: string;
  symlink: string;
  status: string;
  origin: string;
};

const emptyFilters: Filters = {
  query: "", source: "", scope: "", type: "", symlink: "", status: "active", origin: "",
};

type Section = {
  key: string;
  label: string;
  items: ManagedItem[];
};

function getSectionKey(item: ManagedItem): string {
  if (item.scope === "user" && (item.type === "plugin" || item.origin === "plugin")) return "user-plugins";
  if (item.scope === "user") return "user-skills";
  if (item.scope === "project") return "project-skills";
  return "other";
}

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

async function copyToClipboard(text: string) {
  try { await navigator.clipboard.writeText(text); } catch { /* no-op */ }
}

export function App() {
  const [items, setItems] = useState<ManagedItem[]>([]);
  const [warnings, setWarnings] = useState<ScanWarning[]>([]);
  const [filters, setFilters] = useState(emptyFilters);
  const [selected, setSelected] = useState<string[]>([]);
  const [details, setDetails] = useState<Record<string, ManagedItem>>({});
  const [error, setError] = useState<string>();
  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(new Set());
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
  const [warningsExpanded, setWarningsExpanded] = useState(false);
  const [mdViewIds, setMdViewIds] = useState<Set<string>>(new Set());

  const [activeCwd, setActiveCwd] = useState<string>("");
  const [parentPath, setParentPath] = useState<string>("");
  const [parentInput, setParentInput] = useState<string>("");
  const [projects, setProjects] = useState<ProjectCandidate[]>([]);

  const loadProjects = useCallback(async (customParent?: string) => {
    try {
      const result = await fetchProjects(customParent);
      setParentPath(result.parentPath);
      setParentInput(result.parentPath);
      setProjects(result.projects);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, []);

  const refresh = useCallback(async () => {
    try {
      const result = await fetchScan(activeCwd || undefined);
      setItems(result.items);
      setWarnings(result.warnings);
      setError(undefined);
    } catch (scanError) {
      setError(scanError instanceof Error ? scanError.message : String(scanError));
    }
  }, [activeCwd]);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const set = (key: keyof Filters) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setFilters((f) => ({ ...f, [key]: e.target.value }));

  const visible = useMemo(() => {
    return items.filter((item) => {
      if (filters.status && item.status !== filters.status) return false;
      if (filters.source && item.source !== filters.source) return false;
      if (filters.scope && item.scope !== filters.scope) return false;
      if (filters.type && item.type !== filters.type) return false;
      if (filters.symlink === "yes" && !item.isSymlink) return false;
      if (filters.symlink === "no" && item.isSymlink) return false;
      if (filters.origin && (item.group ?? "") !== filters.origin) return false;
      if (filters.query && !`${item.name} ${item.path}`.toLowerCase().includes(filters.query.toLowerCase())) return false;
      return true;
    });
  }, [filters, items]);

  const sections = useMemo((): Section[] => {
    const map = new Map<string, ManagedItem[]>();
    for (const item of visible) {
      const key = getSectionKey(item);
      const existing = map.get(key) ?? [];
      existing.push(item);
      map.set(key, existing);
    }
    const order: Array<{ key: string; label: string }> = [
      { key: "user-skills", label: "USER SKILLS" },
      { key: "user-plugins", label: "USER PLUGINS" },
      { key: "project-skills", label: "PROJECT SKILLS" },
      { key: "other", label: "OTHER" }
    ];
    return order
      .filter((s) => map.has(s.key))
      .map((s) => ({ key: s.key, label: s.label, items: map.get(s.key)! }));
  }, [visible]);

  function toggleSection(key: string) {
    setCollapsedSections((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  }

  function toggleGroup(key: string) {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  }

  async function toggleItem(item: ManagedItem) {
    const next = selected.includes(item.id)
      ? selected.filter((id) => id !== item.id)
      : selected.length < 2 ? [...selected, item.id] : selected;
    setSelected(next);
    if (!details[item.id]) {
      setDetails((cur) => ({ ...cur, [item.id]: item }));
      const detail = await fetchInspect(item.id, activeCwd || undefined);
      setDetails((cur) => ({ ...cur, [item.id]: detail }));
    }
  }

  async function trash(id: string) {
    const detail = details[id] ?? items.find((item) => item.id === id);
    if (!detail) return;
    const confirmed = window.confirm(
      `Move ${detail.name} to skillX trash?\n\n${detail.source} ${detail.scope}\n${detail.path}`
    );
    if (!confirmed) return;
    try {
      await trashItem(id, activeCwd || undefined);
      setSelected((cur) => cur.filter((c) => c !== id));
      await refresh();
    } catch (trashError) {
      setError(trashError instanceof Error ? trashError.message : String(trashError));
    }
  }

  function renderItem(item: ManagedItem, indent = false) {
    return (
      <button
        className={`item${selected.includes(item.id) ? " selected" : ""}${indent ? " item--indented" : ""}`}
        key={item.id}
        onClick={() => void toggleItem(item)}
      >
        <div className="item-name">
          {item.name}
          {item.isDuplicate && <span className="duplicate-badge">⚠</span>}
        </div>
        <div className="item-meta">
          <span className={`src-${item.source}`}>{item.source === "gemini" ? "AGENTS" : item.source.toUpperCase()}</span>
          <span className="sep">/</span>
          <span>{item.type.toUpperCase()}</span>
          <span className="sep">/</span>
          <span>{item.scope.toUpperCase()}</span>
          {item.group && <span className="suborigin">{item.group}</span>}
        </div>
        <div className="item-path">
          {item.isSymlink && <span className="sym">⇢</span>}
          {item.path}
        </div>
      </button>
    );
  }

  function renderSectionItems(sectionItems: ManagedItem[]) {
    const { ungrouped, groups } = groupByFramework(sectionItems);
    const sortedGroups = Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b));
    return (
      <>
        {sortedGroups.map(([groupName, groupItems]) => (
          <div key={groupName} className="framework-group">
            <button className={`group-header${!collapsedGroups.has(groupName) ? " open" : ""}`} onClick={() => toggleGroup(groupName)}>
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

  const totalVisible = visible.length;

  return (
    <main className="app">
      <aside className="listPane">
        <header className="toolbar">
          <h1>SKILL<span className="accent">X</span></h1>
          <button onClick={refresh}>↻ Refresh</button>
        </header>

        <div className="project-selector">
          <div className="project-parent-input">
            <input
              type="text"
              placeholder="Parent workspace path"
              value={parentInput}
              onChange={(e) => setParentInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void loadProjects(parentInput);
              }}
            />
            <button onClick={() => void loadProjects(parentInput)}>Scan</button>
          </div>
          <select
            value={activeCwd}
            onChange={(e) => {
              setActiveCwd(e.target.value);
              setSelected([]);
            }}
          >
            <option value="">[Server CWD] {parentPath ? `(${parentPath.split("/").pop()})` : ""}</option>
            {projects.map((p) => (
              <option key={p.path} value={p.path}>
                {p.name} {p.hasSkills ? "★" : ""}
              </option>
            ))}
          </select>
        </div>

        {warnings.length > 0 && (
          <button className="warning-header" onClick={() => setWarningsExpanded((v) => !v)}>
            <span>⚠ {warnings.length} scan warning{warnings.length > 1 ? "s" : ""}</span>
            <span>{warningsExpanded ? "▾" : "▸"}</span>
          </button>
        )}
        {warningsExpanded && warnings.length > 0 && (
          <div className="warning-list">
            {warnings.map((w) => (
              <div key={w.path} className="warning-item">
                <span className="warning-path">{w.path}</span>
                <span className="warning-msg">{w.message}</span>
              </div>
            ))}
          </div>
        )}
        {error && <div className="error">✕ {error}</div>}

        <div className="filters">
          <input
            placeholder="Search name or path"
            value={filters.query}
            onChange={set("query")}
          />
          <div className="filter-row">
            <select value={filters.source} onChange={set("source")}>
              <option value="">All src</option>
              <option value="codex">Codex</option>
              <option value="claude">Claude</option>
              <option value="gemini">Agents</option>
            </select>
            <select value={filters.scope} onChange={set("scope")}>
              <option value="">All scope</option>
              <option value="global">Global</option>
              <option value="user">User</option>
              <option value="project">Project</option>
              <option value="unknown">Unknown</option>
            </select>
            <select value={filters.type} onChange={set("type")}>
              <option value="">All type</option>
              <option value="skill">Skill</option>
              <option value="plugin">Plugin</option>
            </select>
          </div>
          <div className="filter-row">
            <select value={filters.origin} onChange={set("origin")}>
              <option value="">All origin</option>
              <option value="gstack">Gstack</option>
              <option value="superpowers">Superpowers</option>
            </select>
            <select value={filters.status} onChange={set("status")}>
              <option value="">All status</option>
              <option value="active">Active</option>
              <option value="trashed">Trashed</option>
              <option value="missing-target">Missing</option>
              <option value="invalid">Invalid</option>
            </select>
            <select value={filters.symlink} onChange={set("symlink")}>
              <option value="">Symlink: any</option>
              <option value="yes">Symlink: yes</option>
              <option value="no">Symlink: no</option>
            </select>
          </div>
        </div>

        <div className="list-header">
          <span>{totalVisible} item{totalVisible !== 1 ? "s" : ""}{filters.status ? ` · ${filters.status}` : ""}</span>
        </div>

        <div className="items">
          {sections.map((section) => (
            <div key={section.key} className="section-group">
              <button
                className={`section-header${!collapsedSections.has(section.key) ? " open" : ""}`}
                onClick={() => toggleSection(section.key)}
              >
                <span className="section-toggle">{collapsedSections.has(section.key) ? "▸" : "▾"}</span>
                <span className="section-label">{section.label}</span>
                <span className="section-count">{section.items.length}</span>
              </button>
              {!collapsedSections.has(section.key) && renderSectionItems(section.items)}
            </div>
          ))}
        </div>
      </aside>

      <section className="detailPane">
        {selected.length === 0 && <div className="empty">Select one or two items</div>}
        {selected.map((id) => {
          const detail = details[id];
          if (!detail) return null;
          const manifestText = detail.manifest ? JSON.stringify(detail.manifest, null, 2) : null;
          const contentFilename = detail.readmePath?.endsWith("SKILL.md") ? "SKILL.md" : "README.md";
          return (
            <article className="detail" key={id}>
              <header>
                <div>
                  <h2>{detail.name.toUpperCase()}</h2>
                  <div className="detail-sub">
                    {detail.source === "gemini" ? "agents" : detail.source} · {detail.type} · {detail.scope} · {detail.isSymlink ? "symlink" : "direct"}
                    {detail.group && <> · <span className="origin-accent">{detail.group}</span></>}
                  </div>
                </div>
                <div className="action-row">
                  <button className="btn-close" onClick={() => setSelected((cur) => cur.filter((c) => c !== id))}>×</button>
                  <button onClick={() => void copyToClipboard(detail.path)}>Copy Path</button>
                  <button className="btn-danger" onClick={() => void trash(id)}>Trash</button>
                </div>
              </header>

              {detail.isDuplicate && (
                <div className="duplicate-warning">
                  ⚠ A skill with this name exists in another scope. Claude may load either version unpredictably.
                </div>
              )}

              <dl>
                <dt>Source</dt><dd>{detail.source === "gemini" ? "AGENTS" : detail.source.toUpperCase()}</dd>
                <dt>Type</dt><dd>{detail.type.toUpperCase()}</dd>
                <dt>Scope</dt><dd>{detail.scope.toUpperCase()}</dd>
                {detail.origin && <><dt>Origin</dt><dd>{detail.origin}</dd></>}
                {detail.group && <><dt>Group</dt><dd>{detail.group}</dd></>}
                <dt>Status</dt>
                <dd className={detail.status === "active" ? "status-active" : ""}>
                  {detail.status === "active" ? "● " : ""}{detail.status.toUpperCase()}
                </dd>
                <dt>Path</dt><dd className="mono">{detail.path}</dd>
                {detail.isSymlink && (
                  <><dt>Symlink</dt><dd className="mono"><span className="sym-path">⇢</span>{detail.targetPath ?? "missing target"}</dd></>
                )}
              </dl>

              {detail.summary && (
                <>
                  <div className="section-label-detail">Summary</div>
                  <div className="summary-block"><pre>{detail.summary}</pre></div>
                </>
              )}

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

              {manifestText && (
                <>
                  <div className="section-label-detail">Manifest</div>
                  <div className="fulltext-block">
                    <div className="fulltext-toolbar">
                      <span className="fulltext-filename">manifest.json</span>
                      <button onClick={() => void copyToClipboard(manifestText)}>Copy</button>
                    </div>
                    <pre>{manifestText}</pre>
                  </div>
                </>
              )}
            </article>
          );
        })}
      </section>
    </main>
  );
}
