import { asc, eq, inArray, and, sql } from "drizzle-orm";
import Link from "next/link";
import { OrderTable } from "@/components/admin/orders";
import { Filters } from "@/components/admin/range";
import { Empty, Pager, Title, withQ } from "@/components/admin/ui";
import { getT } from "@/content";
import type { Key } from "@/content/dictionary";
import { db, deliveryDistricts, ORDER_STATUSES, users } from "@/db";
import { findOrders } from "@/lib/admin/orders";
import { payLabel } from "@/lib/admin/labels";
import { one } from "@/lib/admin/range";
import { staffPage } from "@/lib/admin/run";
import { formatDate, formatInstant } from "@/lib/dates";
import { formatIQD } from "@/lib/money";
import { localPhone } from "@/lib/phone";

export const metadata = { title: "Orders" };
const SIZE = 40;
export default async function Orders({ searchParams }: PageProps<"/admin/orders">) {
  const { l, L } = await staffPage("orders"), q = await searchParams, page = Math.max(1, Number(one(q.page)) || 1);
  const [rows, counts, dists, staff, t] = await Promise.all([findOrders(q, SIZE + 1, (page - 1) * SIZE), db.execute<{ status: string; n: number }>(sql`select status, count(*)::int n from orders group by 1`), db.select().from(deliveryDistricts).orderBy(asc(deliveryDistricts.sort)), db.select({ id: users.id, name: users.name }).from(users).where(and(eq(users.isActive, true), inArray(users.role, ["delivery_staff", "order_manager", "administrator", "owner"]))), getT(l)]);
  const now = one(q.status), n = (s: string) => counts.find((c) => c.status === s)?.n ?? 0;
  return (
    <>
      <Title side={<a className="b" href={withQ("/admin/export/orders", q, { page: null })}>{L("Export CSV", "تصدير CSV")}</a>}>{L("Orders", "الطلبات")}</Title>
      <nav className="no-print scroll no-bar mb-4 flex gap-5 border-b border-(--line)">{["", ...ORDER_STATUSES].map((s) => <Link key={s} href={withQ("/admin/orders", q, { status: s || null, page: null })} aria-current={now === s ? "page" : undefined} className={`-mb-px border-b-2 py-2.5 font-semibold whitespace-nowrap ${now === s ? "border-(--text)" : "soft border-transparent"}`}>{s ? t(`status.${s}` as Key) : L("All", "الكل")} <span className="soft font-normal tabular-nums">{s ? n(s) : counts.reduce((a, c) => a + c.n, 0)}</span></Link>)}</nav>
      <div className="mb-4"><Filters search={L("Order number, name, phone or neighborhood", "رقم الطلب أو الاسم أو الهاتف أو الحي")} selects={[{ k: "district", label: L("All areas", "كل المناطق"), opts: dists.map((d) => [d.id, l === "ar" ? d.nameAr : d.nameEn]) }, { k: "pay", label: L("Any payment", "كل حالات الدفع"), opts: Object.entries(payLabel).map(([k, v]) => [k, L(...v)]) }]} /></div>
      {rows.length ? <OrderTable staff={staff} rows={rows.slice(0, SIZE).map((o) => ({ id: o.id, number: o.number, name: o.name, phone: localPhone(o.phone), district: l === "ar" ? o.districtAr : o.districtEn, area: o.neighborhood, date: formatDate(o.deliveryDate, l), when: formatInstant(o.createdAt, l), total: formatIQD(o.total, l), status: o.status, statusLabel: t(`status.${o.status}` as Key), pay: o.paymentStatus, payLabel: L(...payLabel[o.paymentStatus]), cans: o.cans }))} />
        : <div className="panel"><Empty>{L("No orders match.", "لا توجد طلبات مطابقة.")}</Empty></div>}
      <Pager page={page} more={rows.length > SIZE} L={L} href={(p) => withQ("/admin/orders", q, { page: String(p) })} />
    </>
  );
}
