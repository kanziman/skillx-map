export type SkillSource = "codex" | "claude" | "gemini";
export type ManagedItemType = "skill" | "plugin";
export type ManagedItemScope = "global" | "user" | "project" | "unknown";
export type ManagedItemStatus = "active" | "trashed" | "missing-target" | "invalid";
export type ManagedItemOrigin = "plugin" | "symlink_group" | "independent";

export type ManagedItem = {
  id: string;
  source: SkillSource;
  type: ManagedItemType;
  scope: ManagedItemScope;
  name: string;
  path: string;
  isSymlink: boolean;
  targetPath?: string;
  status: ManagedItemStatus;
  origin?: ManagedItemOrigin;
  group?: string;
  isDuplicate?: boolean;
  summary?: string;
  content?: string;
  manifestPath?: string;
  manifest?: unknown;
  readmePath?: string;
  updatedAt?: string;
};

export type ScanWarning = {
  path: string;
  message: string;
};

export type ScanResult = {
  items: ManagedItem[];
  warnings: ScanWarning[];
};

export type AdapterSearchRoot = {
  scope: ManagedItemScope;
  path: string;
};

export type ScanOptions = {
  cwd: string;
  homeDir: string;
  codexRoots?: AdapterSearchRoot[];
  claudeRoots?: AdapterSearchRoot[];
  geminiRoots?: AdapterSearchRoot[];
};

export type TrashManifest = {
  trashId: string;
  item: ManagedItem;
  originalPath: string;
  trashedPath: string;
  trashedAt: string;
};
