import { randomBytes, randomUUID } from "node:crypto";
import { and, asc, eq, inArray, lte, sql } from "drizzle-orm";
import { z } from "zod";
import { db, deliveryDistricts, orderEvents, orders, products, productVariants, subscriptionDeliveries, subscriptionItems, subscriptionPlans, subscriptions, type Tx } from "@/db";
import { pricedVariants } from "./catalog";
import { addDays, baghdadDate } from "./dates";
import { earliestDate, slotsFor } from "./delivery";
import { StockError } from "./inventory";
import { percentOf, roundCash } from "./money";
import { notifyStaff } from "./notify";
import { insertItems } from "./orders";
import { buildSchedule, minDeliveriesPerWeek, subscriptionCost } from "./schedule";
import { loadSettings } from "./settings";

const t = (n: number) => z.string().trim().max(n);
export const subscribeSchema = z.object({
  locale: z.enum(["en", "ar"]),
  planId: z.uuid(),
  items: z.array(z.object({ variantId: z.uuid(), qty: z.number().int().min(1).max(60) })).min(1).max(12),
  deliveryDays: z.array(z.number().int().min(0).max(6)).min(1).max(7),
  weeks: z.number().int().min(1).max(52),
  districtId: z.uuid(),
  neighborhood: t(120).min(1), street: t(120).min(1), landmark: t(160).min(2), house: t(60).min(1),
  slotId: z.uuid().nullable().optional(),
  notes: t(500).optional().default(""),
});
export type SubscribeInput = z.input<typeof subscribeSchema>;
export class SubscriptionError extends Error { constructor(public code: string) { super(code); } }

/** Shortest approved shelf life in the mix. Null when no product has one on record. */
export async function mixShelfLife(variantIds: string[]): Promise<number | null> {
  const rows = await db.select({ d: products.shelfLifeDays }).from(productVariants).innerJoin(products, eq(products.id, productVariants.productId)).where(inArray(productVariants.id, variantIds));
  const known = rows.map((r) => r.d).filter((d): d is number => d != null);
  return known.length ? Math.min(...known) : null;
}

export async function requestSubscription(raw: unknown, c: { id: string; name: string; phone: string }): Promise<string> {
  const p = subscribeSchema.safeParse(raw);
  if (!p.success) throw new SubscriptionError("invalid");
  const i = p.data;
  const s = await loadSettings();
  const [plan] = await db.select().from(subscriptionPlans).where(and(eq(subscriptionPlans.id, i.planId), eq(subscriptionPlans.isActive, true)));
  if (!plan) throw new SubscriptionError("plan");
  const cans = i.items.reduce((n, x) => n + x.qty, 0);
  if (plan.cansPerWeek != null ? cans !== plan.cansPerWeek : cans < plan.minCans || cans > plan.maxCans) throw new SubscriptionError("quantity");
  if (i.weeks < s.commerce.subscriptionMinWeeks || i.weeks > s.commerce.subscriptionMaxWeeks) throw new SubscriptionError("weeks");
  const [d] = await db.select().from(deliveryDistricts).where(and(eq(deliveryDistricts.id, i.districtId), eq(deliveryDistricts.isActive, true)));
  if (!d || d.feeIqd == null) throw new SubscriptionError("district");
  const days = [...new Set(i.deliveryDays)].sort();
  if (days.some((x) => !d.deliveryDays.includes(x))) throw new SubscriptionError("days");
  // Refrigerated product: enforce enough drops that nothing outlives its shelf life at the customer's home.
  const min = Math.min(minDeliveriesPerWeek(await mixShelfLife(i.items.map((x) => x.variantId)), s.commerce.subscriptionMaxDaysPerDelivery), cans);
  if (days.length < min) throw new SubscriptionError("too_few_days");
  if (days.length > cans) throw new SubscriptionError("too_many_days");
  const prices = await pricedVariants(db, i.items.map((x) => x.variantId), undefined, 0);
  if (i.items.some((x) => !prices.get(x.variantId)?.sellable || prices.get(x.variantId)?.price == null)) throw new SubscriptionError("unavailable");
  const weeklyList = i.items.reduce((n, x) => n + prices.get(x.variantId)!.price! * x.qty, 0);
  const cost = subscriptionCost({ weeklyList, discountPct: plan.discountPct, deliveriesPerWeek: days.length, deliveryFee: d.feeIqd, freeThreshold: d.freeThresholdIqd, weeks: i.weeks, roundingIqd: s.commerce.roundingIqd });
  const slots = await slotsFor(db, d.id);
  const slot = slots.find((x) => x.id === i.slotId) ?? slots[0];
  const startDate = earliestDate(s.commerce);
  return db.transaction(async (tx) => {
    const [{ n }] = await tx.execute<{ n: string }>(sql`select nextval('subscription_number_seq') as n`);
    const number = `SUB-${String(n).padStart(4, "0")}`;
    const [row] = await tx.insert(subscriptions).values({
      number, customerId: c.id, planId: plan.id, planName: plan.nameEn, cansPerWeek: cans, deliveryDays: days, weeks: i.weeks, startDate, endDate: addDays(startDate, i.weeks * 7 - 1), discountPct: plan.discountPct,
      name: c.name, phone: c.phone, districtId: d.id, neighborhood: i.neighborhood, street: i.street, landmark: i.landmark, house: i.house, slotLabel: slot?.label ?? "", weeklyIqd: cost.weeklyGoods, deliveryFeeIqd: cost.feePerDelivery, notes: i.notes,
    }).returning({ id: subscriptions.id });
    await tx.insert(subscriptionItems).values(i.items.map((x) => ({ subscriptionId: row.id, variantId: x.variantId, qtyPerWeek: x.qty })));
    await notifyStaff(tx, { kind: "subscription", title: `Subscription request ${number}`, body: `${plan.nameEn} · ${cans}/week · ${i.weeks} weeks`, href: `/admin/subscriptions/${row.id}` });
    return number;
  });
}

const lock = async (tx: Tx, id: string) => {
  const [s] = await tx.select().from(subscriptions).where(eq(subscriptions.id, id)).for("update");
  if (!s) throw new SubscriptionError("not_found");
  return s;
};

/** Rebuilds every future, not-yet-ordered delivery from the current mix, days and dates. */
async function rebuild(tx: Tx, id: string, from: string) {
  const s = await lock(tx, id);
  const items = await tx.select().from(subscriptionItems).where(eq(subscriptionItems.subscriptionId, id)).orderBy(asc(subscriptionItems.variantId));
  const keep = await tx.select().from(subscriptionDeliveries).where(and(eq(subscriptionDeliveries.subscriptionId, id), sql`(${subscriptionDeliveries.status} <> 'scheduled' or ${subscriptionDeliveries.deliverOn} < ${from})`));
  await tx.delete(subscriptionDeliveries).where(and(eq(subscriptionDeliveries.subscriptionId, id), eq(subscriptionDeliveries.status, "scheduled"), sql`${subscriptionDeliveries.deliverOn} >= ${from}`));
  const taken = new Set(keep.map((k) => k.deliverOn));
  const plan = buildSchedule({ startDate: s.startDate, weeks: s.weeks, deliveryDays: s.deliveryDays, everyWeeks: s.everyWeeks, items: items.map((i) => ({ variantId: i.variantId, qty: i.qtyPerWeek })) })
    .filter((d) => d.deliverOn >= from && d.deliverOn <= s.endDate && !taken.has(d.deliverOn));
  if (plan.length) await tx.insert(subscriptionDeliveries).values(plan.map((d) => ({ subscriptionId: id, deliverOn: d.deliverOn, cans: d.cans, items: d.items, amountIqd: Math.round((s.weeklyIqd * d.cans) / s.cansPerWeek) + s.deliveryFeeIqd })));
}

export const confirmSubscription = (id: string) => db.transaction(async (tx) => {
  const s = await lock(tx, id);
  if (s.status !== "requested") throw new SubscriptionError("status");
  const cfg = (await loadSettings()).commerce;
  const start = s.startDate < earliestDate(cfg) ? earliestDate(cfg) : s.startDate;
  await tx.update(subscriptions).set({ status: "active", confirmedAt: new Date(), startDate: start, endDate: addDays(start, s.weeks * 7 - 1) }).where(eq(subscriptions.id, id));
  await rebuild(tx, id, start);
});
export const pauseSubscription = (id: string) => db.transaction(async (tx) => {
  const s = await lock(tx, id);
  if (s.status !== "active") throw new SubscriptionError("status");
  await tx.update(subscriptions).set({ status: "paused", pausedAt: new Date() }).where(eq(subscriptions.id, id));
});
/** Resuming pushes the end date out by the paused days, so nothing paid for is lost. */
export const resumeSubscription = (id: string) => db.transaction(async (tx) => {
  const s = await lock(tx, id);
  if (s.status !== "paused" || !s.pausedAt) throw new SubscriptionError("status");
  const from = earliestDate((await loadSettings()).commerce);
  const lost = await tx.select().from(subscriptionDeliveries).where(and(eq(subscriptionDeliveries.subscriptionId, id), eq(subscriptionDeliveries.status, "scheduled"), sql`${subscriptionDeliveries.deliverOn} < ${from}`));
  const extraWeeks = Math.ceil(lost.length / Math.max(1, s.deliveryDays.length));
  if (lost.length) await tx.update(subscriptionDeliveries).set({ status: "skipped" }).where(inArray(subscriptionDeliveries.id, lost.map((l) => l.id)));
  await tx.update(subscriptions).set({ status: "active", pausedAt: null, weeks: s.weeks + extraWeeks, endDate: addDays(s.endDate, extraWeeks * 7) }).where(eq(subscriptions.id, id));
  await rebuild(tx, id, from);
});
export const skipDelivery = (subscriptionId: string, deliveryId: string) => db.transaction(async (tx) => {
  const from = earliestDate((await loadSettings()).commerce);
  const r = await tx.update(subscriptionDeliveries).set({ status: "skipped" }).where(and(eq(subscriptionDeliveries.id, deliveryId), eq(subscriptionDeliveries.subscriptionId, subscriptionId), eq(subscriptionDeliveries.status, "scheduled"), sql`${subscriptionDeliveries.deliverOn} >= ${from}`)).returning({ id: subscriptionDeliveries.id });
  if (!r.length) throw new SubscriptionError("too_late");
});
export const changeMix = (id: string, items: { variantId: string; qty: number }[]) => db.transaction(async (tx) => {
  const s = await lock(tx, id);
  if (!["requested", "active", "paused"].includes(s.status)) throw new SubscriptionError("status");
  if (items.some((i) => i.qty < 1 || !Number.isInteger(i.qty)) || items.reduce((n, i) => n + i.qty, 0) !== s.cansPerWeek) throw new SubscriptionError("quantity");
  const cfg = await loadSettings();
  const prices = await pricedVariants(tx, items.map((i) => i.variantId), undefined, 0);
  if (items.some((i) => !prices.get(i.variantId)?.sellable || prices.get(i.variantId)?.price == null)) throw new SubscriptionError("unavailable");
  const list = items.reduce((n, i) => n + prices.get(i.variantId)!.price! * i.qty, 0);
  await tx.delete(subscriptionItems).where(eq(subscriptionItems.subscriptionId, id));
  await tx.insert(subscriptionItems).values(items.map((i) => ({ subscriptionId: id, variantId: i.variantId, qtyPerWeek: i.qty })));
  await tx.update(subscriptions).set({ weeklyIqd: list - roundCash(percentOf(list, s.discountPct), cfg.commerce.roundingIqd) }).where(eq(subscriptions.id, id));
  if (s.status === "active") await rebuild(tx, id, earliestDate(cfg.commerce));
});
export const changeAddress = (id: string, a: { neighborhood: string; street: string; landmark: string; house: string }) =>
  db.update(subscriptions).set(a).where(eq(subscriptions.id, id));
export const requestCancel = (id: string) => db.transaction(async (tx) => {
  const s = await lock(tx, id);
  if (["cancelled", "completed"].includes(s.status)) throw new SubscriptionError("status");
  // Nothing has been scheduled for an unconfirmed request, so it can simply be withdrawn.
  if (s.status === "requested") { await tx.update(subscriptions).set({ status: "cancelled" }).where(eq(subscriptions.id, id)); return; }
  await tx.update(subscriptions).set({ status: "cancel_requested" }).where(eq(subscriptions.id, id));
  await notifyStaff(tx, { kind: "subscription", title: `Cancellation requested ${s.number}`, body: s.name, href: `/admin/subscriptions/${id}` });
});
export const cancelSubscription = (id: string) => db.transaction(async (tx) => {
  await lock(tx, id);
  await tx.update(subscriptionDeliveries).set({ status: "cancelled" }).where(and(eq(subscriptionDeliveries.subscriptionId, id), eq(subscriptionDeliveries.status, "scheduled")));
  await tx.update(subscriptions).set({ status: "cancelled" }).where(eq(subscriptions.id, id));
});
export const requestRenewal = (id: string) => db.transaction(async (tx) => {
  const s = await lock(tx, id);
  await tx.update(subscriptions).set({ renewalRequestedAt: new Date() }).where(eq(subscriptions.id, id));
  await notifyStaff(tx, { kind: "subscription", title: `Renewal requested ${s.number}`, body: s.name, href: `/admin/subscriptions/${id}` });
});
export const extendSubscription = (id: string, weeks: number) => db.transaction(async (tx) => {
  const s = await lock(tx, id);
  const from = earliestDate((await loadSettings()).commerce);
  await tx.update(subscriptions).set({ status: "active", weeks: s.weeks + weeks, endDate: addDays(s.endDate, weeks * 7), renewalRequestedAt: null }).where(eq(subscriptions.id, id));
  await rebuild(tx, id, from);
});

/** Turns every due delivery into a normal order, so it follows the same stock, payment and dispatch path. */
export async function createDueOrders(until: string, userId: string | null): Promise<{ created: number; failed: { number: string; reason: string }[] }> {
  const cfg = await loadSettings();
  const due = await db.select({ d: subscriptionDeliveries, s: subscriptions, dist: deliveryDistricts }).from(subscriptionDeliveries)
    .innerJoin(subscriptions, eq(subscriptions.id, subscriptionDeliveries.subscriptionId)).leftJoin(deliveryDistricts, eq(deliveryDistricts.id, subscriptions.districtId))
    .where(and(eq(subscriptionDeliveries.status, "scheduled"), eq(subscriptions.status, "active"), lte(subscriptionDeliveries.deliverOn, until), sql`${subscriptionDeliveries.deliverOn} >= ${baghdadDate()}`)).orderBy(asc(subscriptionDeliveries.deliverOn));
  let created = 0; const failed: { number: string; reason: string }[] = [];
  for (const { d, s, dist } of due) {
    try {
      await db.transaction(async (tx) => {
        const [still] = await tx.select().from(subscriptionDeliveries).where(and(eq(subscriptionDeliveries.id, d.id), eq(subscriptionDeliveries.status, "scheduled"))).for("update");
        if (!still) return;
        const prices = await pricedVariants(tx, d.items.map((i) => i.variantId), undefined, 0);
        const goods = d.amountIqd - s.deliveryFeeIqd;
        const list = d.items.reduce((n, i) => n + (prices.get(i.variantId)?.price ?? 0) * i.qty, 0);
        const subtotal = Math.max(list, goods); // the difference is the agreed subscription discount
        const [{ n }] = await tx.execute<{ n: string }>(sql`select nextval('order_number_seq') as n`);
        const [o] = await tx.insert(orders).values({
          number: `STK-${String(n).padStart(4, "0")}`, publicToken: randomBytes(18).toString("base64url"), idempotencyKey: `sub:${d.id}:${randomUUID()}`, customerId: s.customerId, locale: "ar", source: "subscription", status: "confirmed", confirmedAt: new Date(),
          name: s.name, phone: s.phone, districtId: s.districtId, districtNameEn: dist?.nameEn ?? "", districtNameAr: dist?.nameAr ?? "", neighborhood: s.neighborhood, street: s.street, landmark: s.landmark, house: s.house, deliveryDate: d.deliverOn, slotLabel: s.slotLabel,
          notes: `${s.number}`, subtotalIqd: subtotal, codeDiscountIqd: subtotal - goods, deliveryFeeIqd: s.deliveryFeeIqd, totalIqd: d.amountIqd,
        }).returning({ id: orders.id });
        await insertItems(tx, o.id, d.items.map((i) => ({ ...i, price: prices.get(i.variantId)?.price ?? 0, boxKey: null, boxLabel: null })), d.deliverOn, cfg.commerce.minDaysBeforeExpiry);
        await tx.insert(orderEvents).values({ orderId: o.id, toStatus: "confirmed", note: `Created from ${s.number}`, userId });
        await tx.update(subscriptionDeliveries).set({ status: "ordered", orderId: o.id }).where(eq(subscriptionDeliveries.id, d.id));
        created++;
      });
    } catch (e) { failed.push({ number: `${s.number} · ${d.deliverOn}`, reason: e instanceof StockError ? "Not enough unexpired stock" : (e as Error).message }); }
  }
  await db.update(subscriptions).set({ status: "completed" }).where(and(eq(subscriptions.status, "active"), sql`${subscriptions.endDate} < ${baghdadDate()}`));
  return { created, failed };
}
