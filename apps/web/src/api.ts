import type { ManagedItem, ScanResult, TrashManifest } from "@skillx-map/core";

export type ProjectCandidate = {
  name: string;
  path: string;
  hasSkills: boolean;
};

export type ProjectsResult = {
  parentPath: string;
  projects: ProjectCandidate[];
};

export async function fetchProjects(parent?: string): Promise<ProjectsResult> {
  const url = parent ? `/api/projects?parent=${encodeURIComponent(parent)}` : "/api/projects";
  const response = await fetch(url);
  if (!response.ok) throw new Error(await response.text());
  return response.json() as Promise<ProjectsResult>;
}

export async function fetchScan(cwd?: string): Promise<ScanResult> {
  const url = cwd ? `/api/scan?cwd=${encodeURIComponent(cwd)}` : "/api/scan";
  const response = await fetch(url);
  if (!response.ok) throw new Error(await response.text());
  return response.json() as Promise<ScanResult>;
}

export async function fetchInspect(id: string, cwd?: string): Promise<ManagedItem> {
  const url = cwd ? `/api/items/${id}?cwd=${encodeURIComponent(cwd)}` : `/api/items/${id}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(await response.text());
  return response.json() as Promise<ManagedItem>;
}

export async function trashItem(id: string, cwd?: string): Promise<TrashManifest> {
  const url = cwd ? `/api/items/${id}/trash?cwd=${encodeURIComponent(cwd)}` : `/api/items/${id}/trash`;
  const response = await fetch(url, { method: "POST" });
  if (!response.ok) throw new Error(await response.text());
  return response.json() as Promise<TrashManifest>;
}
