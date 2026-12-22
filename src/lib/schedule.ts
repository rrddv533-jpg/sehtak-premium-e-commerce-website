import { addDays, baghdadDate, baghdadHour, daysBetween, weekday } from "./dates";
import { percentOf, roundCash } from "./money";
import type { Settings } from "./settings";

/* Pure subscription arithmetic: which days, how many cans on each, and what it costs. */

export type SchedulePlan = {
  startDate: string; weeks: number; deliveryDays: number[]; everyWeeks?: number;
  items: { variantId: string; qty: number }[]; // per week
};
export type PlannedDelivery = { deliverOn: string; cans: number; items: { variantId: string; qty: number }[] };

/** Earliest date we can still promise, honouring lead time and today's cut-off hour. */
export function earliestDate(c: Pick<Settings["commerce"], "leadDays" | "cutoffHour">, now = new Date()): string {
  return addDays(baghdadDate(now), c.leadDays + (baghdadHour(now) >= c.cutoffHour ? 1 : 0));
}

/** Fewest deliveries per week so that no can waits longer than the approved shelf life. */
export function minDeliveriesPerWeek(shelfLifeDays: number | null, maxDaysPerDelivery: number): number {
  const days = Math.max(1, Math.min(shelfLifeDays ?? maxDaysPerDelivery, maxDaysPerDelivery, 7));
  return Math.ceil(7 / days);
}

/** Splits a weekly mix over n deliveries, as evenly as whole cans allow. */
export function splitItems(items: { variantId: string; qty: number }[], n: number) {
  const out: { variantId: string; qty: number }[][] = Array.from({ length: n }, () => []);
  let cursor = 0;
  for (const it of items) for (let k = 0; k < it.qty; k++) {
    const slot = out[cursor % n]; cursor++;
    const hit = slot.find((s) => s.variantId === it.variantId);
    if (hit) hit.qty++; else slot.push({ variantId: it.variantId, qty: 1 });
  }
  return out;
}

export function buildSchedule(p: SchedulePlan): PlannedDelivery[] {
  const days = [...new Set(p.deliveryDays)].sort();
  if (!days.length || !p.items.length || p.weeks < 1) return [];
  const parts = splitItems(p.items, days.length);
  const out: PlannedDelivery[] = [];
  const end = addDays(p.startDate, p.weeks * 7 - 1);
  for (let d = p.startDate; d <= end; d = addDays(d, 1)) {
    const idx = days.indexOf(weekday(d));
    if (idx < 0) continue;
    // Cadence is measured from the start date, so each block of 7 days carries one full weekly mix.
    if (Math.floor(daysBetween(p.startDate, d) / 7) % (p.everyWeeks ?? 1) !== 0) continue;
    const items = parts[idx];
    const cans = items.reduce((n, i) => n + i.qty, 0);
    if (cans) out.push({ deliverOn: d, cans, items });
  }
  return out;
}

export function subscriptionCost(i: { weeklyList: number; discountPct: number; deliveriesPerWeek: number; deliveryFee: number; freeThreshold: number | null; weeks: number; roundingIqd: number }) {
  const saving = roundCash(percentOf(i.weeklyList, i.discountPct), i.roundingIqd);
  const weeklyGoods = i.weeklyList - saving;
  const perDelivery = i.deliveriesPerWeek ? weeklyGoods / i.deliveriesPerWeek : 0;
  const fee = i.freeThreshold != null && perDelivery >= i.freeThreshold ? 0 : i.deliveryFee;
  const weeklyDelivery = fee * i.deliveriesPerWeek;
  return {
    weeklyGoods, weeklySaving: saving, feePerDelivery: fee, weeklyDelivery,
    weekly: weeklyGoods + weeklyDelivery,
    monthly: (weeklyGoods + weeklyDelivery) * 4,
    total: (weeklyGoods + weeklyDelivery) * i.weeks,
    totalSaving: saving * i.weeks,
    deliveries: i.deliveriesPerWeek * i.weeks,
  };
}
