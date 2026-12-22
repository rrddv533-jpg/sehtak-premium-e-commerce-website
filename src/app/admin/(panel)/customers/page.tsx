import { asc, desc, eq, isNull, sql } from "drizzle-orm";
import Link from "next/link";
import { Handled } from "@/components/admin/delivery";
import { AlertDone } from "@/components/admin/people";
import { Filters } from "@/components/admin/range";
import { Empty, Pager, Panel, Tabs, Title, withQ } from "@/components/admin/ui";
import { contactMessages, db, products, productTranslations, stockAlerts } from "@/db";
import { customerRows, type Segment } from "@/lib/admin/customers";
import { one } from "@/lib/admin/range";
import { staffPage } from "@/lib/admin/run";
import { can } from "@/lib/auth/rbac";
import { formatDate, formatInstant } from "@/lib/dates";
import { formatIQD } from "@/lib/money";
import { intlPhone, localPhone, waLink } from "@/lib/phone";

export const metadata = { title: "Customers" };
const SIZE = 50;
export default async function Customers({ searchParams }: PageProps<"/admin/customers">) {
  const { u, l, L } = await staffPage("customers"), q = await searchParams, tab = one(q.tab) || "list", page = Math.max(1, Number(one(q.page)) || 1);
  const [{ msgs, alerts }] = await db.execute<{ msgs: number; alerts: number }>(sql`select (select count(*) from contact_messages where handled_at is null)::int msgs, (select count(*) from stock_alerts where notified_at is null)::int alerts`);
  const head = (side?: React.ReactNode) => <><Title side={side}>{L("Customers", "الزبائن")}</Title><Tabs base="/admin/customers" now={tab} tabs={[{ id: "list", label: L("Customers", "الزبائن") }, { id: "messages", label: L("Messages", "الرسائل"), n: msgs }, { id: "alerts", label: L("Waiting for stock", "بانتظار التوفر"), n: alerts }]} /></>;
  if (tab === "messages") {
    const rows = await db.select().from(contactMessages).orderBy(sql`${contactMessages.handledAt} is not null`, desc(contactMessages.createdAt)).limit(200);
    return <>{head()}{rows.length ? <ul className="grid gap-3">{rows.map((m) => <li key={m.id} className={`panel grid gap-3 p-5 sm:grid-cols-[1fr_auto] ${m.handledAt ? "opacity-60" : ""}`}><div><p><b>{m.name}</b> <span className="soft">{m.topic} {formatInstant(m.createdAt, l)}</span></p><p className="mt-2 max-w-3xl whitespace-pre-wrap">{m.message}</p></div><div className="flex items-start gap-2"><a className="b !min-h-9" target="_blank" rel="noopener" href={waLink(m.phone)}>{L("Reply on WhatsApp", "رد عبر واتساب")}</a>{!m.handledAt && <Handled kind="message" id={m.id} />}</div></li>)}</ul> : <div className="panel"><Empty>{L("No messages.", "لا توجد رسائل.")}</Empty></div>}</>;
  }
  if (tab === "alerts") {
    const rows = await db.select({ a: stockAlerts, name: productTranslations.name, slug: products.slug }).from(stockAlerts).innerJoin(products, eq(products.id, stockAlerts.productId)).innerJoin(productTranslations, sql`${productTranslations.productId} = ${products.id} and ${productTranslations.locale} = ${l}`).where(isNull(stockAlerts.notifiedAt)).orderBy(asc(stockAlerts.createdAt)).limit(300), url = process.env.NEXT_PUBLIC_SITE_URL ?? "";
    return <>{head()}<Panel flush>{rows.length ? <table className="tbl"><tbody>{rows.map(({ a, name, slug }) => <tr key={a.id}><td className="font-semibold">{name}</td><td className="ltr-iso">{intlPhone(a.phone)}</td><td>{formatInstant(a.createdAt, l)}</td><td className="n"><span className="inline-flex gap-2"><a className="b !min-h-9" target="_blank" rel="noopener" href={waLink(a.phone, a.locale === "ar" ? `رجعت النكهة اللي طلبتها من صحتك: ${url}/ar/shop/${slug}` : `The SEHTAK flavour you asked about is back: ${url}/en/shop/${slug}`)}>{L("Message on WhatsApp", "مراسلة عبر واتساب")}</a><AlertDone id={a.id} /></span></td></tr>)}</tbody></table> : <Empty>{L("Nobody is waiting for a flavour.", "لا أحد ينتظر نكهة.")}</Empty>}</Panel></>;
  }
  const rows = await customerRows({ q: one(q.q), segment: one(q.segment) as Segment, sort: one(q.sort), consent: one(q.segment) === "consent" }, SIZE + 1, (page - 1) * SIZE);
  return (
    <>{head(can(u.role, "customers") && <a className="b" href="/admin/export/customers">{L("Export CSV", "تصدير CSV")}</a>)}
      <div className="mb-4"><Filters search={L("Name, phone or email", "الاسم أو الهاتف أو البريد")} selects={[{ k: "segment", label: L("Everyone", "الجميع"), opts: [["new", L("First order in the last 30 days", "أول طلب خلال 30 يوماً")], ["loyal", L("Three orders or more", "ثلاثة طلبات أو أكثر")], ["sleeping", L("Quiet for 45 days", "بلا طلب منذ 45 يوماً")], ["never", L("Registered, never ordered", "مسجل ولم يطلب")], ["consent", L("Agreed to offers", "وافق على العروض")]] }, { k: "sort", label: L("Latest first", "الأحدث أولاً"), opts: [["spent", L("Highest spend", "الأعلى إنفاقاً")], ["orders", L("Most orders", "الأكثر طلباً")]] }]} /></div>
      <Panel flush>{rows.length ? <table className="tbl"><thead><tr><th>{L("Customer", "الزبون")}</th><th>{L("Area", "المنطقة")}</th><th>{L("Favourite", "المفضلة")}</th><th>{L("Last order", "آخر طلب")}</th><th className="n">{L("Orders", "الطلبات")}</th><th className="n">{L("Spent", "الإنفاق")}</th></tr></thead><tbody>{rows.slice(0, SIZE).map((c) => <tr key={c.id}><td><Link className="link font-semibold" href={`/admin/customers/${c.id}`}>{c.name}</Link><span className="soft block ltr-iso rtl:text-end">{localPhone(c.phone)}</span></td><td>{l === "ar" ? c.districtAr : c.districtEn}</td><td>{l === "ar" ? c.favAr : c.favEn}</td><td>{c.last && formatDate(c.last, l)}</td><td className="n">{c.orders}</td><td className="n font-semibold">{formatIQD(c.spent, l)}</td></tr>)}</tbody></table> : <Empty>{L("No customers match.", "لا يوجد زبائن مطابقون.")}</Empty>}</Panel>
      <Pager page={page} more={rows.length > SIZE} L={L} href={(p) => withQ("/admin/customers", q, { page: String(p) })} />
    </>
  );
}
