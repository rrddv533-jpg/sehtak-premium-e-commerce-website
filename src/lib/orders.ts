import { randomBytes } from "node:crypto";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import {
  customers, db, deliveryDistricts, discountCodes, loyaltyLedger, orderAllocations, orderEvents, orderItems, orders, payments,
  productTranslations, productVariants, subscriptionDeliveries, type ORDER_STATUSES, type Tx,
} from "@/db";
import { defaultDict } from "@/content";
import { addDays, baghdadDate } from "./dates";
import { ordersPerDay, serviceDates, slotsFor } from "./delivery";
import { UserError } from "./errors";
import { allocateFefo, commitOrder, releaseOrder, returnOrder, StockError } from "./inventory";
import { formatIQD } from "./money";
import { notifyStaff } from "./notify";
import { normalizeIraqiPhone } from "./phone";
import { buildQuote, cartSchema, type Quote } from "./quote";
import { loadSettings } from "./settings";
import type { WaOrder } from "./whatsapp";

export type OrderStatus = (typeof ORDER_STATUSES)[number];

const text = (max: number) => z.string().trim().max(max);
export const checkoutSchema = z.object({
  idempotencyKey: z.uuid(),
  locale: z.enum(["en", "ar"]),
  cart: cartSchema,
  code: text(40).optional().default(""),
  name: text(80).min(2),
  phone: z.string().max(30).transform((v, ctx) => {
    const p = normalizeIraqiPhone(v);
    if (!p) { ctx.addIssue({ code: "custom", message: "phone" }); return z.NEVER; }
    return p;
  }),
  districtId: z.uuid(),
  neighborhood: text(120).min(1),
  street: text(120).min(1),
  landmark: text(160).min(2),
  house: text(60).min(1),
  lat: z.number().min(28).max(38).nullable().optional(),
  lng: z.number().min(38).max(49).nullable().optional(),
  deliveryDate: z.iso.date(),
  slotId: z.uuid().nullable().optional(),
  split: z.boolean().optional().default(false),
  notes: text(500).optional().default(""),
  paymentMethod: z.literal("cod"),
  marketingConsent: z.boolean().optional().default(false),
  adConsent: z.boolean().optional().default(false),
});
export type CheckoutInput = z.input<typeof checkoutSchema>;

export type OrderFailure =
  | { code: "invalid"; fields: string[] } | { code: "ordering_paused" } | { code: "district_unavailable" } | { code: "date_unavailable" } | { code: "date_full" }
  | { code: "slot_unavailable" } | { code: "discount_invalid" } | { code: "cart"; quote: Quote };
export class OrderError extends Error { constructor(public failure: OrderFailure) { super(failure.code); } }

/** Second drop for a split order: the first service day at least three days after the first. */
export function secondDrop(first: string, dates: string[]): string | null {
  return dates.find((d) => d >= addDays(first, 3)) ?? null;
}

const isUnique = (e: unknown, name: string): boolean => {
  const c = (e as { cause?: unknown }).cause ?? e;
  return (c as { code?: string }).code === "23505" && String((c as { constraint_name?: string }).constraint_name ?? "").includes(name);
};

/**
 * Creates an order from a cart. Prices, stock, fees, capacity and discounts are all
 * recalculated here inside one transaction. The same idempotency key always returns
 * the same order, however many times the customer taps.
 */
export async function placeOrder(raw: unknown, who: { userId: string | null; customerId: string | null } = { userId: null, customerId: null }): Promise<{ number: string; token: string; duplicate: boolean }> {
  const parsed = checkoutSchema.safeParse(raw);
  if (!parsed.success) throw new OrderError({ code: "invalid", fields: [...new Set(parsed.error.issues.map((i) => String(i.path[0])))] });
  const i = parsed.data;
  const existing = async () => {
    const [o] = await db.select({ number: orders.number, token: orders.publicToken }).from(orders).where(eq(orders.idempotencyKey, i.idempotencyKey));
    return o ? { ...o, duplicate: true } : null;
  };
  const prior = await existing();
  if (prior) return prior;

  const s = await loadSettings();
  if (!s.commerce.orderingEnabled || !s.payments.cod) throw new OrderError({ code: "ordering_paused" });

  try {
    return await db.transaction(async (tx) => {
      // Locking the district serialises capacity checks for that area only.
      const [district] = await tx.select().from(deliveryDistricts).where(eq(deliveryDistricts.id, i.districtId)).for("update");
      if (!district?.isActive || district.feeIqd == null) throw new OrderError({ code: "district_unavailable" });
      const dates = serviceDates(district, s.commerce);
      if (!dates.includes(i.deliveryDate)) throw new OrderError({ code: "date_unavailable" });
      if (district.maxDailyOrders != null) {
        const load = await ordersPerDay(tx, district.id, [i.deliveryDate]);
        if ((load.get(i.deliveryDate) ?? 0) >= district.maxDailyOrders) throw new OrderError({ code: "date_full" });
      }
      const slots = await slotsFor(tx, district.id);
      const slot = slots.find((x) => x.id === i.slotId);
      if (slots.length && !slot) throw new OrderError({ code: "slot_unavailable" });

      const cans = [...i.cart.items, ...i.cart.boxes.flatMap((b) => b.items)].reduce((n, x) => n + x.qty, 0);
      const second = i.split && cans >= s.commerce.splitDeliveryFromCans ? secondDrop(i.deliveryDate, dates) : null;
      const splitDates = second ? [{ date: i.deliveryDate, cans: Math.ceil(cans / 2) }, { date: second, cans: Math.floor(cans / 2) }] : [];
      const lastDrop = second ?? i.deliveryDate;

      const { quote, codeId } = await buildQuote(tx, { cart: i.cart, locale: i.locale, districtId: district.id, code: i.code, phone: i.phone, deliverOn: lastDrop, drops: splitDates.length || 1, lockCode: true, settings: s });
      if (i.code && !quote.code?.ok) throw new OrderError({ code: "discount_invalid" });
      if (quote.issues.length) throw new OrderError({ code: "cart", quote });

      const customerId = who.customerId ?? (await upsertGuest(tx, i));
      const [{ n }] = await tx.execute<{ n: string }>(sql`select nextval('order_number_seq') as n`);
      const number = `STK-${String(n).padStart(4, "0")}`;
      const [o] = await tx.insert(orders).values({
        number, publicToken: randomBytes(18).toString("base64url"), idempotencyKey: i.idempotencyKey, customerId, locale: i.locale, name: i.name, phone: i.phone,
        districtId: district.id, districtNameEn: district.nameEn, districtNameAr: district.nameAr, neighborhood: i.neighborhood, street: i.street, landmark: i.landmark, house: i.house, lat: i.lat ?? null, lng: i.lng ?? null,
        deliveryDate: i.deliveryDate, slotLabel: slot?.label ?? "", splitDates, notes: i.notes, paymentMethod: i.paymentMethod, adConsent: i.adConsent,
        subtotalIqd: quote.subtotal, boxDiscountIqd: quote.boxDiscount, codeDiscountIqd: quote.codeDiscount, discountCode: quote.code?.ok ? quote.code.code : null, deliveryFeeIqd: quote.deliveryFee ?? 0, totalIqd: quote.total,
      }).returning();

      const lines = [
        ...i.cart.items.map((x) => ({ ...x, boxKey: null as string | null, boxLabel: null as string | null })),
        ...i.cart.boxes.flatMap((b, k) => b.items.map((x) => ({ ...x, boxKey: b.key, boxLabel: `Box ${k + 1}` }))),
      ];
      await insertItems(tx, o.id, lines.map((l) => ({ ...l, price: quote.lines[l.variantId].price! })), lastDrop, s.commerce.minDaysBeforeExpiry);
      if (codeId) await tx.update(discountCodes).set({ uses: sql`${discountCodes.uses} + 1` }).where(eq(discountCodes.id, codeId));
      await tx.insert(orderEvents).values({ orderId: o.id, toStatus: "awaiting_confirmation", note: "Order placed on the website", userId: who.userId });
      await notifyStaff(tx, { kind: "order", title: `New order ${number}`, body: `${formatIQD(quote.total, "en")} · ${district.nameEn}`, href: `/admin/orders/${o.id}` });
      return { number, token: o.publicToken, duplicate: false };
    });
  } catch (e) {
    if (isUnique(e, "idempotency")) { const o = await existing(); if (o) return o; }
    if (e instanceof StockError) {
      const { quote } = await buildQuote(db, { cart: i.cart, locale: i.locale, districtId: i.districtId, code: i.code, deliverOn: i.deliveryDate, settings: s });
      throw new OrderError({ code: "cart", quote });
    }
    throw e;
  }
}

export async function insertItems(tx: Tx, orderId: string, lines: { variantId: string; qty: number; price: number; boxKey: string | null; boxLabel: string | null }[], freshUntil: string, minDays: number) {
  const names = await tx.select({ v: productVariants.id, l: productTranslations.locale, name: productTranslations.name }).from(productVariants)
    .innerJoin(productTranslations, eq(productTranslations.productId, productVariants.productId)).where(inArray(productVariants.id, lines.map((l) => l.variantId)));
  const nameOf = (v: string, l: string) => names.find((n) => n.v === v && n.l === l)?.name ?? "";
  // A stable lock order prevents deadlocks between simultaneous orders.
  for (const l of [...lines].sort((a, b) => a.variantId.localeCompare(b.variantId))) {
    const [it] = await tx.insert(orderItems).values({ orderId, variantId: l.variantId, qty: l.qty, unitPriceIqd: l.price, nameEn: nameOf(l.variantId, "en"), nameAr: nameOf(l.variantId, "ar"), boxKey: l.boxKey, boxLabel: l.boxLabel }).returning({ id: orderItems.id });
    const parts = await allocateFefo(tx, { variantId: l.variantId, qty: l.qty, deliverOn: freshUntil, minDays });
    await tx.insert(orderAllocations).values(parts.map((p) => ({ orderItemId: it.id, ...p })));
  }
}

async function upsertGuest(tx: Tx, i: { name: string; phone: string; marketingConsent: boolean }): Promise<string> {
  const consent = i.marketingConsent ? { marketingConsent: true, marketingConsentAt: new Date() } : {};
  const [c] = await tx.select({ id: customers.id }).from(customers).where(and(eq(customers.phone, i.phone), isNull(customers.userId), isNull(customers.deletedAt))).for("update");
  if (c) { await tx.update(customers).set({ name: i.name, ...consent }).where(eq(customers.id, c.id)); return c.id; }
  const [n] = await tx.insert(customers).values({ name: i.name, phone: i.phone, ...consent }).returning({ id: customers.id });
  return n.id;
}

export const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  awaiting_confirmation: ["confirmed", "cancelled"],
  confirmed: ["preparing", "out_for_delivery", "cancelled"],
  preparing: ["out_for_delivery", "cancelled"],
  out_for_delivery: ["delivered", "returned"],
  delivered: ["returned"],
  cancelled: [], returned: [],
};

export async function changeStatus(a: { orderId: string; to: OrderStatus; userId: string | null; note?: string; restock?: boolean }) {
  await db.transaction(async (tx) => {
    const [o] = await tx.select().from(orders).where(eq(orders.id, a.orderId)).for("update");
    if (!o) throw new UserError("Order not found.", "الطلب غير موجود.");
    if (o.status === a.to) return;
    if (!TRANSITIONS[o.status].includes(a.to)) throw new UserError(`An order that is ${o.status.replaceAll("_", " ")} cannot become ${a.to.replaceAll("_", " ")}.`, `لا يمكن تغيير الطلب من "${defaultDict("ar")[`status.${o.status}`]}" إلى "${defaultDict("ar")[`status.${a.to}`]}".`);
    const set: Partial<typeof orders.$inferInsert> = { status: a.to };
    if (a.to === "confirmed") set.confirmedAt = new Date();
    if (a.to === "delivered") set.deliveredAt = new Date();
    if (a.to === "cancelled") {
      set.cancelReason = a.note ?? null;
      await releaseOrder(tx, o.id);
      if (o.discountCode) await tx.update(discountCodes).set({ uses: sql`greatest(${discountCodes.uses} - 1, 0)` }).where(sql`upper(${discountCodes.code}) = ${o.discountCode}`);
    }
    if (a.to === "out_for_delivery" && !o.stockCommitted) { await commitOrder(tx, o.id, a.userId); set.stockCommitted = true; }
    if (a.to === "returned") await returnOrder(tx, o.id, a.userId, !!a.restock);
    await tx.update(orders).set(set).where(eq(orders.id, o.id));
    await tx.insert(orderEvents).values({ orderId: o.id, fromStatus: o.status, toStatus: a.to, note: a.note || null, userId: a.userId });
    if (a.to === "delivered") await tx.update(subscriptionDeliveries).set({ status: "delivered" }).where(eq(subscriptionDeliveries.orderId, o.id));
    if (a.to === "delivered") await awardPoints(tx, o.id);
  });
}

export async function recordPayment(a: { orderId: string; amount: number; direction: "in" | "out"; method: string; note?: string; userId: string | null }) {
  await db.transaction(async (tx) => {
    const [o] = await tx.select().from(orders).where(eq(orders.id, a.orderId)).for("update");
    if (!o) throw new UserError("Order not found.", "الطلب غير موجود.");
    const [{ net }] = await tx.select({ net: sql<number>`coalesce(sum(case when ${payments.direction} = 'in' then ${payments.amountIqd} else -${payments.amountIqd} end), 0)::int` }).from(payments).where(eq(payments.orderId, o.id));
    if (a.direction === "in" && o.status === "cancelled") throw new UserError("This order is cancelled. No payment can be recorded against it.", "الطلب ملغى، ولا يمكن تسجيل دفعة عليه.");
    if (a.direction === "in" && net + a.amount > o.totalIqd) throw new UserError(`That is more than the ${formatIQD(o.totalIqd - net, "en")} still due.`, `المبلغ أكبر من المتبقي وهو ${formatIQD(o.totalIqd - net, "ar")}.`);
    if (a.direction === "out" && a.amount > net) throw new UserError(`Only ${formatIQD(net, "en")} has been received, so no more than that can be refunded.`, `المبلغ المستلم ${formatIQD(net, "ar")} فقط، ولا يمكن إرجاع أكثر منه.`);
    await tx.insert(payments).values({ orderId: o.id, amountIqd: a.amount, direction: a.direction, method: a.method, note: a.note, recordedBy: a.userId });
    const after = net + (a.direction === "in" ? a.amount : -a.amount);
    const paymentStatus = after >= o.totalIqd ? "paid" : a.direction === "out" && after <= 0 ? "refunded" : after > 0 ? "partial" : "unpaid";
    await tx.update(orders).set({ paymentStatus, paidAt: paymentStatus === "paid" ? (o.paidAt ?? new Date()) : null }).where(eq(orders.id, o.id));
    await awardPoints(tx, o.id);
  });
}

/** SEHTAK CLUB: points are earned once, only when an order is both delivered and paid, and only while the club is enabled. */
async function awardPoints(tx: Tx, orderId: string) {
  const s = await loadSettings();
  if (!s.loyalty.enabled) return;
  const [o] = await tx.select().from(orders).where(eq(orders.id, orderId));
  if (o.status !== "delivered" || o.paymentStatus !== "paid") return;
  const points = Math.floor(((o.totalIqd - o.deliveryFeeIqd) / 1000) * s.loyalty.pointsPer1000Iqd);
  if (points > 0) await tx.insert(loyaltyLedger).values({ customerId: o.customerId, points, reason: "purchase", orderId }).onConflictDoNothing();
  // An invitation pays out once, when the invited friend's first order has been delivered and paid.
  const [c] = await tx.select({ by: customers.referredBy }).from(customers).where(eq(customers.id, o.customerId));
  if (c?.by && s.loyalty.referralPoints > 0 && !(await tx.$count(orders, and(eq(orders.customerId, o.customerId), eq(orders.status, "delivered"), eq(orders.paymentStatus, "paid"), sql`${orders.id} <> ${o.id}`))))
    await tx.insert(loyaltyLedger).values({ customerId: c.by, points: s.loyalty.referralPoints, reason: "referral", orderId }).onConflictDoNothing();
}
/** Once a year per customer, from the daily job. */
export async function awardBirthdays(): Promise<number> {
  const { loyalty } = await loadSettings();
  if (!loyalty.enabled || !loyalty.birthdayPoints) return 0;
  const today = baghdadDate(), reason = `birthday ${today.slice(0, 4)}`;
  const r = await db.execute(sql`insert into loyalty_ledger (customer_id, points, reason) select c.id, ${loyalty.birthdayPoints}, ${reason}::text from customers c where c.deleted_at is null and to_char(c.birthday, 'MM-DD') = ${today.slice(5)} and not exists (select 1 from loyalty_ledger l where l.customer_id = c.id and l.reason = ${reason}::text) returning 1`);
  return r.length;
}

export async function orderByToken(token: string) {
  const [o] = await db.select().from(orders).where(eq(orders.publicToken, token));
  if (!o) return null;
  return { ...o, items: await db.select().from(orderItems).where(eq(orderItems.orderId, o.id)), events: await db.select({ toStatus: orderEvents.toStatus, createdAt: orderEvents.createdAt }).from(orderEvents).where(eq(orderEvents.orderId, o.id)).orderBy(orderEvents.createdAt) };
}
export type PublicOrder = NonNullable<Awaited<ReturnType<typeof orderByToken>>>;
export const asWaOrder = (o: PublicOrder): WaOrder => o;
