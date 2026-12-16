import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Mongo ids arrive as strings, ObjectIds, or `{ _id | id | $oid }`. */
export function toEntityId(value: unknown): string {
  if (value == null || value === "") return "";
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  if (typeof value === "object") {
    const record = value as { $oid?: unknown; _id?: unknown; id?: unknown; toHexString?: () => string };
    if (typeof record.$oid === "string") return record.$oid;
    if (typeof record.toHexString === "function") {
      const hex = record.toHexString();
      if (hex) return hex;
    }
    if (record._id != null && record._id !== value) return toEntityId(record._id);
    if (record.id != null && record.id !== value) return toEntityId(record.id);
  }
  return "";
}

/** Media library paths the API will store. Browser blob/data URLs are not persisted. */
export function persistedMediaPath(media: { filePath?: unknown; url?: unknown } | null | undefined): string {
  const raw = media?.filePath || media?.url;
  if (typeof raw !== "string") return "";
  const path = raw.trim();
  if (!path || path.startsWith("blob:") || path.startsWith("data:")) return "";
  // A local upload served as an absolute URL must be stored as /uploads/...
  // or the API will treat it as a remote file and skip HLS processing.
  if (path.startsWith("http://") || path.startsWith("https://")) {
    const uploadPath = path.match(/\/uploads\/[^\s?#]+/);
    if (uploadPath) return uploadPath[0];
  }
  return path;
}

const VIDEO_QUALITIES = new Set(["144p", "240p", "360p", "480p", "720p", "1080p", "1440p", "2160p"]);

/** Movie/episode `videoQualities.quality` must match the API enum. */
export function apiVideoQuality(quality: string): string | null {
  const normalized = String(quality || "").trim().toLowerCase().replace(/\s+/g, "");
  const aliased = normalized === "4k" ? "2160p" : normalized === "2k" ? "1440p" : normalized;
  return VIDEO_QUALITIES.has(aliased) ? aliased : null;
}

export function formatPlanName(plan?: string): string {
  if (!plan) return "Free";
  const p = String(plan).trim();
  if (!p || p.toLowerCase() === "free") return "Free";
  if (p.toLowerCase() === "vip") return "VIP";
  if (p.toLowerCase() === "standard") return "Standard";
  if (p.toLowerCase() === "premium") return "Premium";
  if (p.toLowerCase() === "basic") return "Basic";
  return p
    .split(" ")
    .map((w) => (w.toLowerCase() === "vip" ? "VIP" : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()))
    .join(" ");
}

export function clearAppAuthSession(queryClient?: any) {
  const keysToRemove = [
    "appUser",
    "user",
    "appAccessToken",
    "accessToken",
    "refreshToken",
    "ott_active_profile",
  ];
  keysToRemove.forEach((key) => {
    try {
      localStorage.removeItem(key);
    } catch {}
  });

  if (queryClient) {
    try {
      queryClient.clear();
    } catch {}
  }

  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("user-updated"));
    window.dispatchEvent(new Event("profile-changed"));
    window.dispatchEvent(new Event("storage"));
  }
}

