import type { Locale } from "./money";

export const TZ = "Asia/Baghdad";
const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });

/** Calendar date in Baghdad as YYYY-MM-DD. */
export const baghdadDate = (d: Date = new Date()) => ymd.format(d);
export const baghdadHour = (d: Date = new Date()) =>
  Number(new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", hour12: false }).format(d));

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
/** 0 = Sunday … 6 = Saturday */
export const weekday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();
export const daysBetween = (a: string, b: string) =>
  Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
/** Instant at which a Baghdad calendar day starts (UTC+3, no daylight saving). */
export const startOfDay = (date: string) => new Date(`${date}T00:00:00+03:00`);

const tag = (l: Locale) => (l === "ar" ? "ar-IQ-u-nu-latn" : "en-GB");
export const formatDate = (date: string, l: Locale, opts: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }) =>
  new Intl.DateTimeFormat(tag(l), { timeZone: "UTC", ...opts }).format(new Date(`${date}T00:00:00Z`));
export const formatInstant = (d: Date | string, l: Locale) =>
  new Intl.DateTimeFormat(tag(l), { timeZone: TZ, day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(d));
export const weekdayName = (i: number, l: Locale, style: "short" | "long" = "short") =>
  new Intl.DateTimeFormat(tag(l), { timeZone: "UTC", weekday: style }).format(new Date(Date.UTC(2024, 0, 7 + i)));
