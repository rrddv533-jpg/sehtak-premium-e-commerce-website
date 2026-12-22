import { and, desc, eq, sql } from "drizzle-orm";
import { db, productionBatches, retailerDeliveries, retailerPayments, retailers, retailerStock, stockMovements } from "@/db";
import { baghdadDate } from "./dates";
import { UserError } from "./errors";
import { allocateFefo, moveStock, StockError } from "./inventory";
import { loadSettings } from "./settings";

/** Stock handed to a shop, sales it reports, and cans that come back. Every step moves real batches. */
export async function recordRetail(m: { retailerId: string; kind: "delivered" | "sold" | "returned"; variantId: string; qty: number; price: number; on: string; note?: string; restockBatchId?: string | null; userId: string }) {
  if (m.on > baghdadDate()) throw new UserError("The date can't be in the future.", "لا يمكن أن يكون التاريخ في المستقبل.");
  await db.transaction(async (tx) => {
    const [shop] = await tx.select().from(retailers).where(eq(retailers.id, m.retailerId)).for("update");
    if (!shop) throw new UserError("Shop not found.", "نقطة البيع غير موجودة.");
    const key = and(eq(retailerStock.retailerId, m.retailerId), eq(retailerStock.variantId, m.variantId));
    const [held] = await tx.select().from(retailerStock).where(key).for("update");
    let unitCostIqd: number | null = null;
    if (m.kind === "delivered") {
      const s = await loadSettings();
      const parts = await allocateFefo(tx, { variantId: m.variantId, qty: m.qty, deliverOn: m.on, minDays: s.commerce.minDaysBeforeExpiry }).catch((e) => { throw e instanceof StockError ? new UserError(`Only ${e.available} fresh cans are in stock.`, `المتوفر ${e.available} علبة صالحة فقط.`) : e; });
      for (const p of parts) {
        await tx.update(productionBatches).set({ qtyReserved: sql`${productionBatches.qtyReserved} - ${p.qty}`, qtyOnHand: sql`${productionBatches.qtyOnHand} - ${p.qty}`, status: sql`case when ${productionBatches.qtyOnHand} = ${p.qty} then 'depleted'::batch_status else ${productionBatches.status} end` }).where(eq(productionBatches.id, p.batchId));
        await tx.insert(stockMovements).values({ batchId: p.batchId, type: "retailer_out", qty: -p.qty, retailerId: m.retailerId, userId: m.userId, reason: shop.nameEn });
      }
      if (parts.every((p) => p.unitCostIqd != null)) unitCostIqd = Math.round(parts.reduce((n, p) => n + p.qty * p.unitCostIqd!, 0) / m.qty);
      await tx.insert(retailerStock).values({ retailerId: m.retailerId, variantId: m.variantId, qty: m.qty, wholesalePriceIqd: m.price }).onConflictDoUpdate({ target: [retailerStock.retailerId, retailerStock.variantId], set: { qty: sql`${retailerStock.qty} + ${m.qty}`, wholesalePriceIqd: m.price, updatedAt: new Date() } });
    } else {
      if ((held?.qty ?? 0) < m.qty) throw new UserError(`The shop only has ${held?.qty ?? 0} of these.`, `الموجود لدى نقطة البيع ${held?.qty ?? 0} فقط.`);
      const [last] = await tx.select({ cost: retailerDeliveries.unitCostIqd }).from(retailerDeliveries).where(and(eq(retailerDeliveries.retailerId, m.retailerId), eq(retailerDeliveries.variantId, m.variantId), eq(retailerDeliveries.kind, "delivered"))).orderBy(desc(retailerDeliveries.occurredOn), desc(retailerDeliveries.createdAt)).limit(1);
      unitCostIqd = last?.cost ?? null;
      await tx.update(retailerStock).set({ qty: held.qty - m.qty, updatedAt: new Date() }).where(key);
      if (m.kind === "returned") {
        if (m.restockBatchId) await moveStock(tx, { batchId: m.restockBatchId, type: "retailer_return", qty: m.qty, userId: m.userId, retailerId: m.retailerId, reason: `Returned by ${shop.nameEn}` });
        else {
          // Not put back on sale: the cans are written off against the batch they most recently came from.
          const [from] = await tx.select({ b: stockMovements.batchId }).from(stockMovements).innerJoin(productionBatches, eq(productionBatches.id, stockMovements.batchId)).where(and(eq(stockMovements.retailerId, m.retailerId), eq(stockMovements.type, "retailer_out"), eq(productionBatches.variantId, m.variantId))).orderBy(desc(stockMovements.createdAt)).limit(1);
          if (from) await tx.insert(stockMovements).values([{ batchId: from.b, type: "retailer_return", qty: m.qty, retailerId: m.retailerId, userId: m.userId }, { batchId: from.b, type: "waste", qty: -m.qty, reason: `Returned by ${shop.nameEn}, written off`, retailerId: m.retailerId, userId: m.userId }]);
        }
      }
    }
    await tx.insert(retailerDeliveries).values({ retailerId: m.retailerId, kind: m.kind, variantId: m.variantId, qty: m.qty, wholesalePriceIqd: m.price, unitCostIqd, occurredOn: m.on, note: m.note || null, userId: m.userId });
  });
}
export const recordRetailPayment = (p: { retailerId: string; amount: number; on: string; note?: string; userId: string }) => db.insert(retailerPayments).values({ retailerId: p.retailerId, amountIqd: p.amount, receivedOn: p.on, note: p.note || null, recordedBy: p.userId });
