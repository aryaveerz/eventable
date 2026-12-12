import { format, isSameDay, isValid, parseISO } from "date-fns";
import type { TargetValue } from "./types";

function parseSafeDate(isoString: string | null | undefined): Date | null {
  if (!isoString) return null;
  const parsed = parseISO(isoString);
  if (isValid(parsed)) return parsed;
  const fallback = new Date(isoString);
  return isValid(fallback) ? fallback : null;
}

export function formatDate(isoString: string | null | undefined, pattern = "MMM d, yyyy"): string {
  const date = parseSafeDate(isoString);
  if (!date) return "N/A";
  return format(date, pattern);
}

export function formatDateTime(isoString: string | null | undefined): string {
  const date = parseSafeDate(isoString);
  if (!date) return "N/A";
  return format(date, "MMM d, yyyy, HH:mm");
}

export function formatDateRange(
  startIso: string | null | undefined,
  endIso: string | null | undefined
): string {
  const start = parseSafeDate(startIso);
  const end = parseSafeDate(endIso);
  if (!start && !end) return "Dates TBD";
  if (start && !end) return format(start, "MMM d, yyyy");
  if (!start && end) return format(end, "MMM d, yyyy");
  if (!start || !end) return "Dates TBD";

  if (isSameDay(start, end)) {
    return `${format(start, "MMM d, yyyy")} (${format(start, "HH:mm")} to ${format(end, "HH:mm")})`;
  }
  return `${format(start, "MMM d")} to ${format(end, "MMM d, yyyy")}`;
}

export function formatTargetValue(target: TargetValue | null | undefined): string {
  if (!target) return "Not set";
  if (target.type === "boolean") {
    return target.value ? "Required (Yes)" : "Not required (No)";
  }
  return `Target: ${target.value}`;
}

export function formatPercent(value: number | null | undefined): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "0%";
  const clamped = Math.max(0, Math.min(100, value));
  return `${Math.round(clamped)}%`;
}
