import { randomUUID } from "node:crypto";
import { and, eq, inArray, sql } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { asCustomer, customers, db, deliveryDistricts, discountCodes, orderAllocations, orderItems, orders, payments, productionBatches, products, productVariants, retailers, retailerStock, settings, stockMovements, subscriptionDeliveries, subscriptionPlans, subscriptions, users } from "@/db";
import { customerRows } from "@/lib/admin/customers";
import { overview, stockLevels } from "@/lib/admin/metrics";
import { findOrders } from "@/lib/admin/orders";
import { addDays, baghdadDate } from "@/lib/dates";
import { deliveryOptions, slotsFor } from "@/lib/delivery";
import { finance } from "@/lib/finance";
import { availability, moveStock, sweepExpired } from "@/lib/inventory";
import { changeStatus, OrderError, placeOrder, recordPayment, type CheckoutInput } from "@/lib/orders";
import { quoteCart } from "@/lib/quote";
import { recordRetail, recordRetailPayment } from "@/lib/retailers";
import { DEFAULT_SETTINGS, loadSettings } from "@/lib/settings";
import { confirmSubscription, createDueOrders, pauseSubscription, requestSubscription, resumeSubscription, skipDelivery } from "@/lib/subscriptions";

const today = baghdadDate(), C = DEFAULT_SETTINGS.commerce;
let v: Record<string, string>, district: typeof deliveryDistricts.$inferSelect, closed: string, date: string, staff: string, slot: string;
beforeAll(async () => {
  v = Object.fromEntries((await db.select({ id: productVariants.id, slug: products.slug }).from(productVariants).innerJoin(products, eq(products.id, productVariants.productId))).map((r) => [r.slug, r.id]));
  [district] = await db.select().from(deliveryDistricts).where(eq(deliveryDistricts.isActive, true)).orderBy(deliveryDistricts.sort).limit(1);
  [{ id: closed }] = await db.select({ id: deliveryDistricts.id }).from(deliveryDistricts).where(eq(deliveryDistricts.isActive, false)).limit(1);
  date = (await deliveryOptions(district.id, C))!.days.find((d) => !d.full)!.date;
  [{ id: slot }] = await slotsFor(db, district.id);
  [{ id: staff }] = await db.insert(users).values({ email: `t${Date.now()}@example.test`, name: "Tester", role: "owner", passwordHash: "x" }).returning({ id: users.id });
});
let n = 0;
const form = (o: Partial<CheckoutInput> = {}): CheckoutInput => ({ idempotencyKey: randomUUID(), locale: "ar", cart: { items: [{ variantId: v["chocolate-malt"], qty: 4 }], boxes: [] }, name: "Test Person", phone: `0771${String(1000000 + ++n)}`, districtId: district.id, neighborhood: "601", street: "12", landmark: "Bridge", house: "3", deliveryDate: date, slotId: slot, paymentMethod: "cod", ...o });
const failure = async (p: Promise<unknown>) => { try { await p; return null; } catch (e) { if (e instanceof OrderError) return e.failure; throw e; } };
const byNumber = async (number: string) => (await db.select().from(orders).where(eq(orders.number, number)))[0];
const batchesOf = (orderId: string) => db.select({ code: productionBatches.code, expiresOn: productionBatches.expiresOn, qty: orderAllocations.qty, id: productionBatches.id }).from(orderAllocations).innerJoin(orderItems, eq(orderItems.id, orderAllocations.orderItemId)).innerJoin(productionBatches, eq(productionBatches.id, orderAllocations.batchId)).where(eq(orderItems.orderId, orderId));
const left = async (slug: string) => (await availability(db)).get(v[slug]) ?? 0;

describe("placing an order", () => {
  it("saves it as awaiting confirmation, with prices worked out on the server", async () => {
    const before = await left("chocolate-malt"), r = await placeOrder({ ...form(), total: 1, price: 1 }), o = await byNumber(r.number);
    expect(o).toMatchObject({ status: "awaiting_confirmation", paymentStatus: "unpaid", subtotalIqd: 20000, deliveryFeeIqd: 3000, totalIqd: 23000 });
    expect(await left("chocolate-malt")).toBe(before - 4);
  });
  it("returns the same order however many times the button is tapped", async () => {
    const f = form(), rs = await Promise.all(Array.from({ length: 6 }, () => placeOrder(f)));
    expect(new Set(rs.map((r) => r.number)).size).toBe(1); expect(rs.filter((r) => !r.duplicate).length).toBe(1);
    expect(await db.$count(orders, eq(orders.idempotencyKey, f.idempotencyKey))).toBe(1);
  });
  it("takes the batch that expires first", async () => { const r = await placeOrder(form()), [b] = await batchesOf((await byNumber(r.number)).id); expect(b.code).toBe("DEMO-M-01"); });
  it("skips a batch that would be too old on the day of delivery", async () => {
    const opts = (await deliveryOptions(district.id, C))!.days.filter((d) => !d.full && d.date > addDays(today, 6)), r = await placeOrder(form({ deliveryDate: opts[0].date })), bs = await batchesOf((await byNumber(r.number)).id);
    expect(bs.every((b) => b.expiresOn > opts[0].date)).toBe(true); expect(bs.map((b) => b.code)).not.toContain("DEMO-M-01");
  });
  it("never sells an expired batch, even before anyone writes it off", async () => {
    const [{ hand }] = await db.execute<{ hand: number }>(sql`select sum(qty_on_hand - qty_reserved)::int hand from production_batches where variant_id = ${v["choco-coco"]}`); expect(hand).toBeGreaterThan(await left("choco-coco"));
  });
  it("lets two people race for the last cans, and only one wins", async () => {
    const have = await left("choco-coco"), qty = Math.min(C.maxQtyPerLine, have), cart = { items: [{ variantId: v["choco-coco"], qty }], boxes: [] };
    await db.transaction(async (tx) => { const bs = await tx.select().from(productionBatches).where(and(eq(productionBatches.variantId, v["choco-coco"]), eq(productionBatches.status, "available"), sql`expires_on > ${today}`)); let cut = have - qty; for (const b of bs) { const k = Math.min(cut, b.qtyOnHand - b.qtyReserved); if (k > 0) { await moveStock(tx, { batchId: b.id, type: "adjustment", qty: -k, reason: "test", userId: null }); cut -= k; } } });
    const rs = await Promise.allSettled([placeOrder(form({ cart })), placeOrder(form({ cart }))]);
    expect(rs.filter((r) => r.status === "fulfilled").length).toBe(1); expect(await left("choco-coco")).toBe(0);
    const [{ bad }] = await db.execute<{ bad: number }>(sql`select count(*)::int bad from production_batches where qty_reserved > qty_on_hand or qty_on_hand < 0`); expect(bad).toBe(0);
  });
  it("refuses closed districts, past dates, days without service and unknown payment methods", async () => {
    expect(await failure(placeOrder(form({ districtId: closed })))).toMatchObject({ code: "district_unavailable" });
    expect(await failure(placeOrder(form({ deliveryDate: addDays(today, -1) })))).toMatchObject({ code: "date_unavailable" });
    expect(await failure(placeOrder(form({ deliveryDate: addDays(today, 60) })))).toMatchObject({ code: "date_unavailable" });
    expect(await failure(placeOrder(form({ paymentMethod: "card" as "cod" })))).toMatchObject({ code: "invalid" });
    expect(await failure(placeOrder(form({ slotId: null })))).toMatchObject({ code: "slot_unavailable" });
    expect(await failure(placeOrder(form({ phone: "123" })))).toMatchObject({ code: "invalid", fields: ["phone"] });
  });
  it("stops when ordering is switched off", async () => {
    await db.insert(settings).values({ key: "commerce", value: { orderingEnabled: false } }); expect((await loadSettings()).commerce.leadDays).toBe(C.leadDays);
    expect(await failure(placeOrder(form()))).toMatchObject({ code: "ordering_paused" }); await db.delete(settings).where(eq(settings.key, "commerce"));
  });
  it("respects the number of orders a district can take in a day", async () => {
    await db.update(deliveryDistricts).set({ maxDailyOrders: 0 }).where(eq(deliveryDistricts.id, district.id));
    expect(await failure(placeOrder(form()))).toMatchObject({ code: "date_full" }); await db.update(deliveryDistricts).set({ maxDailyOrders: district.maxDailyOrders }).where(eq(deliveryDistricts.id, district.id));
  });
});

describe("discount codes", () => {
  const cart = () => ({ items: [{ variantId: v["banana-cream"], qty: 4 }], boxes: [] });
  it("applies a valid one and explains the others", async () => {
    expect(await quoteCart({ cart: cart(), locale: "en", code: "demo10", districtId: district.id })).toMatchObject({ codeDiscount: 2000, total: 21000, code: { ok: true } });
    expect((await quoteCart({ cart: cart(), locale: "en", code: "NOPE" })).code).toMatchObject({ ok: false, reason: "not_found" });
    expect((await quoteCart({ cart: cart(), locale: "en", code: "DEMOOLD" })).code).toMatchObject({ ok: false, reason: "expired" });
  });
  it("can't be used past its limit, even at the same moment", async () => {
    await db.insert(discountCodes).values({ code: "ONCE", kind: "fixed", value: 1000, maxUses: 1 });
    const rs = await Promise.allSettled([1, 2, 3].map(() => placeOrder(form({ code: "ONCE", cart: cart() })))); expect(rs.filter((r) => r.status === "fulfilled").length).toBe(1);
  });
  it("is limited per phone, and given back when the order is cancelled", async () => {
    await db.insert(discountCodes).values({ code: "ONEEACH", kind: "fixed", value: 1000, perCustomer: 1 });
    const phone = "07705550001", a = await placeOrder(form({ code: "ONEEACH", cart: cart(), phone })); expect(await failure(placeOrder(form({ code: "ONEEACH", cart: cart(), phone })))).toMatchObject({ code: "discount_invalid" });
    await changeStatus({ orderId: (await byNumber(a.number)).id, to: "cancelled", userId: staff }); expect((await placeOrder(form({ code: "ONEEACH", cart: cart(), phone }))).number).toBeTruthy();
  });
});

describe("the life of an order", () => {
  it("only moves forward along the allowed steps", async () => {
    const o = await byNumber((await placeOrder(form())).number);
    await expect(changeStatus({ orderId: o.id, to: "delivered", userId: staff })).rejects.toThrow(); await changeStatus({ orderId: o.id, to: "confirmed", userId: staff });
    await expect(changeStatus({ orderId: o.id, to: "awaiting_confirmation", userId: staff })).rejects.toThrow();
  });
  it("gives stock back when cancelled, and takes it out when dispatched", async () => {
    const a = await left("banana-cream"), o = await byNumber((await placeOrder(form({ cart: { items: [{ variantId: v["banana-cream"], qty: 3 }], boxes: [] } }))).number); expect(await left("banana-cream")).toBe(a - 3);
    await changeStatus({ orderId: o.id, to: "cancelled", userId: staff }); expect(await left("banana-cream")).toBe(a);
    const o2 = await byNumber((await placeOrder(form({ cart: { items: [{ variantId: v["banana-cream"], qty: 3 }], boxes: [] } }))).number); for (const to of ["confirmed", "out_for_delivery"] as const) await changeStatus({ orderId: o2.id, to, userId: staff });
    expect(await db.$count(stockMovements, and(eq(stockMovements.orderId, o2.id), eq(stockMovements.type, "sale")))).toBe(1); expect(await left("banana-cream")).toBe(a - 3);
  });
  it("writes returned cans off unless staff put them back on sale", async () => {
    const go = async (restock: boolean) => { const o = await byNumber((await placeOrder(form({ cart: { items: [{ variantId: v["banana-cream"], qty: 2 }], boxes: [] } }))).number); for (const to of ["confirmed", "out_for_delivery"] as const) await changeStatus({ orderId: o.id, to, userId: staff }); const x = await left("banana-cream"); await changeStatus({ orderId: o.id, to: "returned", userId: staff, restock }); return (await left("banana-cream")) - x; };
    expect(await go(false)).toBe(0); expect(await go(true)).toBe(2);
  });
});

describe("money", () => {
  it("counts revenue only when cash arrives, never for unpaid or cancelled orders", async () => {
    const f0 = await finance(today, today), o = await byNumber((await placeOrder(form())).number); expect((await finance(today, today)).revenue).toBe(f0.revenue);
    await recordPayment({ orderId: o.id, amount: 10000, direction: "in", method: "cod", userId: staff }); const f1 = await finance(today, today);
    expect(f1.revenue - f0.revenue).toBe(10000); expect((await byNumber(o.number)).paymentStatus).toBe("partial"); expect(Math.round(f1.cogs - f0.cogs)).toBe(Math.round(4 * 2750 * (10000 / 23000)));
    await expect(recordPayment({ orderId: o.id, amount: 50000, direction: "in", method: "cod", userId: staff })).rejects.toThrow(); await expect(recordPayment({ orderId: o.id, amount: 10001, direction: "out", method: "cod", userId: staff })).rejects.toThrow();
    await recordPayment({ orderId: o.id, amount: 13000, direction: "in", method: "cod", userId: staff }); expect((await byNumber(o.number)).paymentStatus).toBe("paid");
    await changeStatus({ orderId: o.id, to: "cancelled", userId: staff }); const f2 = await finance(today, today); expect(f2.revenue).toBe(f0.revenue); expect(f2.cashIn - f0.cashIn).toBe(23000);
    await recordPayment({ orderId: o.id, amount: 23000, direction: "out", method: "cod", userId: staff }); expect((await finance(today, today)).cashIn).toBe(f0.cashIn);
  });
  it("shows the same totals on the overview as in the payments table", async () => {
    const [{ sum }] = await db.select({ sum: sql<number>`coalesce(sum(case when direction = 'in' then amount_iqd else -amount_iqd end), 0)::float8` }).from(payments).innerJoin(orders, eq(orders.id, payments.orderId)).where(sql`${orders.status} <> 'cancelled' and ${payments.receivedAt} >= now() - interval '400 days'`);
    const f = await finance(addDays(today, -399), today); expect(f.received - f.refunded).toBe(sum); const o = await overview(addDays(today, -399), today); expect(o.orders).toBe(await db.$count(orders, sql`status <> 'cancelled'`));
  });
});

describe("inventory and shops", () => {
  it("writes off expired batches once, and records them as waste", async () => { const w = (await finance(today, today)).waste; expect(await sweepExpired(staff)).toBe(1); expect((await finance(today, today)).waste - w).toBe(9 * 3000); expect(await sweepExpired(staff)).toBe(0); });
  it("refuses to remove cans that are reserved for customers", async () => { const [b] = await db.select().from(productionBatches).where(sql`qty_reserved > 0 and status = 'available'`).limit(1); await expect(db.transaction((tx) => moveStock(tx, { batchId: b.id, type: "damaged", qty: -(b.qtyOnHand - b.qtyReserved + 1), reason: "x", userId: staff }))).rejects.toThrow(); });
  it("tracks what a shop holds, sold and owes", async () => {
    const [r] = await db.insert(retailers).values({ nameEn: "Test shop", nameAr: "محل" }).returning(), m = { retailerId: r.id, variantId: v["banana-cream"], price: 4000, on: today, userId: staff }, have = await left("banana-cream");
    await recordRetail({ ...m, kind: "delivered", qty: 10 }); expect(await left("banana-cream")).toBe(have - 10); await recordRetail({ ...m, kind: "sold", qty: 6 });
    await expect(recordRetail({ ...m, kind: "sold", qty: 5 })).rejects.toThrow(); const [s] = await db.select().from(retailerStock).where(eq(retailerStock.retailerId, r.id)); expect(s.qty).toBe(4);
    const before = await finance(today, today); await recordRetailPayment({ retailerId: r.id, amount: 24000, on: today, userId: staff }); expect((await finance(today, today)).revenue - before.revenue).toBe(24000);
  });
  it("flags low stock", async () => { const l = (await stockLevels()).find((x) => x.variantId === v["choco-coco"])!; expect(l.available).toBeLessThanOrEqual(l.threshold); });
});

describe("subscriptions", () => {
  it("waits for the team, then schedules, skips, pauses and creates orders once", async () => {
    const [p] = await db.select().from(subscriptionPlans).where(eq(subscriptionPlans.slug, "starter")), [c] = await db.insert(customers).values({ name: "Sub Person", phone: "+9647706660001" }).returning(), days = district.deliveryDays.slice(0, 1);
    const number = await requestSubscription({ locale: "en", planId: p.id, items: [{ variantId: v["chocolate-malt"], qty: p.cansPerWeek ?? 3 }], deliveryDays: days, weeks: 4, districtId: district.id, neighborhood: "601", street: "1", landmark: "Bridge", house: "2", slotId: slot }, c);
    const get = async () => (await db.select().from(subscriptions).where(eq(subscriptions.number, number)))[0], s = await get(); expect(s.status).toBe("requested");
    const drops = () => db.select().from(subscriptionDeliveries).where(eq(subscriptionDeliveries.subscriptionId, s.id)).orderBy(subscriptionDeliveries.deliverOn); expect(await createDueOrders(addDays(today, 40), staff)).toMatchObject({ created: 0 });
    await confirmSubscription(s.id); let d = await drops(); expect(d.length).toBe(4); expect(d.reduce((a, x) => a + x.cans, 0)).toBe(4 * (p.cansPerWeek ?? 3));
    await skipDelivery(s.id, d[3].id); await pauseSubscription(s.id); expect(await createDueOrders(addDays(today, 40), staff)).toMatchObject({ created: 0 }); await resumeSubscription(s.id); d = await drops();
    const due = d.find((x) => x.status === "scheduled")!.deliverOn, runs = await Promise.all([createDueOrders(due, staff), createDueOrders(due, staff)]); expect(runs.reduce((a, r) => a + r.created, 0)).toBe(1);
    const [o] = await db.select().from(orders).where(and(eq(orders.phone, c.phone), eq(orders.source, "subscription"))); expect(o.status).toBe("confirmed"); expect(o.totalIqd).toBe(d.find((x) => x.deliverOn === due)!.amountIqd);
  });
});

describe("privacy", () => {
  it("shows a customer only their own rows, even when the query asks for all", async () => {
    const [a, b] = await db.select().from(customers).where(sql`exists (select 1 from orders o where o.customer_id = ${customers.id})`).limit(2);
    const mine = await asCustomer(a.id, (tx) => tx.select({ c: orders.customerId }).from(orders)); expect(mine.length).toBeGreaterThan(0); expect(mine.every((r) => r.c === a.id)).toBe(true);
    expect(await asCustomer(a.id, (tx) => tx.select().from(orders).where(eq(orders.customerId, b.id)))).toEqual([]);
  });
  it("blocks that role from costs, staff accounts, formulas and expenses", async () => { const [a] = await db.select().from(customers).limit(1); for (const t of ["product_confidential", "production_batches", "users", "expenses", "audit_logs", "retailer_payments", "wholesale_applications"]) await expect(asCustomer(a.id, (tx) => tx.execute(sql.raw(`select * from ${t}`))), t).rejects.toThrow(); });
});

describe("dashboard queries", () => {
  it("finds orders by number, Arabic-digit phone and area", async () => {
    const o = await byNumber((await placeOrder(form({ phone: "07709998877" }))).number); expect((await findOrders({ q: o.number }, 5)).map((x) => x.id)).toEqual([o.id]); expect((await findOrders({ q: "٠٧٧٠٩٩٩٨٨٧٧" }, 5)).map((x) => x.id)).toContain(o.id);
    expect((await findOrders({ district: district.id, status: "awaiting_confirmation" }, 100)).every((x) => x.status === "awaiting_confirmation")).toBe(true); expect(await findOrders({ q: "%' or 1=1 --" }, 5)).toEqual([]);
  });
  it("adds up what each customer spent", async () => { const [c] = await customerRows({ sort: "spent" }, 1), [{ n }] = await db.select({ n: sql<number>`sum(case when direction = 'in' then amount_iqd else -amount_iqd end)::float8` }).from(payments).where(inArray(payments.orderId, db.select({ id: orders.id }).from(orders).where(and(eq(orders.customerId, c.id), sql`status <> 'cancelled'`)))); expect(c.spent).toBe(n); });
});
