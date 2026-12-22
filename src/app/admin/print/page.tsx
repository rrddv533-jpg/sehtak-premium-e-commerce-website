import { inArray } from "drizzle-orm";
import { PrintBar } from "@/components/admin/print-bar";
import { Lockup } from "@/components/site/logo";
import { getT } from "@/content";
import { db, orderItems, orders } from "@/db";
import { one } from "@/lib/admin/range";
import { staffPage } from "@/lib/admin/run";
import { formatDate, formatInstant } from "@/lib/dates";
import { formatIQD, type Locale } from "@/lib/money";
import { intlPhone } from "@/lib/phone";
import { getSettings } from "@/lib/settings";

export const metadata = { title: "Print" };
/** Invoices print one per A4 page. Delivery slips print two per page and carry no prices beyond the amount to collect. */
export default async function Print({ searchParams }: PageProps<"/admin/print">) {
  const { L } = await staffPage("orders"), q = await searchParams, slip = one(q.type) === "slip";
  const ids = one(q.ids).split(",").filter((x) => /^[0-9a-f-]{36}$/.test(x)).slice(0, 100);
  const [os, items, s] = await Promise.all([ids.length ? db.select().from(orders).where(inArray(orders.id, ids)) : [], ids.length ? db.select().from(orderItems).where(inArray(orderItems.orderId, ids)) : [], getSettings()]);
  const list = await Promise.all(ids.map((x) => os.find((o) => o.id === x)).filter((o) => !!o).map(async (o) => ({ o, t: await getT(o.locale as Locale), l: o.locale as Locale, items: items.filter((i) => i.orderId === o.id) })));
  return (
    <main className="mx-auto max-w-[210mm] p-4 print:p-0">
      <PrintBar label={L(`${list.length} to print`, `${list.length} للطباعة`)} print={L("Print", "طباعة")} />
      {list.map(({ o, t, l, items }) => {
        const m = (n: number) => formatIQD(n, l), ar = l === "ar", S = (en: string, a: string) => (ar ? a : en), when = (o.splitDates.length ? o.splitDates.map((d) => formatDate(d.date, l)) : [formatDate(o.deliveryDate, l, { weekday: "long", day: "numeric", month: "long", year: "numeric" })]).join(ar ? " و" : " and ");
        const adr = <p>{ar ? o.districtNameAr : o.districtNameEn}, {o.neighborhood}<br />{[o.street, o.house].filter(Boolean).join(", ")}<br />{o.landmark}</p>;
        return slip ? (
          <article key={o.id} dir={ar ? "rtl" : "ltr"} lang={l} className="mb-4 break-inside-avoid rounded-lg border-2 border-black bg-white p-6 text-black print:mb-0 print:h-[136mm] print:[&:nth-of-type(odd)]:mb-[4mm]">
            <header className="flex items-start justify-between border-b-2 border-black pb-4"><Lockup className="h-7" /><b className="text-3xl font-extrabold ltr-iso">{o.number}</b></header>
            <div className="grid grid-cols-[1.4fr_1fr] gap-6 pt-4"><div className="text-lg"><b className="text-2xl">{o.name}</b><p className="ltr-iso rtl:text-end">{intlPhone(o.phone)}</p><div className="mt-2">{adr}</div>{o.notes && <p className="mt-2 border-s-4 border-black ps-3">{o.notes}</p>}</div>
              <div><b>{when}</b><p className="ltr-iso rtl:text-end">{o.slotLabel}</p><ul className="mt-3">{items.map((i) => <li key={i.id}>{i.qty} × {ar ? i.nameAr : i.nameEn}</li>)}</ul><p className="mt-4">{S("To collect", "المبلغ المطلوب")}</p><b className="text-2xl">{o.paymentStatus === "paid" ? S("Paid", "مدفوع") : m(o.totalIqd)}</b></div></div>
            <p className="mt-5 border-t border-black pt-3 font-semibold">{S("Keep refrigerated at 4–8 °C.", "يحفظ مبرداً بين 4 و8 درجات مئوية.")}</p>
          </article>
        ) : (
          <article key={o.id} dir={ar ? "rtl" : "ltr"} lang={l} className="mb-6 break-after-page rounded-lg border border-black bg-white p-10 text-black print:mb-0 print:rounded-none print:border-0">
            <header className="flex items-start justify-between border-b-2 border-black pb-6"><div><Lockup className="h-9" /><p className="mt-3">{ar ? s.brand.addressAr : s.brand.addressEn}<br /><span className="ltr-iso">{intlPhone(s.brand.phone)}</span></p></div><div className="text-end"><p>{S("Invoice", "فاتورة")}</p><b className="text-2xl font-extrabold ltr-iso">{o.number}</b><p>{formatInstant(o.createdAt, l)}</p></div></header>
            <div className="grid grid-cols-2 gap-8 py-6"><div><b className="block">{S("Customer", "الزبون")}</b>{o.name}<br /><span className="ltr-iso">{intlPhone(o.phone)}</span></div><div><b className="block">{S("Delivery", "التوصيل")}</b>{adr}<p>{when}</p></div></div>
            <table className="w-full border-collapse"><thead><tr className="border-y-2 border-black"><th className="py-2 text-start">{S("Item", "المنتج")}</th><th className="text-end">{S("Quantity", "الكمية")}</th><th className="text-end">{S("Price", "السعر")}</th><th className="text-end">{S("Amount", "المبلغ")}</th></tr></thead><tbody>{items.map((i) => <tr key={i.id} className="border-b border-black/25"><td className="py-2">{ar ? i.nameAr : i.nameEn}{i.boxLabel && ` (${t("cart.box")})`}</td><td className="text-end tabular-nums">{i.qty}</td><td className="text-end tabular-nums">{m(i.unitPriceIqd)}</td><td className="text-end tabular-nums">{m(i.qty * i.unitPriceIqd)}</td></tr>)}</tbody></table>
            <dl className="ms-auto mt-5 grid w-72 gap-1.5">{([[t("cart.subtotal"), m(o.subtotalIqd)], ...(o.boxDiscountIqd ? [[t("cart.boxDiscount"), `\u200e−${m(o.boxDiscountIqd)}`]] : []), ...(o.codeDiscountIqd ? [[t("cart.codeDiscount"), `\u200e−${m(o.codeDiscountIqd)}`]] : []), [t("cart.delivery"), m(o.deliveryFeeIqd)]] as string[][]).map(([k, v]) => <div key={k} className="flex justify-between"><dt>{k}</dt><dd className="tabular-nums">{v}</dd></div>)}<div className="mt-1 flex justify-between border-t-2 border-black pt-2 text-xl font-bold"><dt>{t("cart.total")}</dt><dd className="tabular-nums">{m(o.totalIqd)}</dd></div></dl>
            <p className="mt-8">{t("checkout.cod")}. {o.paymentStatus === "paid" ? S("Paid in full.", "مدفوع بالكامل.") : ""}{s.meta.demo && S(" Sample document, not a real sale.", " وثيقة تجريبية، ليست عملية بيع حقيقية.")}</p>
          </article>
        );
      })}
    </main>
  );
}
