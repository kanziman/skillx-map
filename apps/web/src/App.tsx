import { useCallback, useEffect, useMemo, useState } from "react";
import type { ManagedItem, ScanWarning } from "@skillx/core";
import { fetchInspect, fetchScan, trashItem } from "./api.js";

type Filters = {
  query: string;
  source: string;
  scope: string;
  type: string;
  symlink: string;
  status: string;
};

const emptyFilters: Filters = { query: "", source: "", scope: "", type: "", symlink: "", status: "active" };

export function App() {
  const [items, setItems] = useState<ManagedItem[]>([]);
  const [warnings, setWarnings] = useState<ScanWarning[]>([]);
  const [filters, setFilters] = useState(emptyFilters);
  const [selected, setSelected] = useState<string[]>([]);
  const [details, setDetails] = useState<Record<string, ManagedItem>>({});
  const [error, setError] = useState<string>();

  const refresh = useCallback(async () => {
    try {
      const result = await fetchScan();
      setItems(result.items);
      setWarnings(result.warnings);
      setError(undefined);
    } catch (scanError) {
      setError(scanError instanceof Error ? scanError.message : String(scanError));
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, []);

  const visible = useMemo(() => {
    return items.filter((item) => {
      if (filters.status && item.status !== filters.status) return false;
      if (filters.source && item.source !== filters.source) return false;
      if (filters.scope && item.scope !== filters.scope) return false;
      if (filters.type && item.type !== filters.type) return false;
      if (filters.symlink === "yes" && !item.isSymlink) return false;
      if (filters.symlink === "no" && item.isSymlink) return false;
      if (filters.query && !`${item.name} ${item.path}`.toLowerCase().includes(filters.query.toLowerCase())) return false;
      return true;
    });
  }, [filters, items]);

  async function toggleItem(item: ManagedItem) {
    const next = selected.includes(item.id)
      ? selected.filter((id) => id !== item.id)
      : selected.length < 2
        ? [...selected, item.id]
        : selected;
    setSelected(next);
    if (!details[item.id]) {
      setDetails((current) => ({ ...current, [item.id]: item }));
      const detail = await fetchInspect(item.id);
      setDetails((current) => ({ ...current, [item.id]: detail }));
    }
  }

  async function trash(id: string) {
    const detail = details[id] ?? items.find((item) => item.id === id);
    if (!detail) return;
    const confirmed = window.confirm(`Move ${detail.name} to skillX trash?\n\n${detail.source} ${detail.scope}\n${detail.path}`);
    if (!confirmed) return;
    try {
      await trashItem(id);
      setSelected((current) => current.filter((candidate) => candidate !== id));
      await refresh();
    } catch (trashError) {
      setError(trashError instanceof Error ? trashError.message : String(trashError));
    }
  }

  return (
    <main className="app">
      <aside className="listPane">
        <header className="toolbar">
          <h1>skillX</h1>
          <button onClick={refresh}>Refresh</button>
        </header>
        {warnings.length > 0 ? <div className="warning">{warnings.length} scan warning(s)</div> : null}
        {error ? <div className="error">{error}</div> : null}
        <div className="filters">
          <input placeholder="Search name or path" value={filters.query} onChange={(event) => setFilters({ ...filters, query: event.target.value })} />
          <select value={filters.source} onChange={(event) => setFilters({ ...filters, source: event.target.value })}>
            <option value="">All sources</option>
            <option value="codex">Codex</option>
            <option value="claude">Claude</option>
            <option value="gemini">Gemini</option>
          </select>
          <select value={filters.scope} onChange={(event) => setFilters({ ...filters, scope: event.target.value })}>
            <option value="">All scopes</option>
            <option value="global">Global</option>
            <option value="user">User</option>
            <option value="project">Project</option>
            <option value="unknown">Unknown</option>
          </select>
          <select value={filters.type} onChange={(event) => setFilters({ ...filters, type: event.target.value })}>
            <option value="">All types</option>
            <option value="skill">Skill</option>
            <option value="plugin">Plugin</option>
          </select>
          <select value={filters.symlink} onChange={(event) => setFilters({ ...filters, symlink: event.target.value })}>
            <option value="">Symlink: any</option>
            <option value="yes">Symlink: yes</option>
            <option value="no">Symlink: no</option>
          </select>
          <select value={filters.status} onChange={(event) => setFilters({ ...filters, status: event.target.value })}>
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="trashed">Trashed</option>
            <option value="missing-target">Missing target</option>
            <option value="invalid">Invalid</option>
          </select>
        </div>
        <div className="items">
          {visible.map((item) => (
            <button className={selected.includes(item.id) ? "item selected" : "item"} key={item.id} onClick={() => void toggleItem(item)}>
              <strong>{item.name}</strong>
              <span>{item.source} / {item.type} / {item.scope}</span>
              <small>{item.isSymlink ? "symlink" : "direct"} · {item.path}</small>
            </button>
          ))}
        </div>
      </aside>
      <section className={selected.length === 2 ? "detailPane two" : "detailPane"}>
        {selected.length === 0 ? <div className="empty">Select one or two items.</div> : null}
        {selected.map((id) => {
          const detail = details[id];
          if (!detail) return null;
          return (
            <article className="detail" key={id}>
              <header>
                <h2>{detail.name}</h2>
                <button onClick={() => void trash(id)}>Trash</button>
              </header>
              <dl>
                <dt>Source</dt><dd>{detail.source}</dd>
                <dt>Type</dt><dd>{detail.type}</dd>
                <dt>Scope</dt><dd>{detail.scope}</dd>
                <dt>Status</dt><dd>{detail.status}</dd>
                <dt>Path</dt><dd>{detail.path}</dd>
                <dt>Symlink</dt><dd>{detail.isSymlink ? `Yes -> ${detail.targetPath ?? "missing target"}` : "No"}</dd>
              </dl>
              {detail.summary ? <pre>{detail.summary}</pre> : null}
              {detail.manifest ? <pre>{JSON.stringify(detail.manifest, null, 2)}</pre> : null}
            </article>
          );
        })}
      </section>
    </main>
  );
}
