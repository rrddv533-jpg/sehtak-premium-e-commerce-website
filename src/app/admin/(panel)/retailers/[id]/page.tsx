import { and, asc, desc, eq, sql } from "drizzle-orm";
import { notFound } from "next/navigation";
import { MoveForm, RetailPayForm } from "@/components/admin/retail";
import { Empty, Figure, Figures, Panel, Title } from "@/components/admin/ui";
import { db, productionBatches, products, productTranslations, productVariants, retailerDeliveries, retailerPayments, retailers, retailerStock } from "@/db";
import { staffPage } from "@/lib/admin/run";
import { baghdadDate, formatDate } from "@/lib/dates";
import { retailBalances } from "@/lib/finance";
import { formatIQD } from "@/lib/money";
import { intlPhone, waLink } from "@/lib/phone";

export const metadata = { title: "Shop" };
export default async function Retailer({ params }: PageProps<"/admin/retailers/[id]">) {
  const { l, L } = await staffPage("retailers"), { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [[r], bal, vs, stock, log, pays, batches] = await Promise.all([db.select().from(retailers).where(eq(retailers.id, id)), retailBalances(), db.select({ id: productVariants.id, name: productTranslations.name }).from(productVariants).innerJoin(products, and(eq(products.id, productVariants.productId), eq(products.status, "active"))).innerJoin(productTranslations, and(eq(productTranslations.productId, products.id), eq(productTranslations.locale, l))).orderBy(asc(products.sort)), db.select().from(retailerStock).where(eq(retailerStock.retailerId, id)), db.select().from(retailerDeliveries).where(eq(retailerDeliveries.retailerId, id)).orderBy(desc(retailerDeliveries.occurredOn), desc(retailerDeliveries.createdAt)).limit(60), db.select().from(retailerPayments).where(eq(retailerPayments.retailerId, id)).orderBy(desc(retailerPayments.receivedOn)).limit(30), db.select({ id: productionBatches.id, variantId: productionBatches.variantId, code: productionBatches.code }).from(productionBatches).where(and(eq(productionBatches.status, "available"), sql`${productionBatches.expiresOn} > ${baghdadDate()}`))]);
  if (!r) notFound();
  const b = bal.find((x) => x.id === id)!, iqd = (n: number) => formatIQD(n, l), name = (v: string) => vs.find((x) => x.id === v)?.name ?? "";
  const kinds: Record<string, string> = { delivered: L("Delivered", "تسليم"), sold: L("Sold", "بيع"), returned: L("Returned", "مرتجع") };
  return (
    <>
      <Title back={{ href: "/admin/retailers", label: L("Shops", "نقاط البيع") }} side={r.contactPhone && <><a className="b ltr-iso" href={`tel:${r.contactPhone}`}>{intlPhone(r.contactPhone)}</a><a className="b" target="_blank" rel="noopener" href={waLink(r.contactPhone)}>WhatsApp</a></>}>{l === "ar" ? r.nameAr : r.nameEn}</Title>
      <div className="mb-5"><Figures><Figure label={L("Delivered", "سُلّم")} value={b.delivered} /><Figure label={L("Sold", "بيع")} value={b.sold} /><Figure label={L("Returned", "مرتجع")} value={b.returned} /><Figure label={L("Billed", "قيمة المبيعات")} value={iqd(b.billed)} /><Figure label={L("Still owed", "المتبقي عليه")} value={iqd(b.balance)} /><Figure label={L("Profit on what sold", "ربح المبيعات")} value={iqd(b.billed - b.cost)} /></Figures></div>
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Panel title={L("Record a movement", "تسجيل حركة")}><MoveForm retailerId={id} products={vs.map((v) => { const s = stock.find((x) => x.variantId === v.id); return { ...v, held: s?.qty ?? 0, price: s?.wholesalePriceIqd ?? null }; })} batches={batches} /></Panel>
        <div className="grid gap-5"><Panel title={L("On the shelf now", "الموجود الآن")} side={r.nextDeliveryOn && <span className="soft">{L("Next delivery", "التوصيل القادم")} {formatDate(r.nextDeliveryOn, l)}</span>} flush>{stock.length ? <table className="tbl"><tbody>{stock.map((s) => <tr key={s.variantId}><td>{name(s.variantId)}</td><td className="n font-semibold">{s.qty}</td><td className="n">{s.wholesalePriceIqd != null && iqd(s.wholesalePriceIqd)}</td></tr>)}</tbody></table> : <Empty>{L("Nothing delivered yet.", "لم يُسلّم شيء بعد.")}</Empty>}</Panel><Panel title={L("Payment received", "استلام دفعة")}><RetailPayForm key={b.balance} retailerId={id} due={b.balance} /></Panel></div>
        <Panel title={L("Movements", "الحركات")} flush>{log.length ? <table className="tbl"><tbody>{log.map((x) => <tr key={x.id}><td className="whitespace-nowrap">{formatDate(x.occurredOn, l)}</td><td>{kinds[x.kind]}{x.note && <span className="soft">, {x.note}</span>}</td><td>{name(x.variantId)}</td><td className="n font-semibold">{x.qty}</td><td className="n">{iqd(x.wholesalePriceIqd)}</td></tr>)}</tbody></table> : <Empty>{L("No movements yet.", "لا توجد حركات بعد.")}</Empty>}</Panel>
        <Panel title={L("Payments", "الدفعات")} flush>{pays.length ? <table className="tbl"><tbody>{pays.map((x) => <tr key={x.id}><td>{formatDate(x.receivedOn, l)}</td><td className="soft">{x.note}</td><td className="n font-semibold">{iqd(x.amountIqd)}</td></tr>)}</tbody></table> : <Empty>{L("No payments yet.", "لا توجد دفعات بعد.")}</Empty>}</Panel>
      </div>
    </>
  );
}
