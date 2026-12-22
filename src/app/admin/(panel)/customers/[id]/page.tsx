import { desc, eq, sql } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CustomerBox, Points, ResetLink } from "@/components/admin/people";
import { Empty, Figure, Figures, Panel, Status, Title } from "@/components/admin/ui";
import { getT } from "@/content";
import type { Key } from "@/content/dictionary";
import { addresses, customers, db, loyaltyLedger, orders, subscriptions } from "@/db";
import { customerRows } from "@/lib/admin/customers";
import { staffPage } from "@/lib/admin/run";
import { daysBetween, formatDate, formatInstant } from "@/lib/dates";
import { formatIQD } from "@/lib/money";
import { intlPhone, waLink } from "@/lib/phone";
import { getSettings } from "@/lib/settings";

export const metadata = { title: "Customer" };
export default async function Customer({ params }: PageProps<"/admin/customers/[id]">) {
  const { l, L } = await staffPage("customers"), { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [[c], [r], os, subs, adr, s, [{ points }], t] = await Promise.all([db.select().from(customers).where(eq(customers.id, id)), customerRows({ id }, 1), db.select().from(orders).where(eq(orders.customerId, id)).orderBy(desc(orders.createdAt)).limit(100), db.select().from(subscriptions).where(eq(subscriptions.customerId, id)).orderBy(desc(subscriptions.createdAt)), db.select().from(addresses).where(eq(addresses.customerId, id)), getSettings(), db.select({ points: sql<number>`coalesce(sum(${loyaltyLedger.points}), 0)::int` }).from(loyaltyLedger).where(eq(loyaltyLedger.customerId, id)), getT(l)]);
  if (!c || !r) notFound();
  const iqd = (n: number) => formatIQD(n, l), every = r.orders > 1 && r.first && r.last ? Math.round(daysBetween(r.first, r.last) / (r.orders - 1)) : null;
  return (
    <>
      <Title back={{ href: "/admin/customers", label: L("Customers", "الزبائن") }} side={<><a className="b ltr-iso" href={`tel:${c.phone}`}>{intlPhone(c.phone)}</a><a className="b" target="_blank" rel="noopener" href={waLink(c.phone)}>WhatsApp</a></>}>{c.name}</Title>
      <div className="mb-5"><Figures><Figure label={L("Orders", "الطلبات")} value={r.orders} /><Figure label={L("Spent", "الإنفاق")} value={iqd(r.spent)} /><Figure label={L("Average order", "متوسط الطلب")} value={iqd(r.orders ? Math.round(r.spent / r.orders) : 0)} /><Figure label={L("Orders about every", "يطلب تقريباً كل")} value={every == null ? "–" : L(`${every} days`, `${every} يوم`)} /><Figure label={L("Favourite", "النكهة المفضلة")} value={(l === "ar" ? r.favAr : r.favEn) ?? "–"} /><Figure label={L("Area", "المنطقة")} value={(l === "ar" ? r.districtAr : r.districtEn) ?? "–"} /></Figures></div>
      <div className="grid items-start gap-5 xl:grid-cols-[1.6fr_1fr]">
        <Panel flush title={L("Orders", "الطلبات")}>{os.length ? <table className="tbl"><tbody>{os.map((o) => <tr key={o.id}><td><Link className="link font-semibold ltr-iso" href={`/admin/orders/${o.id}`}>{o.number}</Link></td><td>{formatInstant(o.createdAt, l)}</td><td><Status s={o.status}>{t(`status.${o.status}`)}</Status></td><td className="n font-semibold">{iqd(o.totalIqd)}</td></tr>)}</tbody></table> : <Empty>{L("No orders yet.", "لا توجد طلبات بعد.")}</Empty>}</Panel>
        <div className="grid gap-5">
          <Panel title={L("Notes and consent", "الملاحظات والموافقة")}><CustomerBox id={id} notes={c.notes ?? ""} consent={c.marketingConsent} />{c.marketingConsentAt && <p className="soft mt-2">{L("Agreed on", "وافق بتاريخ")} {formatInstant(c.marketingConsentAt, l)}</p>}</Panel>
          {subs.length > 0 && <Panel title={L("Subscriptions", "الاشتراكات")}><ul className="grid gap-2">{subs.map((x) => <li key={x.id} className="flex justify-between gap-3"><Link className="link ltr-iso" href={`/admin/subscriptions/${x.id}`}>{x.number}</Link><Status s={x.status}>{t(`sub.status.${x.status}` as Key)}</Status><span>{formatDate(x.endDate, l)}</span></li>)}</ul></Panel>}
          {adr.length > 0 && <Panel title={L("Saved addresses", "العناوين المحفوظة")}><ul className="grid gap-3">{adr.map((a) => <li key={a.id}>{[a.neighborhood, a.street, a.house, a.landmark].filter(Boolean).join(", ")}</li>)}</ul></Panel>}
          {s.loyalty.enabled && <Panel title="SEHTAK CLUB" side={<b>{L(`${points} points`, `${points} نقطة`)}</b>}><Points id={id} /></Panel>}
          <Panel title={L("Account", "الحساب")}><p>{c.userId ? L("Has a website account", "لديه حساب في الموقع") : L("Orders as a guest", "يطلب كضيف")}{c.email && <><br /><span className="ltr-iso">{c.email}</span></>}{c.birthday && <><br />{L("Birthday", "تاريخ الميلاد")}: {formatDate(c.birthday, l, { day: "numeric", month: "long" })}</>}</p>{c.userId && <ResetLink id={id} phone={c.phone} />}</Panel>
        </div>
      </div>
    </>
  );
}
