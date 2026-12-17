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

/**
 * Units stored on SubscriptionPlan.duration. The count is durationValue.
 * These spellings match the API (`Day`, `Week`, `Month`, `Year`, `Forever`).
 */
export const BILLING_INTERVALS = ["Day", "Week", "Month", "Year", "Forever"] as const;
export type BillingInterval = (typeof BILLING_INTERVALS)[number];

const INTERVAL_ALIASES: Record<string, BillingInterval> = {
  d: "Day",
  day: "Day",
  days: "Day",
  daily: "Day",
  w: "Week",
  wk: "Week",
  wks: "Week",
  week: "Week",
  weeks: "Week",
  weekly: "Week",
  mo: "Month",
  mon: "Month",
  month: "Month",
  months: "Month",
  monthly: "Month",
  y: "Year",
  yr: "Year",
  yrs: "Year",
  year: "Year",
  years: "Year",
  yearly: "Year",
  annual: "Year",
  annually: "Year",
  forever: "Forever",
  lifetime: "Forever",
  permanent: "Forever",
};

export function parsePlanDuration(source?: {
  duration?: unknown;
  durationValue?: unknown;
  interval?: unknown;
  billingInterval?: unknown;
  durationLabel?: unknown;
} | null): { interval: BillingInterval; count: number } {
  const raw = String(
    source?.duration ?? source?.interval ?? source?.billingInterval ?? source?.durationLabel ?? ""
  ).trim();
  const counted = raw.match(/^(\d+)\s*([a-z]+)$/i);
  const token = (counted ? counted[2] : raw).toLowerCase();
  const embedded = counted ? parseInt(counted[1], 10) : undefined;
  const interval = INTERVAL_ALIASES[token] || "Month";

  const explicit = Number(source?.durationValue);
  let count = Number.isFinite(explicit) ? Math.trunc(explicit) : embedded ?? (interval === "Forever" ? 0 : 1);
  if (embedded && embedded !== count && (!Number.isFinite(explicit) || explicit === 1) && embedded !== 1) {
    count = embedded;
  }
  if (interval === "Forever") return { interval, count: Math.max(0, count) };
  if (!Number.isFinite(count) || count < 1) count = 1;
  return { interval, count };
}

/** "1 Year", "3 Months", "Forever". */
export function formatPlanBilling(source?: Parameters<typeof parsePlanDuration>[0]): string {
  const { interval, count } = parsePlanDuration(source);
  if (interval === "Forever") return "Forever";
  const unit = count === 1 ? interval : `${interval}s`;
  return `${count} ${unit}`;
}

/** Price suffix: "Year", "3 Months", "Forever". */
export function formatPlanUnit(source?: Parameters<typeof parsePlanDuration>[0]): string {
  const { interval, count } = parsePlanDuration(source);
  if (interval === "Forever") return "Forever";
  return count === 1 ? interval : `${count} ${interval}s`;
}

export function planLimitSummary(limit?: {
  ads?: boolean;
  downloadStatus?: boolean;
  deviceLimit?: boolean;
  deviceLimitCount?: number;
  profileLimit?: boolean;
  profileLimitCount?: number;
  videoCast?: boolean;
  q480p?: boolean;
  q720p?: boolean;
  q1080p?: boolean;
  q1440p?: boolean;
  q2k?: boolean;
  q4k?: boolean;
} | null): string {
  if (!limit) return "—";
  const parts: string[] = [];
  if (limit.ads) parts.push("Ads");
  else parts.push("No ads");
  if (limit.downloadStatus) parts.push("Downloads");
  if (limit.videoCast) parts.push("Cast");
  if (limit.deviceLimit) parts.push(`${limit.deviceLimitCount ?? 1} device${(limit.deviceLimitCount ?? 1) === 1 ? "" : "s"}`);
  if (limit.profileLimit) parts.push(`${limit.profileLimitCount ?? 1} profile${(limit.profileLimitCount ?? 1) === 1 ? "" : "s"}`);
  const qualities = [
    limit.q480p && "480p",
    limit.q720p && "720p",
    limit.q1080p && "1080p",
    limit.q1440p && "1440p",
    limit.q2k && "2K",
    limit.q4k && "4K",
  ].filter(Boolean);
  if (qualities.length) parts.push(qualities.join("/"));
  return parts.join(" · ");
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

