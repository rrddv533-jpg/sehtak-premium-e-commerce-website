import { addDays, baghdadDate, daysBetween } from "@/lib/dates";
type Q = Record<string, string | string[] | undefined>;
export const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
const isDate = (s: string) => /^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(Date.parse(s));
export type RangeKey = "today" | "7" | "30" | "month" | "custom";
export function readRange(q: Q, fallback: RangeKey = "30"): { key: RangeKey; from: string; to: string } {
  const today = baghdadDate(), a = one(q.from), b = one(q.to);
  if (isDate(a) && isDate(b) && a <= b && daysBetween(a, b) <= 1100) return { key: "custom", from: a, to: b };
  const k = (["today", "7", "30", "month"].includes(one(q.range)) ? one(q.range) : fallback) as RangeKey;
  return { key: k, to: today, from: k === "today" ? today : k === "7" ? addDays(today, -6) : k === "month" ? `${today.slice(0, 8)}01` : addDays(today, -29) };
}
