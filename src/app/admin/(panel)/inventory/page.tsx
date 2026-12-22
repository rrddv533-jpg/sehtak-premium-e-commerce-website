import { and, asc, desc, eq, ne, sql } from "drizzle-orm";
import { Bars } from "@/components/admin/charts";
import { Batches, NewBatch, SweepButton } from "@/components/admin/inventory";
import { Empty, Panel, Tabs, Title } from "@/components/admin/ui";
import { db, productionBatches, products, productTranslations, productVariants, stockMovements, users } from "@/db";
import { batchLabel, moveLabel } from "@/lib/admin/labels";
import { stockLevels } from "@/lib/admin/metrics";
import { one } from "@/lib/admin/range";
import { staffPage } from "@/lib/admin/run";
import { baghdadDate, formatInstant } from "@/lib/dates";

export const metadata = { title: "Inventory" };
export default async function Inventory({ searchParams }: PageProps<"/admin/inventory">) {
  const { l, L } = await staffPage("inventory"), tab = one((await searchParams).tab) || "stock";
  const named = db.select({ v: productVariants.id, name: productTranslations.name, shelf: products.shelfLifeDays, status: products.status, sort: products.sort }).from(productVariants).innerJoin(products, eq(products.id, productVariants.productId)).innerJoin(productTranslations, and(eq(productTranslations.productId, products.id), eq(productTranslations.locale, l))).orderBy(asc(products.sort));
  const [names, levels, batches, [{ stale }]] = await Promise.all([named, stockLevels(), tab === "history" ? [] : db.select().from(productionBatches).where(tab === "all" ? undefined : and(ne(productionBatches.status, "depleted"), ne(productionBatches.status, "expired"))).orderBy(asc(productionBatches.expiresOn)).limit(400), db.execute<{ stale: number }>(sql`select count(*)::int stale from production_batches where status = 'available' and expires_on <= ${baghdadDate()}::date`)]);
  const moves = tab === "history" ? await db.select({ m: stockMovements, code: productionBatches.code, v: productionBatches.variantId, by: users.name }).from(stockMovements).innerJoin(productionBatches, eq(productionBatches.id, stockMovements.batchId)).leftJoin(users, eq(users.id, stockMovements.userId)).orderBy(desc(stockMovements.createdAt)).limit(200) : [];
  const name = (v: string) => names.find((x) => x.v === v)?.name ?? "";
  return (
    <>
      <Title side={<><SweepButton n={stale} /><a className="b" href="/admin/export/inventory">{L("Export CSV", "تصدير CSV")}</a><NewBatch products={names.filter((n) => n.status !== "archived").map((n) => ({ variantId: n.v, name: n.name, shelf: n.shelf }))} /></>}>{L("Inventory", "المخزون")}</Title>
      <Panel className="mb-5 max-w-3xl" title={L("Ready to sell", "جاهز للبيع")}><Bars unit={L("cans", "علبة")} rows={levels.map((s) => ({ name: l === "ar" ? s.nameAr : s.nameEn, value: s.available, alert: s.available <= s.threshold, note: s.available <= s.threshold ? L("Low", "منخفض") : undefined }))} /></Panel>
      <Tabs base="/admin/inventory" now={tab} tabs={[{ id: "stock", label: L("In stock", "المتوفر") }, { id: "all", label: L("All batches", "كل الوجبات") }, { id: "history", label: L("Movements", "الحركات") }]} />
      {tab === "history" ? <Panel flush><table className="tbl"><tbody>{moves.map(({ m, code, v, by }) => <tr key={m.id}><td className="soft whitespace-nowrap">{formatInstant(m.createdAt, l)}</td><td>{name(v)} <span className="soft ltr-iso">{code}</span></td><td>{L(...moveLabel[m.type])}{m.reason && <span className="soft">, {m.reason}</span>}</td><td className="n font-semibold ltr-iso">{m.qty > 0 ? `+${m.qty}` : m.qty}</td><td className="soft">{by}</td></tr>)}</tbody></table></Panel>
        : batches.length ? <><Batches rows={batches.map((b) => ({ id: b.id, code: b.code, name: name(b.variantId), made: b.manufacturedOn, exp: b.expiresOn, ...((x) => ({ status: x, label: L(...batchLabel[x]) }))(b.status === "available" && b.expiresOn <= baghdadDate() ? "expired" : b.status), produced: b.qtyProduced, hand: b.qtyOnHand, reserved: b.qtyReserved, cost: b.unitCostIqd, notes: b.notes ?? "" }))} /><p className="soft mt-3">{L("Orders always take the batch that expires first. Expired batches can't be sold, even before they are written off.", "الطلبات تأخذ دائماً الوجبة الأقرب للانتهاء. ولا يمكن بيع الوجبات المنتهية حتى قبل شطبها.")}</p></> : <div className="panel"><Empty>{L("No batches yet. Add one and its product becomes available to order.", "لا توجد وجبات بعد. أضف وجبة ليصبح منتجها متاحاً للطلب.")}</Empty></div>}
    </>
  );
}
