"use server";
import { and, eq, inArray, sql } from "drizzle-orm";
import { after } from "next/server";
import { updateTag } from "next/cache";
import { z } from "zod";
import { db, ORDER_STATUSES, orders, users } from "@/db";
import { audit, run, type Res } from "@/lib/admin/run";
import { baghdadDate } from "@/lib/dates";
import { UserError } from "@/lib/errors";
import { reportPurchase } from "@/lib/meta-capi";
import { changeStatus, recordPayment } from "@/lib/orders";

const id = z.uuid(), status = z.enum(ORDER_STATUSES), note = z.string().trim().max(400).optional();

export async function setOrderStatus(orderId: string, to: string, n?: string, restock = false): Promise<Res> {
  return run("orders", async (u) => {
    const s = status.parse(to);
    await changeStatus({ orderId: id.parse(orderId), to: s, userId: u.id, note: note.parse(n), restock });
    await audit(db, u, `status:${s}`, "order", orderId, { note: n, restock });
    updateTag("catalog");
    if (s === "confirmed") after(() => reportPurchase(orderId));
  });
}
export async function payOrder(orderId: string, amount: number, direction: "in" | "out", n?: string): Promise<Res> {
  return run("payments", async (u) => {
    const a = z.number().int().positive().max(1e9).parse(amount), d = z.enum(["in", "out"]).parse(direction);
    await recordPayment({ orderId: id.parse(orderId), amount: a, direction: d, method: "cod", note: note.parse(n), userId: u.id });
    await audit(db, u, d === "in" ? "payment" : "refund", "order", orderId, { amount: a });
  });
}
export async function saveOrderNotes(orderId: string, text: string): Promise<Res> {
  return run("orders", async (u) => { await db.update(orders).set({ adminNotes: z.string().max(2000).parse(text) }).where(eq(orders.id, id.parse(orderId))); await audit(db, u, "notes", "order", orderId); });
}
export async function assignOrders(ids: string[], userId: string | null): Promise<Res> {
  return run("orders", async (u) => {
    const list = z.array(id).min(1).max(200).parse(ids);
    if (userId) { const [d] = await db.select({ r: users.role }).from(users).where(and(eq(users.id, id.parse(userId)), eq(users.isActive, true))); if (!d || d.r === "customer") throw new UserError("Choose someone from the team.", "اختر شخصاً من الفريق."); }
    await db.update(orders).set({ assignedTo: userId }).where(inArray(orders.id, list));
    await audit(db, u, "assign", "order", list.length === 1 ? list[0] : null, { orders: list.length, userId });
  });
}
export async function rescheduleOrder(orderId: string, date: string): Promise<Res> {
  return run("orders", async (u) => {
    const d = z.iso.date().parse(date);
    if (d < baghdadDate()) throw new UserError("Choose today or a later date.", "اختر اليوم أو تاريخاً لاحقاً.");
    const [{ first }] = await db.execute<{ first: string | null }>(sql`select min(b.expires_on)::text "first" from order_allocations a join order_items i on i.id = a.order_item_id join production_batches b on b.id = a.batch_id where i.order_id = ${orderId}`);
    if (first && first <= d) throw new UserError(`The cans set aside for this order expire on ${first}. Choose an earlier date.`, `العلب المحجوزة لهذا الطلب تنتهي في ${first}. اختر تاريخاً أقرب.`);
    const r = await db.update(orders).set({ deliveryDate: d, splitDates: [] }).where(and(eq(orders.id, id.parse(orderId)), inArray(orders.status, ["awaiting_confirmation", "confirmed", "preparing"]))).returning({ id: orders.id });
    if (!r.length) throw new UserError("This order has already left, so its date can't change.", "الطلب خرج للتوصيل ولا يمكن تغيير موعده.");
    await audit(db, u, "reschedule", "order", orderId, { date: d });
  });
}
/** For drivers. They can only touch orders assigned to them, and only move them along the last step. */
export async function driverUpdate(orderId: string, to: "out_for_delivery" | "delivered" | "returned", collected: number | null): Promise<Res> {
  return run("delivery", async (u) => {
    const [o] = await db.select().from(orders).where(eq(orders.id, id.parse(orderId)));
    if (!o || (u.role === "delivery_staff" && o.assignedTo !== u.id)) throw new UserError("This order isn't assigned to you.", "هذا الطلب غير مسند إليك.");
    await changeStatus({ orderId, to: z.enum(["out_for_delivery", "delivered", "returned"]).parse(to), userId: u.id });
    if (to === "delivered" && collected) await recordPayment({ orderId, amount: z.number().int().positive().parse(collected), direction: "in", method: "cod", note: "Collected on delivery", userId: u.id });
    await audit(db, u, `status:${to}`, "order", orderId, { collected });
    updateTag("catalog");
  });
}
