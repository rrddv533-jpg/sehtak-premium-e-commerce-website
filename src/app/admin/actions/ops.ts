"use server";
import { and, eq } from "drizzle-orm";
import { updateTag } from "next/cache";
import { z } from "zod";
import { db, PIPELINE, productionBatches, stockMovements, subscriptions, wholesaleApplications } from "@/db";
import { audit, run, type Res } from "@/lib/admin/run";
import { addDays, baghdadDate } from "@/lib/dates";
import { UserError } from "@/lib/errors";
import { moveStock, sweepExpired } from "@/lib/inventory";
import { recordRetail, recordRetailPayment } from "@/lib/retailers";
import { cancelSubscription, confirmSubscription, createDueOrders, extendSubscription, pauseSubscription, resumeSubscription, skipDelivery, SubscriptionError } from "@/lib/subscriptions";

const id = z.uuid(), qty = z.number().int().positive().max(1e6), day = z.iso.date(), note = z.string().trim().max(400).optional();

/* ---- inventory */
export async function addBatch(b: { code: string; variantId: string; manufacturedOn: string; expiresOn: string; qty: number; unitCost: number | null; notes?: string }): Promise<Res> {
  return run("inventory", async (u) => {
    const p = z.object({ code: z.string().trim().min(1).max(40), variantId: id, manufacturedOn: day, expiresOn: day, qty, unitCost: z.number().int().min(0).max(1e7).nullable(), notes: note }).parse(b);
    if (p.manufacturedOn > baghdadDate()) throw new UserError("The production date can't be in the future.", "لا يمكن أن يكون تاريخ الإنتاج في المستقبل.");
    if (p.expiresOn <= baghdadDate()) throw new UserError("This batch has already expired.", "هذه الوجبة منتهية الصلاحية.");
    const out = await db.transaction(async (tx) => {
      const [row] = await tx.insert(productionBatches).values({ code: p.code.toUpperCase(), variantId: p.variantId, manufacturedOn: p.manufacturedOn, expiresOn: p.expiresOn, qtyProduced: p.qty, qtyOnHand: p.qty, unitCostIqd: p.unitCost, notes: p.notes || null }).returning({ id: productionBatches.id });
      await tx.insert(stockMovements).values({ batchId: row.id, type: "produced", qty: p.qty, userId: u.id });
      await audit(tx, u, "create", "batch", row.id, { code: p.code, qty: p.qty, expiresOn: p.expiresOn });
      return row.id;
    });
    updateTag("catalog"); return { id: out };
  });
}
export async function adjustStock(batchId: string, type: "damaged" | "waste" | "add" | "remove", amount: number, reason: string): Promise<Res> {
  return run("inventory", async (u) => {
    const q = qty.parse(amount), k = z.enum(["damaged", "waste", "add", "remove"]).parse(type), r = z.string().trim().min(2).max(300).parse(reason);
    await db.transaction(async (tx) => { await moveStock(tx, { batchId: id.parse(batchId), type: k === "add" || k === "remove" ? "adjustment" : k, qty: k === "add" ? q : -q, reason: r, userId: u.id }); await audit(tx, u, `stock:${k}`, "batch", batchId, { qty: q, reason: r }); });
    updateTag("catalog");
  });
}
export async function editBatch(batchId: string, b: { unitCost: number | null; hold: boolean; notes: string }): Promise<Res> {
  return run("inventory", async (u) => {
    const [cur] = await db.select().from(productionBatches).where(eq(productionBatches.id, id.parse(batchId)));
    if (!cur) throw new UserError("Batch not found.", "الوجبة غير موجودة.");
    const status = b.hold && cur.status === "available" ? "quarantined" : !b.hold && cur.status === "quarantined" ? (cur.expiresOn <= baghdadDate() ? "expired" : "available") : cur.status;
    await db.update(productionBatches).set({ unitCostIqd: z.number().int().min(0).max(1e7).nullable().parse(b.unitCost), notes: note.parse(b.notes) || null, status }).where(eq(productionBatches.id, batchId));
    await audit(db, u, "update", "batch", batchId, { unitCostIqd: b.unitCost, status }); updateTag("catalog");
  });
}
export async function sweepNow(): Promise<Res> { return run("inventory", async (u) => { const n = await sweepExpired(u.id); await audit(db, u, "expired_sweep", "batch", null, { batches: n }); updateTag("catalog"); return { data: String(n) }; }); }

/* ---- shops */
export async function retailMove(m: { retailerId: string; kind: "delivered" | "sold" | "returned"; variantId: string; qty: number; price: number; on: string; note?: string; restockBatchId?: string | null }): Promise<Res> {
  return run("retailers", async (u) => {
    const p = z.object({ retailerId: id, kind: z.enum(["delivered", "sold", "returned"]), variantId: id, qty, price: z.number().int().min(0).max(1e7), on: day, note, restockBatchId: id.nullable().optional() }).parse(m);
    await recordRetail({ ...p, userId: u.id }); await audit(db, u, `shop:${p.kind}`, "retailer", p.retailerId, { variantId: p.variantId, qty: p.qty, price: p.price });
    updateTag("stores"); updateTag("catalog");
  });
}
export async function retailPay(p: { retailerId: string; amount: number; on: string; note?: string }): Promise<Res> {
  return run("retailers", async (u) => { const x = z.object({ retailerId: id, amount: qty.max(1e9), on: day, note }).parse(p); await recordRetailPayment({ ...x, userId: u.id }); await audit(db, u, "shop:payment", "retailer", x.retailerId, { amount: x.amount }); });
}

/* ---- wholesale pipeline */
export async function updateLead(leadId: string, b: { status?: string; internalNotes?: string }): Promise<Res> {
  return run("wholesale", async (u) => {
    const p = z.object({ status: z.enum(PIPELINE).optional(), internalNotes: z.string().max(4000).optional() }).parse(b);
    await db.update(wholesaleApplications).set(p).where(eq(wholesaleApplications.id, id.parse(leadId))); await audit(db, u, "update", "wholesale", leadId, { status: p.status });
  });
}

/* ---- subscriptions */
const WHY: Record<string, [string, string]> = {
  status: ["That isn't possible in the subscription's current state.", "هذا الإجراء غير ممكن في حالة الاشتراك الحالية."], too_late: ["This delivery is already being prepared.", "هذه التوصيلة قيد التجهيز."],
  quantity: ["The mix doesn't match the plan.", "التشكيلة لا تطابق الباقة."], unavailable: ["A flavour in this mix isn't on sale.", "إحدى النكهات غير متوفرة للبيع."], not_found: ["Subscription not found.", "الاشتراك غير موجود."], weeks: ["Choose a valid number of weeks.", "اختر عدد أسابيع صحيحاً."],
};
export async function subscriptionStep(subId: string, step: "confirm" | "pause" | "resume" | "cancel" | "extend" | "skip" | "notes", arg?: string): Promise<Res> {
  return run("subscriptions", async (u) => {
    const s = id.parse(subId);
    try {
      if (step === "confirm") await confirmSubscription(s); if (step === "pause") await pauseSubscription(s); if (step === "resume") await resumeSubscription(s); if (step === "cancel") await cancelSubscription(s);
      if (step === "extend") await extendSubscription(s, z.number().int().min(1).max(26).parse(Number(arg))); if (step === "skip") await skipDelivery(s, id.parse(arg));
      if (step === "notes") await db.update(subscriptions).set({ adminNotes: z.string().max(2000).parse(arg ?? "") }).where(and(eq(subscriptions.id, s)));
    } catch (e) { if (e instanceof SubscriptionError) throw new UserError(...(WHY[e.code] ?? WHY.status)); throw e; }
    await audit(db, u, step, "subscription", s, step === "notes" ? {} : { arg });
  });
}
/** Turns every drop due in the next two days into a normal order. The daily job does the same; running both creates nothing twice. */
export async function runDue(): Promise<Res> {
  return run("subscriptions", async (u) => { const r = await createDueOrders(addDays(baghdadDate(), 2), u.id); await audit(db, u, "create_due_orders", "subscription", null, { created: r.created, failed: r.failed.length }); updateTag("catalog"); return { data: JSON.stringify(r) }; });
}
