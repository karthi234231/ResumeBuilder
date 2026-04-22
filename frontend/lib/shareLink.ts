const SHARE_PREFIX = "resumeforge-share-";
const SHARE_INDEX = "resumeforge-shares";

export interface ShareRecord {
  slug: string;
  createdAt: number;
  expiresAt: number | null;
  views: number;
  lastViewed: number | null;
  label: string;
  resumeData: string; // JSON stringified resume
  isAnonymous: boolean;
}

export interface ShareAnalytics {
  totalViews: number;
  lastViewed: string | null;
  daysActive: number;
  slug: string;
}

function generateSlug(length = 10): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  return Array.from({ length }, () =>
    chars[Math.floor(Math.random() * chars.length)]
  ).join("");
}

export function createShareLink(
  resumeData: object,
  options: {
    label?: string;
    expiresInDays?: number | null;
    isAnonymous?: boolean;
  } = {}
): ShareRecord {
  const slug = generateSlug();
  const record: ShareRecord = {
    slug,
    createdAt: Date.now(),
    expiresAt: options.expiresInDays
      ? Date.now() + options.expiresInDays * 86_400_000
      : null,
    views: 0,
    lastViewed: null,
    label: options.label || "My Resume",
    resumeData: JSON.stringify(resumeData),
    isAnonymous: options.isAnonymous ?? false,
  };
  if (typeof window !== "undefined") {
    localStorage.setItem(SHARE_PREFIX + slug, JSON.stringify(record));
    const index: string[] = JSON.parse(
      localStorage.getItem(SHARE_INDEX) || "[]"
    );
    if (!index.includes(slug)) {
      index.push(slug);
      localStorage.setItem(SHARE_INDEX, JSON.stringify(index));
    }
  }
  return record;
}

export function getShareRecord(slug: string): ShareRecord | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(SHARE_PREFIX + slug);
  if (!raw) return null;
  try {
    const record: ShareRecord = JSON.parse(raw);
    if (record.expiresAt && Date.now() > record.expiresAt) return null;
    return record;
  } catch {
    return null;
  }
}

export function recordView(slug: string): void {
  if (typeof window === "undefined") return;
  const record = getShareRecord(slug);
  if (!record) return;
  record.views += 1;
  record.lastViewed = Date.now();
  localStorage.setItem(SHARE_PREFIX + slug, JSON.stringify(record));
}

export function getAllShares(): ShareRecord[] {
  if (typeof window === "undefined") return [];
  const index: string[] = JSON.parse(
    localStorage.getItem(SHARE_INDEX) || "[]"
  );
  return index
    .map((slug) => getShareRecord(slug))
    .filter((r): r is ShareRecord => r !== null);
}

export function deleteShare(slug: string): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(SHARE_PREFIX + slug);
  const index: string[] = JSON.parse(
    localStorage.getItem(SHARE_INDEX) || "[]"
  );
  localStorage.setItem(
    SHARE_INDEX,
    JSON.stringify(index.filter((s) => s !== slug))
  );
}

export function getShareAnalytics(record: ShareRecord): ShareAnalytics {
  const daysActive = Math.floor((Date.now() - record.createdAt) / 86_400_000);
  return {
    totalViews: record.views,
    lastViewed: record.lastViewed
      ? new Date(record.lastViewed).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : null,
    daysActive,
    slug: record.slug,
  };
}

export function getShareUrl(slug: string): string {
  if (typeof window === "undefined") return `/r/${slug}`;
  return `${window.location.origin}/r/${slug}`;
}
