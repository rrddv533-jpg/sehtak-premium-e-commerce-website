import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { WaSend } from "@/components/shop/wa-send";
import { PageHead } from "@/components/site/page-head";
import { getT } from "@/content";
import { formatDate, formatInstant } from "@/lib/dates";
import { formatIQD, type Locale } from "@/lib/money";
import { asWaOrder, orderByToken, type OrderStatus } from "@/lib/orders";
import { waLink } from "@/lib/phone";
import { canKey } from "@/lib/plural";
import { getSettings } from "@/lib/settings";
import { orderMessage } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };
const FLOW: OrderStatus[] = ["awaiting_confirmation", "confirmed", "preparing", "out_for_delivery", "delivered"];

export default async function OrderPage({ params }: PageProps<"/[locale]/order/[token]">) {
  const { locale, token } = await params, l = locale as Locale;
  const [t, o, s] = await Promise.all([getT(l), orderByToken(token), getSettings()]);
  if (!o) notFound();
  const waiting = o.status === "awaiting_confirmation", ended = o.status === "cancelled" || o.status === "returned";
  const at = (x: OrderStatus) => o.events.find((e) => e.toStatus === x)?.createdAt;
  const steps = ended ? [...FLOW.filter((x) => at(x)), o.status] : FLOW;
  const money = (n: number) => formatIQD(n, l);
  const row = (a: string, b: string, strong = false) => <div className={`flex items-baseline justify-between gap-4 ${strong ? "border-t-2 pt-3 text-xl font-bold" : ""}`}><dt>{a}</dt><dd className="num whitespace-nowrap">{b}</dd></div>;
  return (
    <>
      <PageHead tone="dark" title={waiting ? t("order.title") : t("order.titleDone", { number: o.number })} body={waiting ? t("order.body") : undefined}>
        {waiting && <WaSend link={waLink(s.brand.whatsapp, orderMessage(asWaOrder({ ...o, locale: l })))} className="btn-light mt-6 !min-h-16 w-full text-lg">{t("order.whatsapp")}</WaSend>}
      </PageHead>
      <div data-tone="light" className="wrap grid gap-12 bg-paper py-12 lg:grid-cols-[1fr_25rem] lg:gap-20 lg:py-20">
        <div className="grid content-start gap-12">
          <section aria-label={t("order.status")}>
            <p>{t("order.number")}</p>
            <p className="num text-[clamp(2.6rem,7vw,5.5rem)] leading-none font-extrabold ltr-iso" data-testid="order-number">{o.number}</p>
            <p className="soft mt-2">{t("order.keep")}</p>
            <ol className="mt-8 border-t-2">
              {steps.map((x) => { const when = at(x), now = o.status === x; return (
                <li key={x} aria-current={now ? "step" : undefined} className={`flex items-center justify-between gap-4 border-b-2 py-3.5 ${when ? "" : "opacity-45"}`}><span className={`flex items-center gap-3.5 text-lg ${now ? "font-bold" : ""}`}><i aria-hidden className={`size-4 rounded-[3px] border-2 border-ink ${when ? "bg-ink" : ""}`} />{t(`status.${x}`)}</span>{when && <time className="soft text-[0.95rem]" dateTime={new Date(when).toISOString()}>{formatInstant(when, l)}</time>}</li>); })}
            </ol>
          </section>
          <section className="grid gap-8 sm:grid-cols-2">
            <div><h2 className="mb-1.5 font-bold">{t("order.deliverTo")}</h2><p>{o.name}<br />{l === "ar" ? o.districtNameAr : o.districtNameEn}, {o.neighborhood}<br />{[o.street, o.house].filter(Boolean).join(l === "ar" ? "، " : ", ")}<br />{o.landmark}</p></div>
            <div><h2 className="mb-1.5 font-bold">{t("order.deliverOn")}</h2>{(o.splitDates.length ? o.splitDates : [{ date: o.deliveryDate, cans: 0 }]).map((d) => <p key={d.date}>{formatDate(d.date, l, { weekday: "long", day: "numeric", month: "long" })}{d.cans > 0 && ` (${d.cans} ${t(canKey(d.cans, l))})`}</p>)}<p className="ltr-iso rtl:text-end">{o.slotLabel}</p></div>
          </section>
        </div>
        <aside className="frame content-start self-start bg-white p-5">
          <h2 className="display d-sm mb-5">{t("order.items")}</h2>
          <ul className="mb-5 grid gap-2.5">{o.items.map((i) => <li key={i.id} className="flex justify-between gap-4"><span>{l === "ar" ? i.nameAr : i.nameEn} × <span className="num">{i.qty}</span>{i.boxLabel && <span className="soft"> ({t("cart.box")})</span>}</span><span className="num whitespace-nowrap">{money(i.unitPriceIqd * i.qty)}</span></li>)}</ul>
          <dl className="grid gap-2">{row(t("cart.subtotal"), money(o.subtotalIqd))}{o.boxDiscountIqd > 0 && row(t("cart.boxDiscount"), `\u200e−${money(o.boxDiscountIqd)}`)}{o.codeDiscountIqd > 0 && row(t("cart.codeDiscount"), `\u200e−${money(o.codeDiscountIqd)}`)}{row(t("cart.delivery"), o.deliveryFeeIqd ? money(o.deliveryFeeIqd) : t("common.free"))}{row(t("cart.total"), money(o.totalIqd), true)}</dl>
          <p className="mt-4">{t("checkout.cod")}</p>
          <Link href={`/${l}/shop`} className="btn btn-line mt-6 w-full">{t("cart.continue")}</Link>
        </aside>
      </div>
    </>
  );
}
