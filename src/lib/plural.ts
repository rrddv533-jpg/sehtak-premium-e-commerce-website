import type { Locale } from "./money";
/** English: everything but 1. Arabic: only 3 to 10 take the plural; other counts use the singular noun. */
const plural = (n: number, l: Locale) => (l === "ar" ? n % 100 >= 3 && n % 100 <= 10 : n !== 1);
export const canKey = (n: number, l: Locale) => (plural(n, l) ? "common.cans" : "common.can") as "common.cans";
export const weekKey = (n: number, l: Locale) => (plural(n, l) ? "subs.weeks" : "common.week") as "subs.weeks";
export const perWeekKey = (n: number, l: Locale) => (plural(n, l) ? "subs.perWeek" : "subs.perWeekOne") as "subs.perWeek";
