/**
 * `next_billing_date` is a calendar date (YYYY-MM-DD), not an instant.
 * These helpers use pure date arithmetic so local time zones never shift it.
 */

export type CalendarDate = string;

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];
const DAY_MS = 86_400_000;

function parts(date: CalendarDate): [number, number, number] | null {
  const match = DATE_RE.exec(date);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const utc = Date.UTC(year, month - 1, day);
  const check = new Date(utc);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return [year, month, day];
}

export function isValidCalendarDate(date: string): boolean {
  return parts(date) !== null;
}

/** Local calendar date today, formatted as YYYY-MM-DD without UTC conversion. */
export function todayCalendarDate(now = new Date()): CalendarDate {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDays(date: CalendarDate, days: number): CalendarDate {
  const p = parts(date);
  if (!p) return date;
  const shifted = new Date(Date.UTC(p[0], p[1] - 1, p[2] + days));
  return `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(
    2,
    "0",
  )}-${String(shifted.getUTCDate()).padStart(2, "0")}`;
}

/** Whole calendar days from `from` until `date` (negative if in the past). */
export function daysUntil(date: CalendarDate, from: CalendarDate = todayCalendarDate()): number {
  const a = parts(date);
  const b = parts(from);
  if (!a || !b) return 0;
  return Math.round((Date.UTC(a[0], a[1] - 1, a[2]) - Date.UTC(b[0], b[1] - 1, b[2])) / DAY_MS);
}

/** Human-readable calendar date, e.g. "Jan 15, 2027", with no time zone shift. */
export function formatCalendarDate(date: CalendarDate): string {
  const p = parts(date);
  if (!p) return date;
  return `${MONTHS[p[1] - 1]} ${p[2]}, ${p[0]}`;
}

/** Format an RFC 3339 timestamp from the API for display. */
export function formatTimestamp(iso: string): string {
  const value = new Date(iso);
  if (Number.isNaN(value.getTime())) return iso;
  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(value);
}
