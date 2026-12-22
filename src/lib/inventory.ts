import { and, asc, eq, sql } from "drizzle-orm";
import { db, orderAllocations, orderItems, productionBatches, stockMovements, type Executor, type Tx } from "@/db";
import { addDays, baghdadDate } from "./dates";
import { UserError } from "./errors";

export class StockError extends Error {
  constructor(public variantId: string, public available: number) { super("insufficient_stock"); }
}

/** Units that can still be sold for each variant if they must be fresh through `deliverOn`. */
export async function availability(ex: Executor, deliverOn = baghdadDate(), minDays = 1): Promise<Map<string, number>> {
  const cutoff = addDays(deliverOn, minDays);
  const rows = await ex.select({ v: productionBatches.variantId, n: sql<number>`sum(${productionBatches.qtyOnHand} - ${productionBatches.qtyReserved})::int` })
    .from(productionBatches)
    .where(and(eq(productionBatches.status, "available"), sql`${productionBatches.expiresOn} >= ${cutoff}`))
    .groupBy(productionBatches.variantId);
  return new Map(rows.map((r) => [r.v, r.n]));
}

/** First-expired, first-out reservation. Locks the batches so two orders can never take the same can. */
export async function allocateFefo(tx: Tx, a: { variantId: string; qty: number; deliverOn: string; minDays: number }) {
  const cutoff = addDays(a.deliverOn, a.minDays);
  const batches = await tx.select().from(productionBatches)
    .where(and(eq(productionBatches.variantId, a.variantId), eq(productionBatches.status, "available"),
      sql`${productionBatches.expiresOn} >= ${cutoff}`, sql`${productionBatches.qtyOnHand} > ${productionBatches.qtyReserved}`))
    .orderBy(asc(productionBatches.expiresOn), asc(productionBatches.manufacturedOn), asc(productionBatches.id)).for("update");
  let left = a.qty;
  const out: { batchId: string; qty: number; unitCostIqd: number | null }[] = [];
  for (const b of batches) {
    if (!left) break;
    const take = Math.min(left, b.qtyOnHand - b.qtyReserved);
    out.push({ batchId: b.id, qty: take, unitCostIqd: b.unitCostIqd });
    left -= take;
  }
  if (left) throw new StockError(a.variantId, a.qty - left);
  for (const o of out) await tx.update(productionBatches).set({ qtyReserved: sql`${productionBatches.qtyReserved} + ${o.qty}` }).where(eq(productionBatches.id, o.batchId));
  return out;
}

const allocationsOf = (tx: Tx, orderId: string) =>
  tx.select({ batchId: orderAllocations.batchId, qty: orderAllocations.qty }).from(orderAllocations)
    .innerJoin(orderItems, eq(orderItems.id, orderAllocations.orderItemId)).where(eq(orderItems.orderId, orderId));

const settle = (tx: Tx, batchId: string) =>
  tx.update(productionBatches).set({ status: "depleted" }).where(and(eq(productionBatches.id, batchId), eq(productionBatches.qtyOnHand, 0), eq(productionBatches.status, "available")));

/** Cancelled before dispatch: the reservation simply lapses. */
export async function releaseOrder(tx: Tx, orderId: string) {
  for (const a of await allocationsOf(tx, orderId))
    await tx.update(productionBatches).set({ qtyReserved: sql`${productionBatches.qtyReserved} - ${a.qty}` }).where(eq(productionBatches.id, a.batchId));
}
/** Dispatched: reserved cans physically leave stock. */
export async function commitOrder(tx: Tx, orderId: string, userId: string | null) {
  for (const a of await allocationsOf(tx, orderId)) {
    await tx.update(productionBatches).set({ qtyOnHand: sql`${productionBatches.qtyOnHand} - ${a.qty}`, qtyReserved: sql`${productionBatches.qtyReserved} - ${a.qty}` }).where(eq(productionBatches.id, a.batchId));
    await tx.insert(stockMovements).values({ batchId: a.batchId, type: "sale", qty: -a.qty, orderId, userId });
    await settle(tx, a.batchId);
  }
}
/** Returned after dispatch. Chilled food is written off unless staff explicitly restock it. */
export async function returnOrder(tx: Tx, orderId: string, userId: string | null, restock: boolean) {
  for (const a of await allocationsOf(tx, orderId)) {
    await tx.insert(stockMovements).values({ batchId: a.batchId, type: "customer_return", qty: a.qty, orderId, userId });
    if (restock) await tx.update(productionBatches).set({ qtyOnHand: sql`${productionBatches.qtyOnHand} + ${a.qty}`, status: sql`case when ${productionBatches.status} = 'depleted' then 'available'::batch_status else ${productionBatches.status} end` }).where(eq(productionBatches.id, a.batchId));
    else await tx.insert(stockMovements).values({ batchId: a.batchId, type: "waste", qty: -a.qty, reason: "Customer return written off", orderId, userId });
  }
}

export type StockChange = "damaged" | "expired" | "waste" | "adjustment" | "customer_return" | "retailer_return";
/** Manual correction. Signed quantity; never lets stock fall below what is promised to customers. */
export async function moveStock(tx: Tx, m: { batchId: string; type: StockChange; qty: number; reason?: string; userId: string | null; retailerId?: string }) {
  const [b] = await tx.select().from(productionBatches).where(eq(productionBatches.id, m.batchId)).for("update");
  if (!b) throw new UserError("Batch not found.", "الوجبة غير موجودة.");
  if (b.qtyOnHand + m.qty < b.qtyReserved) throw new UserError(`Only ${b.qtyOnHand - b.qtyReserved} units in this batch are free; ${b.qtyReserved} are reserved for orders.`, `المتاح في هذه الوجبة ${b.qtyOnHand - b.qtyReserved} فقط، و${b.qtyReserved} محجوزة للطلبات.`);
  await tx.update(productionBatches).set({ qtyOnHand: b.qtyOnHand + m.qty, status: b.status === "depleted" && m.qty > 0 ? "available" : b.status }).where(eq(productionBatches.id, m.batchId));
  await tx.insert(stockMovements).values({ batchId: m.batchId, type: m.type, qty: m.qty, reason: m.reason, userId: m.userId, retailerId: m.retailerId });
  await settle(tx, m.batchId);
}

/** Daily job. Selling expired stock is already impossible; this records the write-off. */
export async function sweepExpired(userId: string | null = null): Promise<number> {
  return db.transaction(async (tx) => {
    const rows = await tx.select().from(productionBatches)
      .where(and(eq(productionBatches.status, "available"), sql`${productionBatches.expiresOn} <= ${baghdadDate()}`)).for("update");
    for (const b of rows) {
      const free = b.qtyOnHand - b.qtyReserved;
      await tx.update(productionBatches).set({ status: "expired", qtyOnHand: b.qtyReserved }).where(eq(productionBatches.id, b.id));
      if (free) await tx.insert(stockMovements).values({ batchId: b.id, type: "expired", qty: -free, reason: "Passed expiry date", userId });
    }
    return rows.length;
  });
}
