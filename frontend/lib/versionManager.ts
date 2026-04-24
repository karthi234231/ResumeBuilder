import type { ResumeData } from "@/types/resume";

const VERSIONS_INDEX_KEY = "resumeforge-versions-index";
const VERSION_PREFIX = "resumeforge-version-";

export interface ResumeVersion {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  template: string;
  resumeSnapshot: ResumeData;
  tags: string[];
  isStarred: boolean;
}

function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function getIndex(): string[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(VERSIONS_INDEX_KEY) ?? "[]");
  } catch {
    return [];
  }
}

function setIndex(ids: string[]): void {
  localStorage.setItem(VERSIONS_INDEX_KEY, JSON.stringify(ids));
}

export function saveVersion(
  resume: ResumeData,
  template: string,
  name?: string
): ResumeVersion {
  const id = uid();
  const now = Date.now();
  const version: ResumeVersion = {
    id,
    name: name ?? `Version ${new Date(now).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`,
    createdAt: now,
    updatedAt: now,
    template,
    resumeSnapshot: JSON.parse(JSON.stringify(resume)),
    tags: [],
    isStarred: false,
  };
  // LOGIC-07: Handle localStorage QuotaExceededError gracefully
  try {
    localStorage.setItem(VERSION_PREFIX + id, JSON.stringify(version));
  } catch (e) {
    if (e instanceof DOMException && (e.name === "QuotaExceededError" || e.name === "NS_ERROR_DOM_QUOTA_REACHED")) {
      // Auto-prune oldest non-starred version, then retry once
      const oldest = getAllVersions().filter((v) => !v.isStarred).at(-1);
      if (oldest) {
        deleteVersion(oldest.id);
      }
      try {
        localStorage.setItem(VERSION_PREFIX + id, JSON.stringify(version));
      } catch {
        // Storage still full even after pruning — silently skip saving
        return version;
      }
    } else {
      throw e;
    }
  }
  const index = getIndex();
  index.unshift(id);
  setIndex(index);
  return version;
}

export function getAllVersions(): ResumeVersion[] {
  if (typeof window === "undefined") return [];
  return getIndex()
    .map((id) => {
      try {
        const raw = localStorage.getItem(VERSION_PREFIX + id);
        return raw ? (JSON.parse(raw) as ResumeVersion) : null;
      } catch {
        return null;
      }
    })
    .filter((v): v is ResumeVersion => v !== null);
}

export function getVersion(id: string): ResumeVersion | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(VERSION_PREFIX + id);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function updateVersion(id: string, patch: Partial<ResumeVersion>): void {
  const v = getVersion(id);
  if (!v) return;
  const updated = { ...v, ...patch, updatedAt: Date.now() };
  localStorage.setItem(VERSION_PREFIX + id, JSON.stringify(updated));
}

export function deleteVersion(id: string): void {
  localStorage.removeItem(VERSION_PREFIX + id);
  setIndex(getIndex().filter((i) => i !== id));
}

export function cloneVersion(id: string): ResumeVersion | null {
  const v = getVersion(id);
  if (!v) return null;
  const newId = uid();
  const now = Date.now();
  const copy: ResumeVersion = {
    ...v,
    id: newId,
    name: `${v.name} (copy)`,
    createdAt: now,
    updatedAt: now,
    isStarred: false,
  };
  localStorage.setItem(VERSION_PREFIX + newId, JSON.stringify(copy));
  const index = getIndex();
  const origIdx = index.indexOf(id);
  if (origIdx >= 0) {
    index.splice(origIdx + 1, 0, newId);
  } else {
    index.unshift(newId);
  }
  setIndex(index);
  return copy;
}

export function toggleStar(id: string): void {
  const v = getVersion(id);
  if (!v) return;
  updateVersion(id, { isStarred: !v.isStarred });
}
