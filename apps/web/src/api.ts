import type { ManagedItem, ScanResult, TrashManifest } from "@skillx/core";

export async function fetchScan(): Promise<ScanResult> {
  const response = await fetch("/api/scan");
  if (!response.ok) throw new Error(await response.text());
  return response.json() as Promise<ScanResult>;
}

export async function fetchInspect(id: string): Promise<ManagedItem> {
  const response = await fetch(`/api/items/${id}`);
  if (!response.ok) throw new Error(await response.text());
  return response.json() as Promise<ManagedItem>;
}

export async function trashItem(id: string): Promise<TrashManifest> {
  const response = await fetch(`/api/items/${id}/trash`, { method: "POST" });
  if (!response.ok) throw new Error(await response.text());
  return response.json() as Promise<TrashManifest>;
}
