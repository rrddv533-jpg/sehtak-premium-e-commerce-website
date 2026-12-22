import { and, asc, eq, inArray, isNull, notInArray, or, sql } from "drizzle-orm";
import { db, deliveryDistricts, deliverySlots, orders, type Executor } from "@/db";
import { addDays, baghdadDate, weekday } from "./dates";
import { earliestDate } from "./schedule";
import type { Settings } from "./settings";

export type District = typeof deliveryDistricts.$inferSelect;
export { earliestDate };
export type DeliveryDay = { date: string; full: boolean };

/** Pure: every date in the horizon this district is served on. */
export function serviceDates(d: Pick<District, "deliveryDays">, c: Settings["commerce"], now = new Date()): string[] {
  const start = earliestDate(c, now), last = addDays(baghdadDate(now), c.horizonDays), out: string[] = [];
  for (let x = start; x <= last; x = addDays(x, 1)) if (d.deliveryDays.includes(weekday(x))) out.push(x);
  return out;
}

export async function ordersPerDay(ex: Executor, districtId: string, dates: string[]): Promise<Map<string, number>> {
  if (!dates.length) return new Map();
  const rows = await ex.select({ d: orders.deliveryDate, n: sql<number>`count(*)::int` }).from(orders)
    .where(and(eq(orders.districtId, districtId), inArray(orders.deliveryDate, dates), notInArray(orders.status, ["cancelled", "returned"]))).groupBy(orders.deliveryDate);
  return new Map(rows.map((r) => [r.d, r.n]));
}

export async function deliveryOptions(districtId: string, c: Settings["commerce"]) {
  const [d] = await db.select().from(deliveryDistricts).where(and(eq(deliveryDistricts.id, districtId), eq(deliveryDistricts.isActive, true)));
  if (!d) return null;
  const dates = serviceDates(d, c);
  const load = d.maxDailyOrders != null ? await ordersPerDay(db, d.id, dates) : new Map<string, number>();
  return { days: dates.map((date): DeliveryDay => ({ date, full: d.maxDailyOrders != null && (load.get(date) ?? 0) >= d.maxDailyOrders })), slots: await slotsFor(db, d.id) };
}

/** District-specific windows win; otherwise the shared ones apply. */
export async function slotsFor(ex: Executor, districtId: string) {
  const rows = await ex.select().from(deliverySlots).where(and(eq(deliverySlots.isActive, true), or(isNull(deliverySlots.districtId), eq(deliverySlots.districtId, districtId)))).orderBy(asc(deliverySlots.sort), asc(deliverySlots.startTime));
  const own = rows.filter((r) => r.districtId === districtId);
  return (own.length ? own : rows.filter((r) => !r.districtId)).map((s) => ({ id: s.id, label: `${s.startTime} – ${s.endTime}` }));
}
